import { useRef, useState, useCallback, useEffect } from 'react'
import { AudioEngine }          from '@/engine/audio/AudioEngine'
import { BPMDetector }          from '@/engine/bpm/BPMDetector'
import { NarrativeAudioEngine } from '@/engine/audio/NarrativeAudioEngine'
import type { AudioBands }      from '@/types/audio'
import type { NarrativeState }  from '@/types/narrative'

const DEFAULT_BANDS: AudioBands = {
  bass: 0, mid: 0, high: 0, presence: 0,
  raw: new Float32Array(1024),
}

const DEFAULT_NARRATIVE: NarrativeState = {
  phase: 'sparse',
  tension: 0,
  release: 0,
  spectralBrightness: 0,
  arc: 0,
}

export function useAudioEngine() {
  const engineRef   = useRef<AudioEngine | null>(null)
  const detectorRef = useRef<BPMDetector | null>(null)
  const narrativeRef = useRef<NarrativeAudioEngine | null>(null)
  const rafIdRef    = useRef<number | null>(null)
  const prevTimeRef = useRef<number>(0)

  const [bands, setBands]               = useState<AudioBands>(DEFAULT_BANDS)
  const [bpm, setBpm]                   = useState<number>(128)
  const [beatPhase, setBeatPhase]       = useState<number>(0)
  const [energy, setEnergy]             = useState<number>(0)
  const [beatImpulse, setBeatImpulse]   = useState<number>(0)
  const [drop, setDrop]                 = useState<boolean>(false)
  const [narrative, setNarrative]       = useState<NarrativeState>(DEFAULT_NARRATIVE)
  const [isRunning, setIsRunning]       = useState<boolean>(false)
  const [error, setError]               = useState<string | null>(null)

  if (engineRef.current   === null) engineRef.current   = new AudioEngine()
  if (detectorRef.current === null) detectorRef.current = new BPMDetector()
  if (narrativeRef.current === null) narrativeRef.current = new NarrativeAudioEngine()

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current)
      rafIdRef.current = null
    }
  }, [])

  const startLoop = useCallback(() => {
    stopLoop()
    const engine    = engineRef.current!
    const detector  = detectorRef.current!
    const narrative = narrativeRef.current!
    prevTimeRef.current = performance.now()

    const tick = (now: number) => {
      if (!engine.isRunning) return
      const dtSec = Math.min((now - prevTimeRef.current) / 1000, 0.1)
      prevTimeRef.current = now

      const newBands = engine.getBands()
      const phase    = detector.getBeatPhase()
      detector.update(newBands.bass, now)
      narrative.update(newBands, phase, now, dtSec)

      setBands(newBands)
      setBpm(detector.getBPM())
      setBeatPhase(phase)
      setEnergy(narrative.energy)
      setBeatImpulse(narrative.beatImpulse)
      setDrop(narrative.drop)
      setNarrative({ ...narrative.state })

      rafIdRef.current = requestAnimationFrame(tick)
    }

    rafIdRef.current = requestAnimationFrame(tick)
  }, [stopLoop])

  const start = useCallback(async (source: 'microphone' | 'file', file?: File) => {
    setError(null)
    try {
      await engineRef.current!.start(source, file)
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
    narrativeRef.current?.reset()
    setIsRunning(false)
    setBands(DEFAULT_BANDS)
    setBpm(128)
    setBeatPhase(0)
    setEnergy(0)
    setBeatImpulse(0)
    setDrop(false)
    setNarrative(DEFAULT_NARRATIVE)
    setError(null)
  }, [stopLoop])

  useEffect(() => () => {
    stopLoop()
    engineRef.current?.stop()
  }, [stopLoop])

  return { bands, bpm, beatPhase, energy, beatImpulse, drop, narrative, isRunning, error, start, stop }
}
