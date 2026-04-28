import { describe, it, expect, beforeEach } from 'vitest'
import { Conductor } from '../Conductor'

describe('Conductor', () => {
  let c: Conductor

  beforeEach(() => { c = new Conductor(42) })

  it('initializes within sparse pools', () => {
    const s = c.state
    expect(['star_field', 'particle_universe', 'terrain', 'nebula', 'planet', 'black_hole', 'galaxy', 'solar_system']).toContain(s.back.scene)
    expect(['wormhole', 'aurora', 'ripple', 'god_rays']).toContain(s.mid.scene)
    expect(['midnight', 'ash', 'ice']).toContain(s.palette)
    expect(['zoom_in', 'zoom_out', 'shatter', 'dissolve', 'warp']).toContain(s.backTransition)
    expect(s.transitionDuration).toBe(1500)
  })

  it('peak phase picks from peak pools', () => {
    c.update('peak', 0)
    const s = c.state
    expect(['particle_universe', 'ribbon_flow', 'figure', 'cosmos_figure', 'murmuration', 'sacred_geom', 'dna_helix']).toContain(s.back.scene)
    expect(['plasma', 'fractal', 'lissajous', 'god_rays']).toContain(s.mid.scene)
    expect(['neon', 'acid', 'solar', 'plasma']).toContain(s.palette)
    expect(s.back.targetOpacity).toBe(0.80)
    expect(s.mid.targetOpacity).toBe(0.60)
    expect(s.transitionDuration).toBe(1500)
  })

  it('falling phase picks from falling pools', () => {
    c.update('falling', 0)
    expect(['figure', 'morphing_entity', 'crystal_cave', 'cosmos_figure', 'approaching_entity', 'nebula', 'cell_forms']).toContain(c.state.back.scene)
    expect(c.state.back.targetOpacity).toBe(0.65)
  })

  it('drop phase zeroes mid opacity instantly and uses short transition', () => {
    c.update('drop', 0)
    expect(c.state.mid.targetOpacity).toBe(0.00)
    expect(c.state.mid.transitionMs).toBe(0)
    expect(c.state.back.targetOpacity).toBe(1.00)
    expect(c.state.transitionDuration).toBe(750)
  })

  it('mid rotation stays within the current phase pool', () => {
    c.update('peak', 0)
    const first = c.state.mid.scene
    c.update('peak', 46_000)
    const second = c.state.mid.scene
    expect(['plasma', 'fractal', 'lissajous', 'god_rays']).toContain(second)
    expect(second).not.toBe(first)
  })

  it('backTransition is a valid TransitionType on any phase change', () => {
    c.update('building', 0)
    c.update('peak', 1000)
    expect(['zoom_in', 'zoom_out', 'shatter', 'dissolve', 'warp']).toContain(c.state.backTransition)
  })

  it('reset returns to sparse pools with default transition', () => {
    c.update('peak', 0)
    c.reset()
    const s = c.state
    expect(['star_field', 'particle_universe', 'terrain', 'nebula', 'planet', 'black_hole', 'galaxy', 'solar_system']).toContain(s.back.scene)
    expect(['wormhole', 'aurora', 'ripple', 'god_rays']).toContain(s.mid.scene)
    expect(['midnight', 'ash', 'ice']).toContain(s.palette)
    expect(s.transitionDuration).toBe(1500)
  })
})
