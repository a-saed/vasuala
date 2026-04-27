import type { AudioPhase } from '@/types/narrative'
import type { SceneName, PaletteName } from '@/types/audio'

const PHASE_SCENE_AFFINITY: Record<AudioPhase, SceneName[]> = {
  sparse:   ['morphing_entity', 'terrain', 'tunnel'],
  building: ['morphing_entity', 'wormhole', 'kaleidoscope'],
  peak:     ['particle_universe', 'plasma', 'kaleidoscope'],
  drop:     ['particle_universe'],
  falling:  ['wormhole', 'plasma', 'glitch'],
}

const PHASE_PALETTE_AFFINITY: Record<AudioPhase, PaletteName[]> = {
  sparse:   ['void', 'mono', 'ocean'],
  building: ['ultraviolet', 'techno', 'void'],
  peak:     ['neon', 'acid', 'fire'],
  drop:     ['neon', 'fire', 'infrared'],
  falling:  ['sunset', 'infrared', 'ultraviolet'],
}

const MIN_SCENE_DURATION_MS = 25000

export class NarrativeDirector {
  private _scene:   SceneName   = 'plasma'
  private _palette: PaletteName = 'void'
  private sceneSinceMs          = 0
  private recentScenes:          SceneName[] = []
  private rng                   = 0.37  // deterministic seed

  get scene():   SceneName   { return this._scene }
  get palette(): PaletteName { return this._palette }

  update(phase: AudioPhase, drop: boolean, nowMs: number): void {
    if (drop && this._scene !== 'particle_universe') {
      this._switchScene('particle_universe', nowMs)
      this._switchPalette(PHASE_PALETTE_AFFINITY['drop'])
      return
    }

    if (!drop && nowMs - this.sceneSinceMs > MIN_SCENE_DURATION_MS) {
      const preferred  = PHASE_SCENE_AFFINITY[phase]
      const candidates = preferred.filter(s => !this.recentScenes.slice(-2).includes(s))
      const pool       = candidates.length > 0 ? candidates : preferred
      const next       = pool[0]

      if (next !== this._scene) {
        this._switchScene(next, nowMs)
        this._switchPalette(PHASE_PALETTE_AFFINITY[phase])
      }
    }
  }

  reset(): void {
    this._scene        = 'plasma'
    this._palette      = 'void'
    this.sceneSinceMs  = 0
    this.recentScenes  = []
  }

  private _switchScene(scene: SceneName, nowMs: number): void {
    this._scene       = scene
    this.sceneSinceMs = nowMs
    this.recentScenes.push(scene)
    if (this.recentScenes.length > 5) this.recentScenes.shift()
  }

  private _switchPalette(options: PaletteName[]): void {
    // Deterministic rotation through options to avoid random re-renders
    this.rng           = (this.rng * 1664525 + 1013904223) % 1
    const idx          = Math.floor(Math.abs(this.rng) * options.length) % options.length
    this._palette      = options[idx]
  }
}
