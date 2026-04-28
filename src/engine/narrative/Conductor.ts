import type { AudioPhase } from '@/types/narrative'
import type { SceneName, PaletteName } from '@/types/audio'
import type { CompositionConfig, LayerConfig, TransitionType } from '@/types/composition'

type BackScene = Extract<SceneName,
  | 'particle_universe' | 'morphing_entity' | 'terrain'
  | 'star_field' | 'figure' | 'crystal_cave' | 'ribbon_flow'
  | 'cosmos_figure' | 'planet' | 'black_hole' | 'nebula' | 'approaching_entity'
  | 'galaxy' | 'solar_system' | 'city_grid' | 'wireframe_city' | 'ocean'
  | 'murmuration' | 'sacred_geom' | 'gravity_well' | 'dna_helix' | 'cell_forms'>

type MidScene = Extract<SceneName,
  | 'plasma' | 'kaleidoscope' | 'wormhole' | 'tunnel'
  | 'aurora' | 'ripple' | 'fractal' | 'lissajous'
  | 'god_rays' | 'energy_field'>

interface PhaseTarget {
  backPool:           BackScene[]
  backOpacity:        number
  midPool:            MidScene[]
  midOpacity:         number
  transitionMs:       number
  palettePool:        PaletteName[]
  transitionDuration: number
}

const PHASE_TARGETS: Record<AudioPhase, PhaseTarget> = {
  sparse: {
    backPool:           ['star_field', 'particle_universe', 'terrain', 'nebula', 'planet', 'black_hole', 'galaxy', 'solar_system'],
    backOpacity:        0.25,
    midPool:            ['wormhole', 'aurora', 'ripple', 'god_rays'],
    midOpacity:         0.18,
    transitionMs:       3000,
    palettePool:        ['midnight', 'ash', 'ice'],
    transitionDuration: 1500,
  },
  building: {
    backPool:           ['crystal_cave', 'particle_universe', 'star_field', 'approaching_entity', 'city_grid', 'ocean', 'wireframe_city'],
    backOpacity:        0.55,
    midPool:            ['aurora', 'kaleidoscope', 'tunnel', 'energy_field'],
    midOpacity:         0.45,
    transitionMs:       1800,
    palettePool:        ['midnight', 'amber', 'crimson'],
    transitionDuration: 1500,
  },
  peak: {
    backPool:           ['particle_universe', 'ribbon_flow', 'figure', 'cosmos_figure', 'murmuration', 'sacred_geom', 'dna_helix'],
    backOpacity:        0.80,
    midPool:            ['plasma', 'fractal', 'lissajous', 'god_rays'],
    midOpacity:         0.60,
    transitionMs:       1500,
    palettePool:        ['neon', 'acid', 'solar', 'plasma'],
    transitionDuration: 1500,
  },
  drop: {
    backPool:           ['particle_universe', 'ribbon_flow', 'black_hole', 'galaxy', 'gravity_well'],
    backOpacity:        1.00,
    midPool:            ['fractal', 'lissajous'],
    midOpacity:         0.00,
    transitionMs:       0,
    palettePool:        ['solar', 'neon', 'prism'],
    transitionDuration: 750,
  },
  falling: {
    backPool:           ['figure', 'morphing_entity', 'crystal_cave', 'cosmos_figure', 'approaching_entity', 'nebula', 'cell_forms'],
    backOpacity:        0.65,
    midPool:            ['ripple', 'wormhole', 'aurora', 'energy_field'],
    midOpacity:         0.38,
    transitionMs:       2000,
    palettePool:        ['amber', 'crimson', 'plasma'],
    transitionDuration: 1500,
  },
}

