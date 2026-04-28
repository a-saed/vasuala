import type { AudioPhase } from '@/types/narrative'
import type { SceneName, PaletteName } from '@/types/audio'
import type { CompositionConfig, LayerConfig } from '@/types/composition'

type BackScene = Extract<SceneName,
  | 'particle_universe' | 'morphing_entity' | 'terrain'
  | 'star_field' | 'figure' | 'crystal_cave' | 'ribbon_flow'>

type MidScene = Extract<SceneName,
  | 'plasma' | 'kaleidoscope' | 'wormhole' | 'tunnel' | 'glitch'
  | 'aurora' | 'ripple' | 'fractal' | 'lissajous'>

interface PhaseTarget {
  backPool:     BackScene[]
  backOpacity:  number
  midPool:      MidScene[]
  midOpacity:   number
  transitionMs: number
  palettePool:  PaletteName[]
}

const PHASE_TARGETS: Record<AudioPhase, PhaseTarget> = {
  sparse: {
    backPool:     ['star_field', 'particle_universe', 'terrain'],
    backOpacity:  0.25,
    midPool:      ['wormhole', 'aurora', 'ripple'],
    midOpacity:   0.18,
    transitionMs: 3000,
    palettePool:  ['midnight', 'ash', 'ice'],
  },
  building: {
    backPool:     ['crystal_cave', 'particle_universe', 'star_field'],
    backOpacity:  0.55,
    midPool:      ['aurora', 'kaleidoscope', 'tunnel'],
    midOpacity:   0.45,
    transitionMs: 1800,
    palettePool:  ['midnight', 'amber', 'crimson'],
  },
  peak: {
    backPool:     ['particle_universe', 'ribbon_flow', 'figure'],
    backOpacity:  0.80,
    midPool:      ['plasma', 'fractal', 'lissajous'],
    midOpacity:   0.60,
    transitionMs: 1500,
    palettePool:  ['neon', 'acid', 'solar', 'plasma'],
  },
  drop: {
    backPool:     ['particle_universe', 'ribbon_flow'],
    backOpacity:  1.00,
    midPool:      ['fractal', 'lissajous'],
    midOpacity:   0.00,
    transitionMs: 0,
    palettePool:  ['solar', 'neon', 'prism'],
  },
  falling: {
    backPool:     ['figure', 'morphing_entity', 'crystal_cave'],
    backOpacity:  0.65,
    midPool:      ['ripple', 'wormhole', 'aurora'],
    midOpacity:   0.38,
    transitionMs: 2000,
    palettePool:  ['amber', 'crimson', 'plasma'],
  },
}

const MID_ROTATION_MS = 45_000

function makeLayer(scene: SceneName, targetOpacity: number, transitionMs: number): LayerConfig {
  return { scene, targetOpacity, transitionMs }
}

export class Conductor {
  private _back:    LayerConfig
  private _mid:     LayerConfig
  private _palette: PaletteName

  private midSinceMs    = 0
  private prevPhase: AudioPhase | null = null
  private lcg: number

  constructor(seed: number = Date.now()) {
    this.lcg = seed >>> 0
    const t       = PHASE_TARGETS['sparse']
    const back    = this._pickFrom(t.backPool)
    const mid     = this._pickFrom(t.midPool)
    const palette = this._pickFrom(t.palettePool)
    this._back    = makeLayer(back, t.backOpacity, 1000)
    this._mid     = makeLayer(mid,  t.midOpacity,  1000)
    this._palette = palette
  }

  private _nextUint(): number {
    this.lcg = (Math.imul(this.lcg, 1664525) + 1013904223) >>> 0
    return this.lcg
  }

  private _pickFrom<T>(pool: T[], exclude?: T): T {
    const candidates = exclude !== undefined ? pool.filter(s => s !== exclude) : pool
    const src = candidates.length > 0 ? candidates : pool
    return src[this._nextUint() % src.length]
  }

  get state(): CompositionConfig {
    return {
      back:    { ...this._back },
      mid:     { ...this._mid },
      palette: this._palette,
    }
  }

  update(phase: AudioPhase, nowMs: number): void {
    const t           = PHASE_TARGETS[phase]
    const phaseChanged = phase !== this.prevPhase
    this.prevPhase    = phase

    if (phaseChanged) {
      const newBack = this._pickFrom(t.backPool, this._back.scene as BackScene)
      this._back    = makeLayer(newBack, t.backOpacity, t.transitionMs)
      this._mid     = makeLayer(this._pickFrom(t.midPool), t.midOpacity, t.transitionMs)
      this._palette = this._pickFrom(t.palettePool)
      this.midSinceMs = nowMs
      return
    }

    // Same phase — update opacities
    this._back.targetOpacity = t.backOpacity
    this._back.transitionMs  = t.transitionMs

    // Mid rotation after 45s
    if (nowMs - this.midSinceMs > MID_ROTATION_MS) {
      this._mid       = makeLayer(this._pickFrom(t.midPool, this._mid.scene as MidScene), t.midOpacity, t.transitionMs)
      this.midSinceMs = nowMs
    } else {
      this._mid.targetOpacity = t.midOpacity
      this._mid.transitionMs  = t.transitionMs
    }
  }

  reset(): void {
    const t       = PHASE_TARGETS['sparse']
    this._back    = makeLayer(this._pickFrom(t.backPool), t.backOpacity, 1000)
    this._mid     = makeLayer(this._pickFrom(t.midPool),  t.midOpacity,  1000)
    this._palette = this._pickFrom(t.palettePool)
    this.midSinceMs  = 0
    this.prevPhase   = null
  }
}
