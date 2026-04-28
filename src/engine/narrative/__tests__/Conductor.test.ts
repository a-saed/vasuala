import { describe, it, expect, beforeEach } from 'vitest'
import { Conductor } from '../Conductor'

describe('Conductor', () => {
  let c: Conductor

  beforeEach(() => { c = new Conductor() })

  it('initializes with sparse composition', () => {
    const s = c.state
    expect(s.back.scene).toBe('particle_universe')
    expect(s.mid.scene).toBe('wormhole')
    expect(s.palette).toBe('void')
  })

  it('peak phase sets correct back + mid targets', () => {
    c.update('peak', 0)
    const s = c.state
    expect(s.back.scene).toBe('particle_universe')
    expect(s.back.targetOpacity).toBe(0.80)
    expect(s.mid.scene).toBe('plasma')
    expect(s.mid.targetOpacity).toBe(0.60)
    expect(s.palette).toBe('neon')
  })

  it('falling phase puts morphing_entity in back', () => {
    c.update('falling', 0)
    expect(c.state.back.scene).toBe('morphing_entity')
    expect(c.state.back.targetOpacity).toBe(0.65)
  })

  it('drop phase zeroes mid opacity instantly', () => {
    c.update('drop', 0)
    expect(c.state.mid.targetOpacity).toBe(0.00)
    expect(c.state.mid.transitionMs).toBe(0)
    expect(c.state.back.targetOpacity).toBe(1.00)
  })

  it('rotates mid scene after 45s on same phase', () => {
    c.update('peak', 0)
    const first = c.state.mid.scene
    c.update('peak', 46_000)
    expect(c.state.mid.scene).not.toBe(first)
  })

  it('reset returns to sparse defaults', () => {
    c.update('peak', 0)
    c.reset()
    const s = c.state
    expect(s.back.scene).toBe('particle_universe')
    expect(s.mid.scene).toBe('wormhole')
    expect(s.palette).toBe('void')
  })
})