// FROM->TO lookup — key: "fromScene->toScene"
const TRANSITION_MAP: Partial<Record<string, TransitionType>> = {
  'star_field->planet':                'zoom_in',
  'star_field->black_hole':            'zoom_in',
  'nebula->planet':                    'zoom_in',
  'nebula->cosmos_figure':             'dissolve',
  'planet->city_grid':                 'zoom_in',
  'planet->cosmos_figure':             'zoom_out',
  'planet->approaching_entity':        'zoom_out',
  'black_hole->star_field':            'zoom_out',
  'black_hole->galaxy':                'zoom_out',
  'city_grid->cosmos_figure':          'zoom_out',
  'cosmos_figure->black_hole':         'zoom_in',
  'cosmos_figure->murmuration':        'dissolve',
  'approaching_entity->cosmos_figure': 'dissolve',
  'approaching_entity->black_hole':    'zoom_in',
  'crystal_cave->fractal':             'zoom_in',
  'ocean->city_grid':                  'zoom_out',
  'murmuration->sacred_geom':          'warp',
  'galaxy->planet':                    'zoom_in',
  'solar_system->planet':              'zoom_in',
  'ocean->cosmos_figure':              'zoom_out',
  'city_grid->wireframe_city':         'zoom_in',
  'cosmos_figure->sacred_geom':        'dissolve',
  'sacred_geom->gravity_well':         'zoom_in',
  'dna_helix->cell_forms':             'dissolve',
  'gravity_well->black_hole':          'zoom_in',
}

const MID_ROTATION_MS = 45_000

function makeLayer(scene: SceneName, targetOpacity: number, transitionMs: number): LayerConfig {
  return { scene, targetOpacity, transitionMs }
}

export class Conductor {
  private _back:               LayerConfig
  private _mid:                LayerConfig
  private _palette:            PaletteName
  private _backTransition:     TransitionType = 'warp'
  private _transitionDuration: number         = 1500

  private midSinceMs = 0
  private prevPhase: AudioPhase | null = null
  private lcg: number

  constructor(seed: number = Date.now()) {
    this.lcg = seed >>> 0
    const t           = PHASE_TARGETS['sparse']
    this._back        = makeLayer(this._pickFrom(t.backPool), t.backOpacity, 1000)
    this._mid         = makeLayer(this._pickFrom(t.midPool),  t.midOpacity,  1000)
    this._palette     = this._pickFrom(t.palettePool)
    this._transitionDuration = t.transitionDuration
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
      back:               { ...this._back },
      mid:                { ...this._mid },
      palette:            this._palette,
      backTransition:     this._backTransition,
      transitionDuration: this._transitionDuration,
    }
  }

  update(phase: AudioPhase, nowMs: number): void {
    const t            = PHASE_TARGETS[phase]
    const phaseChanged = phase !== this.prevPhase
    this.prevPhase     = phase

    this._transitionDuration = t.transitionDuration

    if (phaseChanged) {
      const newBack = this._pickFrom(t.backPool, this._back.scene as BackScene)
      const key     = `${this._back.scene as string}->${newBack as string}`
      this._backTransition = TRANSITION_MAP[key] ?? 'warp'
      this._back    = makeLayer(newBack, t.backOpacity, t.transitionMs)
      this._mid     = makeLayer(this._pickFrom(t.midPool), t.midOpacity, t.transitionMs)
      this._palette = this._pickFrom(t.palettePool)
      this.midSinceMs = nowMs
      return
    }

    this._back.targetOpacity = t.backOpacity
    this._back.transitionMs  = t.transitionMs

    if (nowMs - this.midSinceMs > MID_ROTATION_MS) {
      this._mid       = makeLayer(this._pickFrom(t.midPool, this._mid.scene as MidScene), t.midOpacity, t.transitionMs)
      this.midSinceMs = nowMs
    } else {
      this._mid.targetOpacity = t.midOpacity
      this._mid.transitionMs  = t.transitionMs
    }
  }

  reset(): void {
    const t              = PHASE_TARGETS['sparse']
    this._back           = makeLayer(this._pickFrom(t.backPool), t.backOpacity, 1000)
    this._mid            = makeLayer(this._pickFrom(t.midPool),  t.midOpacity,  1000)
    this._palette        = this._pickFrom(t.palettePool)
    this._backTransition = 'warp'
    this._transitionDuration = t.transitionDuration
    this.midSinceMs      = 0
    this.prevPhase       = null
  }
}
