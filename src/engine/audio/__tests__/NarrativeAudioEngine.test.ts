import { describe, it, expect, beforeEach } from 'vitest'
import { NarrativeAudioEngine } from '../NarrativeAudioEngine'
import type { AudioBands } from '@/types/audio'

const fakeBands = (presence: number): AudioBands => ({
  bass: presence * 0.8,
  mid: presence * 0.5,
  high: presence * 0.3,
  presence,
  raw: new Float32Array(1024),
})

function runFrames(engine: NarrativeAudioEngine, presence: number, count: number, nowMs = 0) {
  for (let i = 0; i < count; i++) {
    engine.update(fakeBands(presence), 0.5, nowMs + i * 16, 0.016)
  }
}

describe('NarrativeAudioEngine', () => {
  let engine: NarrativeAudioEngine

  beforeEach(() => {
    engine = new NarrativeAudioEngine()
  })

  it('starts in sparse phase', () => {
    expect(engine.state.phase).toBe('sparse')
  })

  it('transitions to peak when sustained high energy', () => {
    // First fill micro/meso with low energy
    runFrames(engine, 0.1, 300, 0)
    // Then run high energy for 5s (300 frames)
    runFrames(engine, 0.8, 300, 300 * 16)
    expect(engine.state.phase).toBe('peak')
  })

  it('fires drop phase on sudden energy spike', () => {
    runFrames(engine, 0.2, 120, 0)
    // Spike to simulate drop
    engine.update(fakeBands(0.9), 0, 120 * 16, 0.016)
    engine.update(fakeBands(0.9), 0, 120 * 16 + 16, 0.016)
    // drop detection fires on sustained spike
    runFrames(engine, 0.9, 30, 120 * 16 + 32)
    expect(engine.state.phase).toBe('drop')
  })

  it('release decays after drop', () => {
    runFrames(engine, 0.2, 120, 0)
    runFrames(engine, 0.95, 30, 120 * 16)
    const releaseAtDrop = engine.state.release
    // Advance time with normal energy — release should decay
    runFrames(engine, 0.4, 60, 150 * 16)
    expect(engine.state.release).toBeLessThan(releaseAtDrop + 0.01)
  })

  it('spectralBrightness is higher for high-freq heavy audio', () => {
    const brightBands: AudioBands = { bass: 0.1, mid: 0.4, high: 0.9, presence: 0.5, raw: new Float32Array(1024) }
    const darkBands: AudioBands  = { bass: 0.9, mid: 0.3, high: 0.1, presence: 0.5, raw: new Float32Array(1024) }
    engine.update(brightBands, 0, 0, 0.016)
    const bright = engine.state.spectralBrightness
    engine.reset()
    engine.update(darkBands, 0, 0, 0.016)
    const dark = engine.state.spectralBrightness
    expect(bright).toBeGreaterThan(dark)
  })

  it('reset clears all state', () => {
    runFrames(engine, 0.8, 300, 0)
    engine.reset()
    expect(engine.state.phase).toBe('sparse')
    expect(engine.state.tension).toBe(0)
    expect(engine.state.release).toBe(0)
    expect(engine.energy).toBe(0)
  })
})
