import type { SceneName, PaletteName } from './audio'

export interface LayerConfig {
  scene:         SceneName
  targetOpacity: number   // desired opacity; compositor lerps toward this
  transitionMs:  number   // lerp characteristic time in ms
}

export interface CompositionConfig {
  back:    LayerConfig   // 3D scene — renders first
  mid:     LayerConfig   // shader scene — additively blended over back
  palette: PaletteName
}
