import { useRef, useState, useCallback, useEffect } from 'react'
import { AudioEngine } from '@/engine/audio/AudioEngine'
import { BPMDetector } from '@/engine/bpm/BPMDetector'
import type { AudioBands } from '@/types/audio'

const DEFAULT_BANDS: AudioBands = {
  bass: 0,
  mid: 0,
  high: 0,
  presence: 0,
  raw: new Float32Array(1024),
}

export function useAudioEngine() {
  const engineRef = useRef<AudioEngine | null>(null)
  const detectorRef = useRef<BPMDetector | null>(null)
  const rafIdRef = useRef<number | null>(null)

  const [bands, setBands] = useState<AudioBands>(DEFAULT_BANDS)
  const [bpm, setBpm] = useState<number>(128)
  const [beatPhase, setBeatPhase] = useState<number>(0)
  const [isRunning, setIsRunning] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  // Lazily initialise singletons so they survive re-renders
  if (engineRef.current === null) {
    engineRef.current = new AudioEngine()
  }
  if (detectorRef.current === null) {
    detectorRef.current = new BPMDetector()
  }

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current)
      rafIdRef.current = null
    }
  }, [])

  const startLoop = useCallback(() => {
    stopLoop()

    const engine = engineRef.current!
    const detector = detectorRef.current!

    const tick = () => {
      if (!engine.isRunning) return

      const newBands = engine.getBands()
      detector.update(newBands.bass, performance.now())

      setBands(newBands)
      setBpm(detector.getBPM())
      setBeatPhase(detector.getBeatPhase())

      rafIdRef.current = requestAnimationFrame(tick)
    }

    rafIdRef.current = requestAnimationFrame(tick)
  }, [stopLoop])

  const start = useCallback(
    async (source: 'microphone' | 'file', file?: File) => {
      const engine = engineRef.current!
      setError(null)

      try {
        await engine.start(source, file)
        setIsRunning(true)
        startLoop()
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unknown error starting audio engine.'
        setError(message)
        setIsRunning(false)
      }
    },
    [startLoop],
  )

  const stop = useCallback(() => {
    stopLoop()
    engineRef.current?.stop()
    setIsRunning(false)
    setBands(DEFAULT_BANDS)
    setBpm(128)
    setBeatPhase(0)
    setError(null)
  }, [stopLoop])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopLoop()
      engineRef.current?.stop()
    }
  }, [stopLoop])

  return {
    bands,
    bpm,
    beatPhase,
    isRunning,
    error,
    start,
    stop,
  }
}
