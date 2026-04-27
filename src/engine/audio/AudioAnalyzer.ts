import type { AudioBands } from '@/types/audio'

const HISTORY_SIZE = 300    // ~5s at 60fps
const DROP_THRESHOLD = 1.6  // recent energy must be 160% of older avg
const DROP_COOLDOWN_MS = 2500
const BEAT_IMPULSE_DECAY = 8.0  // units/sec — decays from 1.0 to 0 in ~125ms

export class AudioAnalyzer {
  private history: number[] = []
  private dropExpiresAt = 0
  private dropCooldownUntil = 0
  private prevBeatPhase = 0

  // All outputs
  energy = 0
  beatImpulse = 0
  drop = false

  update(bands: AudioBands, beatPhase: number, nowMs: number, dtSec: number): void {
    this._updateEnergy(bands.presence)
    this._updateBeatImpulse(beatPhase, dtSec)
    this._updateDrop(bands.presence, nowMs)
  }

  reset(): void {
    this.history = []
    this.dropExpiresAt = 0
    this.dropCooldownUntil = 0
    this.prevBeatPhase = 0
    this.energy = 0
    this.beatImpulse = 0
    this.drop = false
  }

  private _updateEnergy(presence: number): void {
    this.history.push(presence)
    if (this.history.length > HISTORY_SIZE) this.history.shift()
    const sum = this.history.reduce((a, b) => a + b, 0)
    this.energy = sum / this.history.length
  }

  private _updateBeatImpulse(beatPhase: number, dtSec: number): void {
    // Beat fires when phase wraps (drops from near-1 back to near-0)
    if (this.prevBeatPhase > 0.85 && beatPhase < 0.15) {
      this.beatImpulse = 1.0
    } else {
      this.beatImpulse = Math.max(0, this.beatImpulse - BEAT_IMPULSE_DECAY * dtSec)
    }
    this.prevBeatPhase = beatPhase
  }

  private _updateDrop(_presence: number, nowMs: number): void {
    if (this.history.length < 240) return  // need full 4s window for reliable comparison

    if (nowMs > this.dropCooldownUntil) {
      const recent = this.history.slice(-30).reduce((a, b) => a + b, 0) / 30
      const olderSlice = this.history.slice(-240, -30)
      const older = olderSlice.reduce((a, b) => a + b, 0) / olderSlice.length

      if (older > 0.04 && recent > older * DROP_THRESHOLD) {
        this.dropExpiresAt = nowMs + 500
        this.dropCooldownUntil = nowMs + DROP_COOLDOWN_MS
      }
    }

    this.drop = nowMs < this.dropExpiresAt
  }
}
