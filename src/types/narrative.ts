export type AudioPhase = 'sparse' | 'building' | 'peak' | 'drop' | 'falling'

export interface NarrativeState {
  phase: AudioPhase
  tension: number           // 0–1, builds toward a drop
  release: number           // 0–1, post-drop euphoria, decays ~8s
  spectralBrightness: number // 0–1, perceptual high-freq weight
  arc: number               // 0–1, macro energy level in the set
}
