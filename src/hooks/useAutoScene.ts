import { useRef, useEffect } from 'react'
import type { VisualConfig, SceneName, PaletteName } from '@/types/audio'
import { PALETTE_NAMES } from '@/lib/palettes'

const SCENES: SceneName[] = [
  'plasma', 'wormhole', 'kaleidoscope', 'terrain', 'tunnel', 'particles', 'glitch',
]

const SCENE_CHANGE_COOLDOWN_MS = 8000
const PALETTE_CHANGE_EVERY_N_SCENES = 3

export function useAutoScene(
  drop: boolean,
  _energy: number,
  config: VisualConfig,
  onConfigChange: (c: VisualConfig) => void,
) {
  const lastSceneChangeRef  = useRef(0)
  const sceneChangeCountRef = useRef(0)
  const prevDropRef         = useRef(false)

  useEffect(() => {
    if (!config.autopilot) return
    if (!drop || prevDropRef.current) { prevDropRef.current = drop; return }
    prevDropRef.current = drop

    const now = Date.now()
    if (now - lastSceneChangeRef.current < SCENE_CHANGE_COOLDOWN_MS) return

    lastSceneChangeRef.current = now
    sceneChangeCountRef.current += 1

    const currentIdx = SCENES.indexOf(config.scene)
    const nextScene  = SCENES[(currentIdx + 1) % SCENES.length]

    let nextPalette: PaletteName = config.palette
    if (sceneChangeCountRef.current % PALETTE_CHANGE_EVERY_N_SCENES === 0) {
      const pIdx    = PALETTE_NAMES.indexOf(config.palette)
      nextPalette   = PALETTE_NAMES[(pIdx + 1) % PALETTE_NAMES.length]
    }

    onConfigChange({ ...config, scene: nextScene, palette: nextPalette })
  }, [drop, config, onConfigChange])  // eslint-disable-line react-hooks/exhaustive-deps
}
