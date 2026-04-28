import { describe, it, expect, beforeEach } from 'vitest'
import { Conductor } from '../Conductor'

describe('Conductor', () => {
  let c: Conductor

  beforeEach(() => { c = new Conductor(42) }) // fixed seed for determinism

  it('initializes within sparse pools', () => {
    const s = c.state
    expect(['star_field', 'particle_universe', 'terrain']).toContain(s.back.scene)
    expect(['wormhole', 'aurora', 'ripple']).toContain(s.mid.scene)
    expect(['midnight', 'ash', 'ice']).toContain(s.palette)
  })

  it('peak phase picks from peak pools', () => {
    c.update('peak', 0)
    const s = c.state
    expect(['particle_universe', 'ribbon_flow', 'figure']).toContain(s.back.scene)
    expect(['plasma', 'fractal', 'lissajous']).toContain(s.mid.scene)
    expect(['neon', 'acid', 'solar', 'plasma']).toContain(s.palette)
    expect(s.back.targetOpacity).toBe(0.80)
    expect(s.mid.targetOpacity).toBe(0.60)
  })

  it('falling phase picks from falling pools', () => {
    c.update('falling', 0)
    expect(['figure', 'morphing_entity', 'crystal_cave']).toContain(c.state.back.scene)
    expect(c.state.back.targetOpacity).toBe(0.65)
  })

  it('drop phase zeroes mid opacity instantly', () => {
    c.update('drop', 0)
    expect(c.state.mid.targetOpacity).toBe(0.00)
    expect(c.state.mid.transitionMs).toBe(0)
    expect(c.state.back.targetOpacity).toBe(1.00)
  })

  it('mid rotation stays within the current phase pool', () => {
    c.update('peak', 0)
    const first = c.state.mid.scene
    c.update('peak', 46_000)
    const second = c.state.mid.scene
    expect(['plasma', 'fractal', 'lissajous']).toContain(second)
    expect(second).not.toBe(first)
  })

  it('reset returns to sparse pools', () => {
    c.update('peak', 0)
    c.reset()
    const s = c.state
    expect(['star_field', 'particle_universe', 'terrain']).toContain(s.back.scene)
    expect(['wormhole', 'aurora', 'ripple']).toContain(s.mid.scene)
    expect(['midnight', 'ash', 'ice']).toContain(s.palette)
  })
})
