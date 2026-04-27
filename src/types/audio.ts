export interface AudioBands {
  bass: number      // 0.0–1.0, sub 20–250Hz
  mid: number       // 0.0–1.0, 250Hz–4kHz
  high: number      // 0.0–1.0, 4kHz–20kHz
  presence: number  // 0.0–1.0, overall loudness/RMS
  raw: Float32Array // raw frequency data
}

export interface AudioEngineState {
  isRunning: boolean
  inputSource: 'microphone' | 'file'
  error: string | null
}

export type SceneName = 'tunnel' | 'particles' | 'glitch'

export type PaletteName = 'acid' | 'void' | 'neon' | 'infrared' | 'mono'

export interface VisualConfig {
  scene: SceneName
  palette: PaletteName
  intensity: number  // 0.0–1.0
  bloom: number      // 0.0–1.0
  strobe: boolean    // safety strobe guard
}
