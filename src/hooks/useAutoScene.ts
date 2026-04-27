import { useRef, useEffect } from 'react'
import type { VisualConfig } from '@/types/audio'
import type { NarrativeState } from '@/types/narrative'
import { NarrativeDirector } from '@/engine/narrative/NarrativeDirector'

export function useAutoScene(
  drop: boolean,
  _energy: number,
  narrative: NarrativeState,
  config: VisualConfig,
  onConfigChange: (c: VisualConfig) => void,
) {
  const directorRef  = useRef<NarrativeDirector | null>(null)
  const startMsRef   = useRef<number>(0)

  if (directorRef.current === null) {
    directorRef.current = new NarrativeDirector()
    startMsRef.current  = Date.now()
  }

  useEffect(() => {
    if (!config.autopilot) return

    const director = directorRef.current!
    const nowMs    = Date.now() - startMsRef.current

    director.update(narrative.phase, drop, nowMs)

    const nextScene   = director.scene
    const nextPalette = director.palette

    if (nextScene !== config.scene || nextPalette !== config.palette) {
      onConfigChange({ ...config, scene: nextScene, palette: nextPalette })
    }
  }, [drop, narrative.phase, config.autopilot, config.scene, config.palette, onConfigChange])

  useEffect(() => {
    if (!config.autopilot) {
      directorRef.current?.reset()
      startMsRef.current = Date.now()
    }
  }, [config.autopilot])
}
