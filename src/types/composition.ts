import type { SceneName, PaletteName } from './audio'

export type TransitionType = 'zoom_in' | 'zoom_out' | 'shatter' | 'dissolve' | 'warp'

export interface LayerConfig {
  scene:         SceneName
  targetOpacity: number
  transitionMs:  number
}

export interface CompositionConfig {
  back:               LayerConfig
  mid:                LayerConfig
  palette:            PaletteName
  backTransition:     TransitionType  // used when back.scene changes
  transitionDuration: number          // ms — how long the scene transition animation plays
}
