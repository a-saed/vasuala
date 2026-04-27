import type { AudioBands } from '@/types/audio'
import type { AudioPhase, NarrativeState } from '@/types/narrative'

const MICRO_WINDOW       = 120   // 2s @ 60fps
const MESO_WINDOW        = 1800  // 30s @ 60fps
const MACRO_WINDOW       = 7200  // 120s @ 60fps
const PHASE_MIN_HOLD_MS  = 3000
const TENSION_TAU        = 1.5   // seconds
const RELEASE_TAU        = 8.0   // seconds
const BEAT_IMPULSE_DECAY = 8.0
const DROP_THRESHOLD     = 1.6
const DROP_COOLDOWN_MS   = 2500

export class NarrativeAudioEngine {
  private micro: number[] = []
  private meso:  number[] = []
  private macro: number[] = []

  private _phase: AudioPhase = 'sparse'
  private _phaseSinceMs      = 0
  private _tension           = 0
  private _release           = 0
  private _spectralBrightness = 0
  private _arc               = 0

  private prevBeatPhase      = 0
  private dropExpiresAt      = 0
  private dropCooldownUntil  = 0

  energy      = 0
  beatImpulse = 0
  drop        = false

  get state(): NarrativeState {
    return {
      phase: this._phase,
      tension: this._tension,
      release: this._release,
      spectralBrightness: this._spectralBrightness,
      arc: this._arc,
    }
  }

  update(bands: AudioBands, beatPhase: number, nowMs: number, dtSec: number): void {
    this._push(bands.presence)
    this._updateBeatImpulse(beatPhase, dtSec)
    this._updateDrop(nowMs)
    this._updateSpectralBrightness(bands)
    this._updatePhase(nowMs)
    this._updateTension(dtSec)
    this._updateRelease(dtSec)
    this._updateArc()
    this.energy = this._meanLast(this.micro, this.micro.length)
  }

  reset(): void {
    this.micro = []; this.meso = []; this.macro = []
    this._phase = 'sparse'; this._phaseSinceMs = 0
    this._tension = 0; this._release = 0
    this._spectralBrightness = 0; this._arc = 0
    this.energy = 0; this.beatImpulse = 0; this.drop = false
    this.prevBeatPhase = 0; this.dropExpiresAt = 0; this.dropCooldownUntil = 0
  }

  private _push(v: number): void {
    this.micro.push(v); if (this.micro.length > MICRO_WINDOW) this.micro.shift()
    this.meso.push(v);  if (this.meso.length  > MESO_WINDOW)  this.meso.shift()
    this.macro.push(v); if (this.macro.length  > MACRO_WINDOW) this.macro.shift()
  }

  private _meanLast(arr: number[], n: number): number {
    if (arr.length === 0) return 0
    const slice = arr.slice(Math.max(0, arr.length - n))
    return slice.reduce((a, b) => a + b, 0) / slice.length
  }

  private _meanRange(arr: number[], fromEnd: number, toEnd: number): number {
    const start = Math.max(0, arr.length - fromEnd)
    const end   = Math.max(0, arr.length - toEnd)
    if (start >= end) return 0
    const slice = arr.slice(start, end)
    return slice.length > 0 ? slice.reduce((a, b) => a + b, 0) / slice.length : 0
  }

  private _updateBeatImpulse(beatPhase: number, dtSec: number): void {
    if (this.prevBeatPhase > 0.85 && beatPhase < 0.15) {
      this.beatImpulse = 1.0
    } else {
      this.beatImpulse = Math.max(0, this.beatImpulse - BEAT_IMPULSE_DECAY * dtSec)
    }
    this.prevBeatPhase = beatPhase
  }

  private _updateDrop(nowMs: number): void {
    if (this.micro.length < 60) { this.drop = false; return }

    if (nowMs > this.dropCooldownUntil) {
      const recent = this._meanLast(this.micro, 30)
      const older  = this._meanRange(this.micro, this.micro.length, 30)

      if (older > 0.04 && recent > older * DROP_THRESHOLD) {
        this.dropExpiresAt    = nowMs + 500
        this.dropCooldownUntil = nowMs + DROP_COOLDOWN_MS
      }
    }
    this.drop = nowMs < this.dropExpiresAt
  }

  private _updateSpectralBrightness(bands: AudioBands): void {
    const weighted = bands.bass * 0.1 + bands.mid * 0.4 + bands.high * 0.9
    const total    = bands.bass + bands.mid + bands.high
    this._spectralBrightness = total > 0 ? Math.min(1, (weighted / (total + 0.001)) / 0.9) : 0
  }

  private _updatePhase(nowMs: number): void {
    // Drop overrides everything — check before meso fill guard
    if (this.drop) {
      if (this._phase !== 'drop') { this._phase = 'drop'; this._phaseSinceMs = nowMs }
      return
    }

    if (this.meso.length < 600) return

    if (nowMs - this._phaseSinceMs < PHASE_MIN_HOLD_MS) return

    const mesoAvg    = this._meanLast(this.meso, this.meso.length)
    const recentMeso = this._meanLast(this.meso, 300)   // last 5s
    const olderMeso  = this._meanRange(this.meso, 600, 300) // 5–10s ago
    const microAvg   = this._meanLast(this.micro, this.micro.length)
    const mesoSlope  = recentMeso - olderMeso

    let next: AudioPhase
    if (microAvg < mesoAvg * 0.4) {
      next = 'sparse'
    } else if (microAvg > mesoAvg * 1.2) {
      // Sustained high energy relative to history — peak regardless of slope
      next = 'peak'
    } else if (mesoSlope > 0.02) {
      next = 'building'
    } else if (mesoSlope < -0.02 && (this._phase === 'peak' || this._phase === 'drop')) {
      next = 'falling'
    } else if (mesoSlope > 0.02 && this._phase === 'falling') {
      next = 'building'
    } else {
      next = this._phase
    }

    if (next !== this._phase) { this._phase = next; this._phaseSinceMs = nowMs }
  }

  private _updateTension(dtSec: number): void {
    if (this.meso.length < 300) return
    const recentMeso = this._meanLast(this.meso, 300)
    const olderMeso  = this._meanRange(this.meso, 600, 300)
    const slope      = Math.max(0, recentMeso - olderMeso)
    const target     = Math.min(1, slope * 25)
    const alpha      = 1 - Math.exp(-dtSec / TENSION_TAU)
    this._tension   += (target - this._tension) * alpha
  }

  private _updateRelease(dtSec: number): void {
    if (this.drop && this._release < 0.5) this._release = 1.0
    const alpha    = 1 - Math.exp(-dtSec / RELEASE_TAU)
    this._release += (0 - this._release) * alpha
  }

  private _updateArc(): void {
    if (this.macro.length < 600) return
    const macroAvg = this._meanLast(this.macro, this.macro.length)
    const microAvg = this._meanLast(this.micro, this.micro.length)
    this._arc      = Math.min(1, microAvg / (macroAvg * 2 + 0.001))
  }
}
