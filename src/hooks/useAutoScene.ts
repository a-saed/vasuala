import { useRef, useEffect } from 'react'
import type { NarrativeState } from '@/types/narrative'
import type { CompositionConfig } from '@/types/composition'
import { Conductor } from '@/engine/narrative/Conductor'

export function useAutoScene(
  narrative: NarrativeState,
  onCompositionChange: (c: CompositionConfig) => void,
) {
  const conductorRef = useRef<Conductor | null>(null)
  const startMsRef   = useRef(Date.now())

  if (conductorRef.current === null) {
    conductorRef.current = new Conductor()
    startMsRef.current   = Date.now()
  }

  useEffect(() => {
    const conductor = conductorRef.current!
    const nowMs     = Date.now() - startMsRef.current
    conductor.update(narrative.phase, nowMs)
    onCompositionChange(conductor.state)
  }, [narrative.phase, onCompositionChange])

  useEffect(() => {
    if (narrative.phase === 'sparse') {
      conductorRef.current?.reset()
      startMsRef.current = Date.now()
    }
  }, [narrative.phase])
}
