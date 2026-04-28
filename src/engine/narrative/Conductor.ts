import type { AudioPhase } from '@/types/narrative'
import type { SceneName, PaletteName } from '@/types/audio'
import type { CompositionConfig, LayerConfig } from '@/types/composition'

type BackScene = 'particle_universe' | 'morphing_entity' | 'terrain'
type MidScene  = 'plasma' | 'kaleidoscope' | 'wormhole' | 'tunnel' | 'glitch'

interface PhaseTarget {
  back:         BackScene
  backOpacity:  number
  mid:          MidScene
  midOpacity:   number
  transitionMs: number
  palette:      PaletteName
}

const PHASE_TARGETS: Record<AudioPhase, PhaseTarget> = {
  sparse:   { back: 'particle_universe', backOpacity: 0.25, mid: 'wormhole',     midOpacity: 0.18, transitionMs: 3000, palette: 'void'        },
  building: { back: 'particle_universe', backOpacity: 0.55, mid: 'kaleidoscope', midOpacity: 0.45, transitionMs: 1800, palette: 'ultraviolet'  },
  peak:     { back: 'particle_universe', backOpacity: 0.80, mid: 'plasma',       midOpacity: 0.60, transitionMs: 1500, palette: 'neon'         },
  drop:     { back: 'particle_universe', backOpacity: 1.00, mid: 'plasma',       midOpacity: 0.00, transitionMs: 0,    palette: 'fire'         },
  falling:  { back: 'morphing_entity',   backOpacity: 0.65, mid: 'wormhole',     midOpacity: 0.38, transitionMs: 2000, palette: 'sunset'       },
}

const MID_ROTATION: Record<AudioPhase, MidScene[]> = {
  sparse:   ['wormhole', 'tunnel'],
  building: ['kaleidoscope', 'wormhole', 'plasma'],
  peak:     ['plasma', 'kaleidoscope', 'glitch'],
  drop:     ['plasma'],
  falling:  ['wormhole', 'plasma'],
}

const MID_ROTATION_MS = 45_000

function makeLayer(scene: SceneName, targetOpacity: number, transitionMs: number): LayerConfig {
  return { scene, targetOpacity, transitionMs }
}

export class Conductor {
  private _back:    LayerConfig
  private _mid:     LayerConfig
  private _palette: PaletteName = 'void'

  private midSinceMs    = 0
  private midRotIdx     = 0
  private prevPhase: AudioPhase | null = null

  constructor() {
    const t = PHASE_TARGETS['sparse']
    this._back = makeLayer(t.back, t.backOpacity, 1000)
    this._mid  = makeLayer(t.mid,  t.midOpacity,  1000)
  }

  get state(): CompositionConfig {
    return {
      back:    { ...this._back },
      mid:     { ...this._mid },
      palette: this._palette,
    }
  }

  update(phase: AudioPhase, nowMs: number): void {
    const t = PHASE_TARGETS[phase]
    this._palette = t.palette

    // Back layer: swap scene + update target opacity
    if (this._back.scene !== t.back) {
      this._back = makeLayer(t.back, t.backOpacity, t.transitionMs)
    } else {
      this._back.targetOpacity = t.backOpacity
      this._back.transitionMs  = t.transitionMs
    }

    // Mid layer: phase change or 45s rotation
    const phaseChanged = phase !== this.prevPhase
    const rotationDue  = nowMs - this.midSinceMs > MID_ROTATION_MS
    this.prevPhase     = phase

    if (phaseChanged) {
      // Phase changed: set mid to phase default
      this._mid = makeLayer(t.mid, t.midOpacity, t.transitionMs)
      this.midSinceMs = nowMs
      this.midRotIdx  = 0
    } else if (rotationDue) {
      // Rotate to next mid scene for this phase
      const rotation   = MID_ROTATION[phase]
      const candidates = rotation.filter(s => s !== this._mid.scene)
      const pool       = candidates.length > 0 ? candidates : rotation
      this.midRotIdx   = (this.midRotIdx + 1) % pool.length
      this._mid = makeLayer(pool[this.midRotIdx], t.midOpacity, t.transitionMs)
      this.midSinceMs  = nowMs
    } else {
      this._mid.targetOpacity = t.midOpacity
      this._mid.transitionMs  = t.transitionMs
    }
  }

  reset(): void {
    const t       = PHASE_TARGETS['sparse']
    this._back    = makeLayer(t.back, t.backOpacity, 1000)
    this._mid     = makeLayer(t.mid,  t.midOpacity,  1000)
    this._palette = 'void'
    this.midSinceMs   = 0
    this.midRotIdx    = 0
    this.prevPhase    = null
  }
}
