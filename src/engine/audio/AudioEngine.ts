import type { AudioBands } from '@/types/audio'

const FFT_SIZE = 2048
const SMOOTHING = 0.8

// Frequency bin boundaries (out of 1024 bins for fftSize=2048)
const BASS_START = 0
const BASS_END = 10
const MID_START = 10
const MID_END = 100
const HIGH_START = 100
const HIGH_END = 512

function binAverage(data: Uint8Array, start: number, end: number): number {
  let sum = 0
  const count = end - start
  for (let i = start; i < end; i++) {
    sum += data[i]
  }
  return sum / count / 255 // normalize to 0.0–1.0
}

function calcRMS(data: Uint8Array): number {
  let sumSq = 0
  for (let i = 0; i < data.length; i++) {
    const normalized = data[i] / 255
    sumSq += normalized * normalized
  }
  return Math.sqrt(sumSq / data.length)
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export class AudioEngine {
  private context: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private source: MediaStreamAudioSourceNode | AudioBufferSourceNode | null = null
  private stream: MediaStream | null = null

  private freqData: Uint8Array = new Uint8Array(FFT_SIZE / 2)
  private rawFloat: Float32Array = new Float32Array(FFT_SIZE / 2)

  // Smoothed band values
  private prevBass = 0
  private prevMid = 0
  private prevHigh = 0
  private prevPresence = 0

  private _isRunning = false

  get isRunning(): boolean {
    return this._isRunning
  }

  async start(inputSource: 'microphone' | 'file', file?: File): Promise<void> {
    // Tear down any previous session cleanly
    this.stop()

    this.context = new AudioContext()

    this.analyser = this.context.createAnalyser()
    this.analyser.fftSize = FFT_SIZE
    this.analyser.smoothingTimeConstant = 0 // we do our own smoothing
    this.analyser.connect(this.context.destination)

    // Re-size typed arrays in case of re-init
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount)
    this.rawFloat = new Float32Array(this.analyser.frequencyBinCount)

    if (inputSource === 'microphone') {
      await this._startMicrophone()
    } else {
      if (!file) throw new Error('A File must be provided when inputSource is "file".')
      await this._startFile(file)
    }

    this._isRunning = true
  }

  private async _startMicrophone(): Promise<void> {
    if (!this.context || !this.analyser) return

    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
    const micSource = this.context.createMediaStreamSource(this.stream)
    micSource.connect(this.analyser)
    this.source = micSource
  }

  private async _startFile(file: File): Promise<void> {
    if (!this.context || !this.analyser) return

    const arrayBuffer = await file.arrayBuffer()
    const audioBuffer = await this.context.decodeAudioData(arrayBuffer)

    const bufferSource = this.context.createBufferSource()
    bufferSource.buffer = audioBuffer
    bufferSource.loop = true
    bufferSource.connect(this.analyser)
    bufferSource.start(0)
    this.source = bufferSource
  }

  stop(): void {
    if (this.source) {
      try {
        this.source.disconnect()
        if (this.source instanceof AudioBufferSourceNode) {
          this.source.stop()
        }
      } catch {
        // Already stopped — safe to ignore
      }
      this.source = null
    }

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop())
      this.stream = null
    }

    if (this.analyser) {
      try {
        this.analyser.disconnect()
      } catch {
        // Already disconnected
      }
      this.analyser = null
    }

    if (this.context) {
      void this.context.close()
      this.context = null
    }

    // Reset smoothed values so the next session starts fresh
    this.prevBass = 0
    this.prevMid = 0
    this.prevHigh = 0
    this.prevPresence = 0

    this._isRunning = false
  }

  getBands(): AudioBands {
    if (!this.analyser || !this._isRunning) {
      return {
        bass: 0,
        mid: 0,
        high: 0,
        presence: 0,
        raw: new Float32Array(FFT_SIZE / 2),
      }
    }

    this.analyser.getByteFrequencyData(this.freqData)

    // Copy to raw float (normalized 0–1)
    for (let i = 0; i < this.freqData.length; i++) {
      this.rawFloat[i] = this.freqData[i] / 255
    }

    const rawBass = binAverage(this.freqData, BASS_START, BASS_END)
    const rawMid = binAverage(this.freqData, MID_START, MID_END)
    const rawHigh = binAverage(this.freqData, HIGH_START, HIGH_END)
    const rawPresence = calcRMS(this.freqData)

    // Lerp toward new values — SMOOTHING factor keeps toward old value
    // Formula: prev * SMOOTHING + new * (1 - SMOOTHING)
    const bass = lerp(rawBass, this.prevBass, SMOOTHING)
    const mid = lerp(rawMid, this.prevMid, SMOOTHING)
    const high = lerp(rawHigh, this.prevHigh, SMOOTHING)
    const presence = lerp(rawPresence, this.prevPresence, SMOOTHING)

    this.prevBass = bass
    this.prevMid = mid
    this.prevHigh = high
    this.prevPresence = presence

    return {
      bass,
      mid,
      high,
      presence,
      raw: this.rawFloat.slice() as Float32Array,
    }
  }
}
