import { useRef, useState, useCallback, useEffect } from 'react'
import { AudioEngine } from '@/engine/audio/AudioEngine'
import { BPMDetector } from '@/engine/bpm/BPMDetector'
import { AudioAnalyzer } from '@/engine/audio/AudioAnalyzer'
import type { AudioBands } from '@/types/audio'

const DEFAULT_BANDS: AudioBands = {
  bass: 0, mid: 0, high: 0, presence: 0,
  raw: new Float32Array(1024),
}

export function useAudioEngine() {
  const engineRef   = useRef<AudioEngine | null>(null)
  const detectorRef = useRef<BPMDetector | null>(null)
  const analyzerRef = useRef<AudioAnalyzer | null>(null)
  const rafIdRef    = useRef<number | null>(null)
  const prevTimeRef = useRef<number>(0)

  const [bands, setBands]           = useState<AudioBands>(DEFAULT_BANDS)
  const [bpm, setBpm]               = useState<number>(128)
  const [beatPhase, setBeatPhase]   = useState<number>(0)
  const [energy, setEnergy]         = useState<number>(0)
  const [beatImpulse, setBeatImpulse] = useState<number>(0)
  const [drop, setDrop]             = useState<boolean>(false)
  const [isRunning, setIsRunning]   = useState<boolean>(false)
  const [error, setError]           = useState<string | null>(null)

  if (engineRef.current === null)   engineRef.current   = new AudioEngine()
  if (detectorRef.current === null) detectorRef.current = new BPMDetector()
  if (analyzerRef.current === null) analyzerRef.current = new AudioAnalyzer()

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current)
      rafIdRef.current = null
    }
  }, [])

  const startLoop = useCallback(() => {
    stopLoop()
    const engine   = engineRef.current!
    const detector = detectorRef.current!
    const analyzer = analyzerRef.current!
    prevTimeRef.current = performance.now()

    const tick = (now: number) => {
      if (!engine.isRunning) return
      const dtSec = Math.min((now - prevTimeRef.current) / 1000, 0.1)
      prevTimeRef.current = now

      const newBands    = engine.getBands()
      const phase       = detector.getBeatPhase()
      detector.update(newBands.bass, now)
      analyzer.update(newBands, phase, now, dtSec)

      setBands(newBands)
      setBpm(detector.getBPM())
      setBeatPhase(phase)
      setEnergy(analyzer.energy)
      setBeatImpulse(analyzer.beatImpulse)
      setDrop(analyzer.drop)

      rafIdRef.current = requestAnimationFrame(tick)
    }

    rafIdRef.current = requestAnimationFrame(tick)
  }, [stopLoop])

  const start = useCallback(async (source: 'microphone' | 'file', file?: File) => {
    const engine = engineRef.current!
    setError(null)
    try {
      await engine.start(source, file)
      setIsRunning(true)
      startLoop()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown audio error.')
      setIsRunning(false)
    }
  }, [startLoop])

  const stop = useCallback(() => {
    stopLoop()
    engineRef.current?.stop()
    analyzerRef.current?.reset()
    setIsRunning(false)
    setBands(DEFAULT_BANDS)
    setBpm(128)
    setBeatPhase(0)
    setEnergy(0)
    setBeatImpulse(0)
    setDrop(false)
    setError(null)
  }, [stopLoop])

  useEffect(() => () => {
    stopLoop()
    engineRef.current?.stop()
  }, [stopLoop])

  return { bands, bpm, beatPhase, energy, beatImpulse, drop, isRunning, error, start, stop }
}
