import type { AudioPhase } from '@/types/narrative'

export interface AudioBands {
  bass: number      // 0.0–1.0
  mid: number       // 0.0–1.0
  high: number      // 0.0–1.0
  presence: number  // 0.0–1.0 overall RMS
  raw: Float32Array
}

export interface AudioEngineState {
  isRunning: boolean
  inputSource: 'microphone' | 'file'
  error: string | null
}

export type SceneName =
  | 'tunnel'
  | 'particles'
  | 'glitch'
  | 'plasma'
  | 'wormhole'
  | 'kaleidoscope'
  | 'terrain'
  | 'particle_universe'
  | 'morphing_entity'
  | 'star_field'
  | 'figure'
  | 'crystal_cave'
  | 'ribbon_flow'
  | 'aurora'
  | 'ripple'
  | 'fractal'
  | 'lissajous'
  | 'cosmos_figure'
  | 'planet'
  | 'black_hole'
  | 'nebula'
  | 'approaching_entity'
  | 'city_grid'
  | 'wireframe_city'
  | 'ocean'
  | 'galaxy'
  | 'solar_system'
  | 'murmuration'
  | 'sacred_geom'
  | 'dna_helix'
  | 'gravity_well'
  | 'cell_forms'
  | 'god_rays'
  | 'energy_field'

export type PaletteName =
  | 'midnight'
  | 'amber'
  | 'crimson'
  | 'ice'
  | 'ash'
  | 'neon'
  | 'acid'
  | 'solar'
  | 'plasma'
  | 'prism'

export interface VisualConfig {
  scene: SceneName
  palette: PaletteName
  intensity: number  // 0.0–1.0
  bloom: number      // 0.0–1.0
  autopilot: boolean
}

// Shared props passed to every scene component
export interface SceneProps {
  bands: AudioBands
  bpm: number
  beatPhase: number   // 0–1, position within current beat
  beatImpulse: number // 0–1, sharp spike on each beat, decays ~100ms
  energy: number      // 0–1, rolling 2s average presence
  drop: boolean       // true for 500ms when energy suddenly surges
  intensity: number   // from VisualConfig
  palette: [string, string, string]
  tension: number           // 0–1
  release: number           // 0–1
  spectralBrightness: number // 0–1
  phase: AudioPhase
}
