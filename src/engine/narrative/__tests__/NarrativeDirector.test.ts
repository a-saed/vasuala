import { describe, it, expect, beforeEach } from 'vitest'
import { NarrativeDirector } from '../NarrativeDirector'

describe('NarrativeDirector', () => {
  let director: NarrativeDirector

  beforeEach(() => {
    director = new NarrativeDirector()
  })

  it('switches to particle_universe on drop', () => {
    director.update('sparse', false, 0)
    director.update('drop', true, 1000)
    expect(director.scene).toBe('particle_universe')
  })

  it('does not switch scene before min duration', () => {
    const initialScene = director.scene
    director.update('peak', false, 0)
    director.update('peak', false, 5000) // only 5s, min is 25s
    expect(director.scene).toBe(initialScene)
  })

  it('switches scene after min duration when phase changes', () => {
    director.update('sparse', false, 0)
    // advance 26 seconds
    director.update('peak', false, 26000)
    expect(['particle_universe', 'plasma', 'kaleidoscope']).toContain(director.scene)
  })

  it('avoids recently used scenes', () => {
    // Force two specific scenes into history
    director.update('drop', true, 0)  // → particle_universe
    director.update('peak', false, 26000)
    const first = director.scene
    director.update('peak', false, 52000)
    const second = director.scene
    // Should not repeat immediately
    expect(second).not.toBe('particle_universe') // just came from drop
  })

  it('reset returns to initial state', () => {
    director.update('drop', true, 0)
    director.reset()
    expect(director.scene).toBe('plasma')
    expect(director.palette).toBe('void')
  })
})
