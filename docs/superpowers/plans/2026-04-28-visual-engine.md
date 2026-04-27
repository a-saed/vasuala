# Visual Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform Vasuala into a professional music-narrative visual engine with multi-scale audio phase detection, narrative scene orchestration, 3D particle and entity scenes, domain-warped shaders with feedback loops, and upgraded post-processing.

**Architecture:** A 5-layer stack: Audio Intelligence (phase/tension/release) → Narrative Director (scene orchestration) → Visual Scenes (3D new + upgraded shaders) → Post-Processing pipeline. Each layer communicates through well-typed interfaces; scenes are isolated from the orchestration logic.

**Tech Stack:** React 18, Three.js 0.170, react-three-fiber 8, @react-three/postprocessing 2 (already installed), TypeScript 5.8, Vite + vite-plugin-glsl, Vitest (to be added for audio engine unit tests)

---

## File Map

### New Files
| Path | Responsibility |
|------|---------------|
| `src/types/narrative.ts` | `AudioPhase`, `NarrativeState` types |
| `src/engine/audio/NarrativeAudioEngine.ts` | Multi-scale phase/tension/release detection |
| `src/engine/audio/__tests__/NarrativeAudioEngine.test.ts` | Unit tests for phase logic |
| `src/engine/narrative/NarrativeDirector.ts` | Scene + palette orchestration |
| `src/engine/narrative/__tests__/NarrativeDirector.test.ts` | Unit tests for director |
| `src/hooks/usePingPong.ts` | Ping-pong WebGLRenderTarget pair for feedback |
| `src/shaders/utils.glsl` | Shared GLSL: simplex-like noise, domain warp |
| `src/shaders/particles3d.vert.glsl` | ParticleUniverse vertex shader |
| `src/shaders/particles3d.frag.glsl` | ParticleUniverse fragment shader |
| `src/shaders/entity.vert.glsl` | MorphingEntity vertex displacement shader |
| `src/shaders/entity.frag.glsl` | MorphingEntity fragment shader |
| `src/scenes/particles3d/ParticleUniverse.tsx` | 300k particle GPU scene |
| `src/scenes/entity/MorphingEntity.tsx` | Morphing sphere 3D scene |

### Modified Files
| Path | What changes |
|------|-------------|
| `src/types/audio.ts` | Add `'particle_universe' \| 'morphing_entity'` to `SceneName`; add `tension`, `release`, `spectralBrightness` to `SceneProps` |
| `src/hooks/useAudioEngine.ts` | Swap `AudioAnalyzer` → `NarrativeAudioEngine`; expose narrative outputs |
| `src/hooks/useAutoScene.ts` | Replace round-robin logic with `NarrativeDirector` |
| `src/App.tsx` | Pass `tension`, `release`, `spectralBrightness` into `sceneProps` |
| `src/scenes/SceneRenderer.tsx` | Register new scenes; upgrade `Effects` with Noise + tension/release uniforms |
| `src/shaders/plasma.frag.glsl` | Add `#include utils`, domain warp, feedback uniforms + blend |
| `src/shaders/kaleidoscope.frag.glsl` | Same upgrades |
| `src/shaders/wormhole.frag.glsl` | Domain warp on tunnel UVs |
| `src/shaders/tunnel.frag.glsl` | Domain warp on bands |
| `vite.config.ts` | Add vitest `test` config |
| `package.json` | Add `"test": "vitest run"` script |

---

## Task 1: Foundation — Vitest + Types

**Files:**
- Modify: `vite.config.ts`
- Modify: `package.json`
- Create: `src/types/narrative.ts`
- Modify: `src/types/audio.ts`

- [ ] **Step 1: Install vitest**

```bash
pnpm add -D vitest
```

Expected: vitest added to devDependencies in `pnpm-lock.yaml`.

- [ ] **Step 2: Add test config to vite.config.ts**

Replace the `defineConfig` import and add a `test` block:

```ts
import { defineConfig } from 'vitest/config'
import react from "@vitejs/plugin-react";
import path from "path";
import tailwindcss from "@tailwindcss/vite";
import glsl from "vite-plugin-glsl";

export default defineConfig({
  plugins: [react(), tailwindcss(), glsl()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/__tests__/**/*.test.ts'],
  },
});
```

- [ ] **Step 3: Add test script to package.json**

In the `"scripts"` object, add:
```json
"test": "vitest run"
```

- [ ] **Step 4: Create src/types/narrative.ts**

```ts
export type AudioPhase = 'sparse' | 'building' | 'peak' | 'drop' | 'falling'

export interface NarrativeState {
  phase: AudioPhase
  tension: number           // 0–1, builds toward a drop
  release: number           // 0–1, post-drop euphoria, decays ~8s
  spectralBrightness: number // 0–1, perceptual high-freq weight
  arc: number               // 0–1, macro energy level in the set
}
```

- [ ] **Step 5: Extend src/types/audio.ts**

Add `'particle_universe' | 'morphing_entity'` to `SceneName` and three new props to `SceneProps`:

```ts
export type SceneName =
  | 'tunnel'
  | 'particles'
  | 'glitch'
  | 'plasma'
  | 'wormhole'
  | 'kaleidoscope'
  | 'terrain'
  | 'particle_universe'
  | 'morphing_entity'

// In SceneProps, add after the `palette` line:
export interface SceneProps {
  bands: AudioBands
  bpm: number
  beatPhase: number
  beatImpulse: number
  energy: number
  drop: boolean
  intensity: number
  palette: [string, string, string]
  tension: number           // 0–1
  release: number           // 0–1
  spectralBrightness: number // 0–1
}
```

- [ ] **Step 6: Commit**

```bash
git add vite.config.ts package.json src/types/narrative.ts src/types/audio.ts
git commit -m "feat: add narrative types, vitest, extend SceneProps"
```

---

## Task 2: NarrativeAudioEngine

**Files:**
- Create: `src/engine/audio/NarrativeAudioEngine.ts`
- Create: `src/engine/audio/__tests__/NarrativeAudioEngine.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/engine/audio/__tests__/NarrativeAudioEngine.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
pnpm test
```

Expected: all tests fail with "Cannot find module '../NarrativeAudioEngine'"

- [ ] **Step 3: Implement NarrativeAudioEngine**

Create `src/engine/audio/NarrativeAudioEngine.ts`:

```ts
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
    this._updateDrop(bands.presence, nowMs)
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

  private _updateDrop(presence: number, nowMs: number): void {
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
    this._spectralBrightness = total > 0 ? weighted / (total + 0.001) : 0
  }

  private _updatePhase(nowMs: number): void {
    if (this.meso.length < 300) return

    // Drop overrides everything
    if (this.drop) {
      if (this._phase !== 'drop') { this._phase = 'drop'; this._phaseSinceMs = nowMs }
      return
    }

    if (nowMs - this._phaseSinceMs < PHASE_MIN_HOLD_MS) return

    const mesoAvg    = this._meanLast(this.meso, this.meso.length)
    const recentMeso = this._meanLast(this.meso, 300)   // last 5s
    const olderMeso  = this._meanRange(this.meso, 600, 300) // 5–10s ago
    const microAvg   = this._meanLast(this.micro, this.micro.length)
    const mesoSlope  = recentMeso - olderMeso

    let next: AudioPhase
    if (microAvg < mesoAvg * 0.4) {
      next = 'sparse'
    } else if (mesoSlope > 0.02) {
      next = 'building'
    } else if (microAvg > mesoAvg * 1.2 && Math.abs(mesoSlope) < 0.015) {
      next = 'peak'
    } else if (mesoSlope < -0.02 && (this._phase === 'peak' || this._phase === 'drop')) {
      next = 'falling'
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
```

- [ ] **Step 4: Run tests — confirm they pass**

```bash
pnpm test
```

Expected: all 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/engine/audio/NarrativeAudioEngine.ts src/engine/audio/__tests__/NarrativeAudioEngine.test.ts
git commit -m "feat: add NarrativeAudioEngine with phase/tension/release detection"
```

---

## Task 3: Integrate NarrativeAudioEngine into useAudioEngine

**Files:**
- Modify: `src/hooks/useAudioEngine.ts`

- [ ] **Step 1: Replace AudioAnalyzer with NarrativeAudioEngine**

Rewrite `src/hooks/useAudioEngine.ts` in full:

```ts
import { useRef, useState, useCallback, useEffect } from 'react'
import { AudioEngine }          from '@/engine/audio/AudioEngine'
import { BPMDetector }          from '@/engine/bpm/BPMDetector'
import { NarrativeAudioEngine } from '@/engine/audio/NarrativeAudioEngine'
import type { AudioBands }      from '@/types/audio'
import type { NarrativeState }  from '@/types/narrative'

const DEFAULT_BANDS: AudioBands = {
  bass: 0, mid: 0, high: 0, presence: 0,
  raw: new Float32Array(1024),
}

const DEFAULT_NARRATIVE: NarrativeState = {
  phase: 'sparse',
  tension: 0,
  release: 0,
  spectralBrightness: 0,
  arc: 0,
}

export function useAudioEngine() {
  const engineRef   = useRef<AudioEngine | null>(null)
  const detectorRef = useRef<BPMDetector | null>(null)
  const narrativeRef = useRef<NarrativeAudioEngine | null>(null)
  const rafIdRef    = useRef<number | null>(null)
  const prevTimeRef = useRef<number>(0)

  const [bands, setBands]               = useState<AudioBands>(DEFAULT_BANDS)
  const [bpm, setBpm]                   = useState<number>(128)
  const [beatPhase, setBeatPhase]       = useState<number>(0)
  const [energy, setEnergy]             = useState<number>(0)
  const [beatImpulse, setBeatImpulse]   = useState<number>(0)
  const [drop, setDrop]                 = useState<boolean>(false)
  const [narrative, setNarrative]       = useState<NarrativeState>(DEFAULT_NARRATIVE)
  const [isRunning, setIsRunning]       = useState<boolean>(false)
  const [error, setError]               = useState<string | null>(null)

  if (engineRef.current   === null) engineRef.current   = new AudioEngine()
  if (detectorRef.current === null) detectorRef.current = new BPMDetector()
  if (narrativeRef.current === null) narrativeRef.current = new NarrativeAudioEngine()

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current)
      rafIdRef.current = null
    }
  }, [])

  const startLoop = useCallback(() => {
    stopLoop()
    const engine    = engineRef.current!
    const detector  = detectorRef.current!
    const narrative = narrativeRef.current!
    prevTimeRef.current = performance.now()

    const tick = (now: number) => {
      if (!engine.isRunning) return
      const dtSec = Math.min((now - prevTimeRef.current) / 1000, 0.1)
      prevTimeRef.current = now

      const newBands = engine.getBands()
      const phase    = detector.getBeatPhase()
      detector.update(newBands.bass, now)
      narrative.update(newBands, phase, now, dtSec)

      setBands(newBands)
      setBpm(detector.getBPM())
      setBeatPhase(phase)
      setEnergy(narrative.energy)
      setBeatImpulse(narrative.beatImpulse)
      setDrop(narrative.drop)
      setNarrative({ ...narrative.state })

      rafIdRef.current = requestAnimationFrame(tick)
    }

    rafIdRef.current = requestAnimationFrame(tick)
  }, [stopLoop])

  const start = useCallback(async (source: 'microphone' | 'file', file?: File) => {
    setError(null)
    try {
      await engineRef.current!.start(source, file)
      setIsRunning(true)
      startLoop()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown audio error.')
      setIsRunning(false)
    }
  }, [startLoop])

  const stop = useCallback(() => {
    stopLoop()
    engineRef.current?.stop()
    narrativeRef.current?.reset()
    setIsRunning(false)
    setBands(DEFAULT_BANDS)
    setBpm(128)
    setBeatPhase(0)
    setEnergy(0)
    setBeatImpulse(0)
    setDrop(false)
    setNarrative(DEFAULT_NARRATIVE)
    setError(null)
  }, [stopLoop])

  useEffect(() => () => {
    stopLoop()
    engineRef.current?.stop()
  }, [stopLoop])

  return { bands, bpm, beatPhase, energy, beatImpulse, drop, narrative, isRunning, error, start, stop }
}
```

- [ ] **Step 2: Update App.tsx to pass narrative props into sceneProps**

In `src/App.tsx`, destructure `narrative` from `useAudioEngine()` and include in sceneProps:

```tsx
const {
  bands, bpm, beatPhase, beatImpulse, energy, drop,
  narrative, isRunning, error, start, stop,
} = useAudioEngine()

// ...

const sceneProps = {
  bands,
  bpm,
  beatPhase,
  beatImpulse,
  energy,
  drop,
  intensity: config.intensity,
  palette:   getPaletteColors(config.palette),
  tension:   narrative.tension,
  release:   narrative.release,
  spectralBrightness: narrative.spectralBrightness,
}
```

Also pass `narrative` to `useAutoScene`:

```tsx
useAutoScene(drop, energy, narrative, config, setConfig)
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
pnpm build
```

Expected: compile succeeds (useAutoScene signature mismatch will be fixed in Task 5).
If there are TS errors about `narrative` in `useAutoScene`, temporarily add `_narrative: NarrativeState` as a param with an underscore to suppress unused errors.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/useAudioEngine.ts src/App.tsx
git commit -m "feat: wire NarrativeAudioEngine into useAudioEngine, expose narrative state"
```

---

## Task 4: NarrativeDirector

**Files:**
- Create: `src/engine/narrative/NarrativeDirector.ts`
- Create: `src/engine/narrative/__tests__/NarrativeDirector.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/engine/narrative/__tests__/NarrativeDirector.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests — confirm they fail**

```bash
pnpm test
```

Expected: fail with "Cannot find module '../NarrativeDirector'"

- [ ] **Step 3: Implement NarrativeDirector**

Create `src/engine/narrative/NarrativeDirector.ts`:

```ts
import type { AudioPhase } from '@/types/narrative'
import type { SceneName, PaletteName } from '@/types/audio'

const PHASE_SCENE_AFFINITY: Record<AudioPhase, SceneName[]> = {
  sparse:   ['morphing_entity', 'terrain', 'tunnel'],
  building: ['morphing_entity', 'wormhole', 'kaleidoscope'],
  peak:     ['particle_universe', 'plasma', 'kaleidoscope'],
  drop:     ['particle_universe'],
  falling:  ['wormhole', 'plasma', 'glitch'],
}

const PHASE_PALETTE_AFFINITY: Record<AudioPhase, PaletteName[]> = {
  sparse:   ['void', 'mono', 'ocean'],
  building: ['ultraviolet', 'techno', 'void'],
  peak:     ['neon', 'acid', 'fire'],
  drop:     ['neon', 'fire', 'infrared'],
  falling:  ['sunset', 'infrared', 'ultraviolet'],
}

const MIN_SCENE_DURATION_MS = 25000

export class NarrativeDirector {
  private _scene:   SceneName   = 'plasma'
  private _palette: PaletteName = 'void'
  private sceneSinceMs          = 0
  private recentScenes:          SceneName[] = []
  private rng                   = 0.37  // deterministic seed

  get scene():   SceneName   { return this._scene }
  get palette(): PaletteName { return this._palette }

  update(phase: AudioPhase, drop: boolean, nowMs: number): void {
    if (drop && this._scene !== 'particle_universe') {
      this._switchScene('particle_universe', nowMs)
      this._switchPalette(PHASE_PALETTE_AFFINITY['drop'])
      return
    }

    if (!drop && nowMs - this.sceneSinceMs > MIN_SCENE_DURATION_MS) {
      const preferred  = PHASE_SCENE_AFFINITY[phase]
      const candidates = preferred.filter(s => !this.recentScenes.slice(-2).includes(s))
      const pool       = candidates.length > 0 ? candidates : preferred
      const next       = pool[0]

      if (next !== this._scene) {
        this._switchScene(next, nowMs)
        this._switchPalette(PHASE_PALETTE_AFFINITY[phase])
      }
    }
  }

  reset(): void {
    this._scene        = 'plasma'
    this._palette      = 'void'
    this.sceneSinceMs  = 0
    this.recentScenes  = []
  }

  private _switchScene(scene: SceneName, nowMs: number): void {
    this._scene       = scene
    this.sceneSinceMs = nowMs
    this.recentScenes.push(scene)
    if (this.recentScenes.length > 5) this.recentScenes.shift()
  }

  private _switchPalette(options: PaletteName[]): void {
    // Deterministic rotation through options to avoid random re-renders
    this.rng           = (this.rng * 1664525 + 1013904223) % 1
    const idx          = Math.floor(Math.abs(this.rng) * options.length) % options.length
    this._palette      = options[idx]
  }
}
```

- [ ] **Step 4: Run tests — confirm they pass**

```bash
pnpm test
```

Expected: all 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/engine/narrative/NarrativeDirector.ts src/engine/narrative/__tests__/NarrativeDirector.test.ts
git commit -m "feat: add NarrativeDirector — phase-driven scene and palette orchestration"
```

---

## Task 5: Wire NarrativeDirector into useAutoScene

**Files:**
- Modify: `src/hooks/useAutoScene.ts`
- Modify: `src/App.tsx`

- [ ] **Step 1: Rewrite useAutoScene.ts**

```ts
import { useRef, useEffect } from 'react'
import type { VisualConfig } from '@/types/audio'
import type { NarrativeState } from '@/types/narrative'
import { NarrativeDirector } from '@/engine/narrative/NarrativeDirector'
import { getPaletteColors } from '@/lib/palettes'

export function useAutoScene(
  drop: boolean,
  _energy: number,
  narrative: NarrativeState,
  config: VisualConfig,
  onConfigChange: (c: VisualConfig) => void,
) {
  const directorRef  = useRef<NarrativeDirector | null>(null)
  const startMsRef   = useRef<number>(0)

  if (directorRef.current === null) {
    directorRef.current = new NarrativeDirector()
    startMsRef.current  = Date.now()
  }

  useEffect(() => {
    if (!config.autopilot) return

    const director = directorRef.current!
    const nowMs    = Date.now() - startMsRef.current

    director.update(narrative.phase, drop, nowMs)

    const nextScene   = director.scene
    const nextPalette = director.palette

    if (nextScene !== config.scene || nextPalette !== config.palette) {
      onConfigChange({ ...config, scene: nextScene, palette: nextPalette })
    }
  }, [drop, narrative.phase, config, onConfigChange])

  useEffect(() => {
    if (!config.autopilot) {
      directorRef.current?.reset()
      startMsRef.current = Date.now()
    }
  }, [config.autopilot])
}
```

- [ ] **Step 2: Update App.tsx call site**

The `useAutoScene` call in `App.tsx` needs the updated signature. Change:

```tsx
useAutoScene(drop, energy, narrative, config, setConfig)
```

(This matches what was set up in Task 3 Step 2.)

- [ ] **Step 3: Verify build**

```bash
pnpm build
```

Expected: no TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/useAutoScene.ts src/App.tsx
git commit -m "feat: replace round-robin autopilot with NarrativeDirector"
```

---

## Task 6: Post-Processing Upgrade

**Files:**
- Modify: `src/scenes/SceneRenderer.tsx`

- [ ] **Step 1: Upgrade the Effects component**

The `Effects` component in `SceneRenderer.tsx` currently uses Bloom, ChromaticAberration, and Vignette. Add Noise (film grain) and wire all effects to narrative outputs.

Replace the entire `Effects` function:

```tsx
import { Noise } from '@react-three/postprocessing'
// Add Noise to the existing import line:
import { EffectComposer, Bloom, ChromaticAberration, Vignette, Noise } from '@react-three/postprocessing'

function Effects({ sceneProps, config }: { sceneProps: SceneProps; config: VisualConfig }) {
  const { beatImpulse, tension, release } = sceneProps

  const bloomIntensity = config.bloom * 2.5
    + release  * 1.8
    + beatImpulse * 0.8

  const aberrationOffset = beatImpulse * 0.007 + release * 0.003

  return (
    <EffectComposer>
      <Bloom
        intensity={bloomIntensity}
        luminanceThreshold={0.45}
        luminanceSmoothing={0.85}
      />
      <ChromaticAberration
        blendFunction={BlendFunction.NORMAL}
        offset={new Vector2(aberrationOffset, 0)}
        radialModulation={false}
        modulationOffset={0}
      />
      <Noise premultiply opacity={0.035} />
      <Vignette eskil={false} offset={0.3} darkness={0.5 + tension * 0.25} />
    </EffectComposer>
  )
}
```

Note: `tension` and `release` now come from `sceneProps` — update the destructuring at the top of `Effects`. The `SceneProps` interface already has these (added in Task 1).

- [ ] **Step 2: Verify no TypeScript errors and app runs**

```bash
pnpm dev
```

Open in browser — confirm visuals render without console errors. Bloom, aberration, and grain should all be visible.

- [ ] **Step 3: Commit**

```bash
git add src/scenes/SceneRenderer.tsx
git commit -m "feat: upgrade post-processing — narrative-driven bloom, aberration, film grain, tension vignette"
```

---

## Task 7: Domain Warping — GLSL Utility + Shader Upgrades

**Files:**
- Create: `src/shaders/utils.glsl`
- Modify: `src/shaders/plasma.frag.glsl`
- Modify: `src/shaders/kaleidoscope.frag.glsl`
- Modify: `src/shaders/wormhole.frag.glsl`
- Modify: `src/shaders/tunnel.frag.glsl`

- [ ] **Step 1: Create shared GLSL utilities**

Create `src/shaders/utils.glsl`:

```glsl
// Shared noise + domain warping utilities

float _hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float _smoothHash(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(
    mix(_hash(i), _hash(i+vec2(1,0)), f.x),
    mix(_hash(i+vec2(0,1)), _hash(i+vec2(1,1)), f.x),
    f.y
  );
}

float _fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += _smoothHash(p) * a;
    p  = p * 2.13 + vec2(5.2, 1.3);
    a *= 0.5;
  }
  return v;
}

// Two-level domain warp: p → warped p
vec2 domainWarp(vec2 p, float strength) {
  vec2 q = vec2(
    _fbm(p + vec2(0.0, 0.0)),
    _fbm(p + vec2(5.2, 1.3))
  );
  vec2 r = vec2(
    _fbm(p + q * strength + vec2(1.7, 9.2)),
    _fbm(p + q * strength + vec2(8.3, 2.8))
  );
  return p + r * strength * 0.5;
}
```

- [ ] **Step 2: Upgrade plasma.frag.glsl**

Replace the entire file:

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  // Domain warp increases with tension (buildup = more complex patterns)
  float warpStrength = 0.6 + u_tension * 1.2 + u_release * 0.8;
  vec2 wp = domainWarp(p * 1.5 + u_time * 0.05, warpStrength);

  float speed = u_time * (0.35 + u_mid * 1.8);
  float scale = 1.0 + u_bass * u_intensity * 2.5 + u_beatImpulse * 1.5;

  float v1 = sin(wp.x * 4.0 * scale + speed);
  float v2 = sin(wp.y * 4.0 * scale + speed * 1.27);
  float v3 = sin((wp.x + wp.y) * 3.5 * scale + speed * 0.74);
  float v4 = sin(length(wp) * 6.0 * scale - speed * 1.9);
  float v5 = sin(wp.x * 2.1 + sin(wp.y * 3.3 + speed) * 1.4);

  float plasma = (v1 + v2 + v3 + v4 + v5) * 0.1 + 0.5;

  float shimmer = sin(wp.x * 22.0 + speed * 3.1) * sin(wp.y * 22.0 + speed * 2.3);
  plasma += shimmer * u_high * u_intensity * 0.12;
  plasma  = clamp(plasma, 0.0, 1.0);

  vec3 col;
  if (plasma < 0.5) {
    col = mix(u_color0, u_color1, plasma * 2.0);
  } else {
    col = mix(u_color1, u_color2, (plasma - 0.5) * 2.0);
  }

  col += u_beatImpulse * u_color2 * 0.3;
  col += u_release * u_color2 * 0.2;
  col *= 0.75 + u_bass * u_intensity * 0.9;
  col  = clamp(col, 0.0, 2.5);
  gl_FragColor = vec4(col, 1.0);
}
```

- [ ] **Step 3: Upgrade kaleidoscope.frag.glsl**

Replace the file:

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;

#define PI 3.14159265358979

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float dist  = length(p);
  float angle = atan(p.y, p.x);

  float segs     = 6.0 + floor(u_bass * u_intensity * 6.0 + u_beatImpulse * 2.0);
  float segAngle = PI / segs;

  float a = mod(angle, segAngle * 2.0);
  if (a > segAngle) a = segAngle * 2.0 - a;

  vec2 kp = vec2(cos(a), sin(a)) * dist;

  // Domain warp on the mirrored coordinate
  float warpStrength = 0.5 + u_tension * 1.0;
  vec2 wkp = domainWarp(kp * (3.0 + u_bass * u_intensity * 4.0) + u_time * 0.04, warpStrength);

  float speed    = u_time * (0.25 + u_mid * 0.6);
  float noiseVal = _fbm(wkp + speed);
  noiseVal      += _fbm(wkp * 9.0 + speed * 1.8) * 0.4;
  noiseVal      /= 1.4;

  float rings = sin(dist * (8.0 + u_bass * u_intensity * 12.0) - u_time * (1.5 + u_bass * 2.5));
  rings = rings * 0.5 + 0.5;

  float pattern = mix(noiseVal, rings, 0.45);
  pattern += u_high * u_intensity * _smoothHash(wkp * 28.0 + speed * 5.0) * 0.18;
  pattern  = clamp(pattern, 0.0, 1.0);

  vec3 col;
  if (pattern < 0.5) {
    col = mix(u_color0, u_color1, pattern * 2.0);
  } else {
    col = mix(u_color1, u_color2, (pattern - 0.5) * 2.0);
  }

  float centre = pow(max(0.0, 1.0 - dist * 1.8), 2.0);
  col += centre * u_color2 * (0.6 + u_bass * 0.6 + u_beatImpulse * 0.8 + u_release * 0.5);
  col *= 1.0 - dist * 0.45;
  col *= 0.7 + u_bass * u_intensity * 0.7;
  col += u_beatImpulse * u_color1 * 0.15;
  col  = clamp(col, 0.0, 2.5);
  gl_FragColor = vec4(col, 1.0);
}
```

- [ ] **Step 4: Add u_tension/u_release uniforms to PlasmaScene, KaleidoscopeScene, WormholeScene, TunnelScene, TerrainScene components**

Each scene component needs to add `tension` and `release` to its props destructure and uniforms. The pattern is identical for each — shown here for PlasmaScene, repeat for all:

In `PlasmaScene.tsx`, change destructure:
```tsx
export function PlasmaScene({ bands, beatImpulse, intensity, palette, tension, release }: SceneProps) {
```

Add to `useMemo` uniforms:
```tsx
u_tension:     { value: 0 },
u_release:     { value: 0 },
```

Add to `useFrame` update:
```tsx
u.u_tension.value  = tension
u.u_release.value  = release
```

Do the same for `KaleidoscopeScene.tsx`, `WormholeScene.tsx`, `TunnelScene.tsx`, `TerrainScene.tsx`.

- [ ] **Step 5: Upgrade wormhole.frag.glsl** — add domain warp to tunnel UV, tension/release uniforms

Add to uniforms at top:
```glsl
uniform float u_tension;
uniform float u_release;
```

After computing `tu` and `tv`, add:
```glsl
// Domain warp the tunnel surface
float warpStrength = 0.3 + u_tension * 0.6;
vec2 tunnelUv = domainWarp(vec2(tu, tv) * 3.0 + u_time * 0.02, warpStrength) / 3.0;
float tu_w = fract(tunnelUv.x);
float tv_w = fract(tunnelUv.y);
```

Then use `tu_w`/`tv_w` instead of `tu`/`tv` for the `spoke` and `ring` pattern calculations.

Also add `u_release` to the glow line:
```glsl
float glow = pow(max(0.0, 1.0 - dist * 2.2), 2.5) * (0.6 + u_bass * u_intensity + u_beatImpulse * 0.8 + u_release * 0.6);
```

- [ ] **Step 6: Upgrade tunnel.frag.glsl** — add u_tension/u_release, domain warp on bands

Add uniforms:
```glsl
uniform float u_tension;
uniform float u_release;
```

After computing `bands`, add domain warp:
```glsl
float warpAmt = u_tension * 0.4 + u_release * 0.3;
vec2 warpedP = domainWarp(p * 2.0 + u_time * 0.03, warpAmt);
float warpedBands = fract(fract(warpedP.x * 5.0 + tunnel * 2.0) + bands * 0.5);
```

Mix `bands` with `warpedBands`:
```glsl
float finalBands = mix(bands, warpedBands, 0.5 + u_tension * 0.4);
```

Use `finalBands` for the color calculation.

Add `u_release` to brightness:
```glsl
col *= 1.0 + u_bass * u_intensity * 0.6 + u_release * 0.4;
```

- [ ] **Step 7: Run dev server and verify**

```bash
pnpm dev
```

Open in browser. Switch between plasma, kaleidoscope, wormhole, tunnel. Visuals should look noticeably more complex and fractal. No console errors.

- [ ] **Step 8: Commit**

```bash
git add src/shaders/utils.glsl src/shaders/plasma.frag.glsl src/shaders/kaleidoscope.frag.glsl src/shaders/wormhole.frag.glsl src/shaders/tunnel.frag.glsl src/scenes/plasma/PlasmaScene.tsx src/scenes/kaleidoscope/KaleidoscopeScene.tsx src/scenes/wormhole/WormholeScene.tsx src/scenes/tunnel/TunnelScene.tsx src/scenes/terrain/TerrainScene.tsx
git commit -m "feat: domain warping on plasma/kaleidoscope/wormhole/tunnel, tension/release in all shader scenes"
```

---

## Task 8: Feedback Loop

**Files:**
- Create: `src/hooks/usePingPong.ts`
- Modify: `src/scenes/plasma/PlasmaScene.tsx`
- Modify: `src/shaders/plasma.frag.glsl`

- [ ] **Step 1: Create usePingPong hook**

Create `src/hooks/usePingPong.ts`:

```ts
import { useMemo, useRef } from 'react'
import { useThree }        from '@react-three/fiber'
import * as THREE          from 'three'

export function usePingPong() {
  const { size } = useThree()

  const targets = useMemo(() => {
    const opts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
    }
    return [
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
    ]
  }, [size.width, size.height])  // eslint-disable-line react-hooks/exhaustive-deps

  const idxRef = useRef(0)

  return {
    get read()  { return targets[idxRef.current] },
    get write() { return targets[1 - idxRef.current] },
    swap()      { idxRef.current = 1 - idxRef.current },
  }
}
```

- [ ] **Step 2: Add prevFrame uniform + feedback blend to plasma.frag.glsl**

At the top of `plasma.frag.glsl`, add:
```glsl
uniform sampler2D u_prevFrame;
uniform float     u_feedback;
```

At the end of `main()`, replace `gl_FragColor = vec4(col, 1.0);` with:

```glsl
  // Feedback: blend in previous frame with subtle UV drift
  vec2 feedUv = (vUv - 0.5) * (1.0 - 0.004 - u_bass * 0.002) + 0.5;
  feedUv     += vec2(sin(vUv.y * 8.0 + u_time * 0.3) * 0.0008, 0.0);
  feedUv      = clamp(feedUv, 0.0, 1.0);
  vec3 prev   = texture2D(u_prevFrame, feedUv).rgb;

  // Beat/drop resets feedback to keep things fresh
  float fbAmt = u_feedback * (1.0 - u_beatImpulse * 0.6) * (1.0 - u_release * 0.4);
  col = mix(col, prev, clamp(fbAmt, 0.0, 0.92));

  gl_FragColor = vec4(col, 1.0);
```

- [ ] **Step 3: Rewrite PlasmaScene.tsx with ping-pong feedback**

Replace `src/scenes/plasma/PlasmaScene.tsx` in full:

```tsx
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree }                   from '@react-three/fiber'
import * as THREE                               from 'three'
import type { SceneProps }                      from '@/types/audio'
import { usePingPong }                          from '@/hooks/usePingPong'
import tunnelVert                               from '@/shaders/tunnel.vert.glsl'
import plasmaFrag                               from '@/shaders/plasma.frag.glsl'

export function PlasmaScene({ bands, beatImpulse, intensity, palette, tension, release }: SceneProps) {
  const pp = usePingPong()

  // Offscreen scene + camera (never changes)
  const [offscreenScene]  = useState(() => new THREE.Scene())
  const [offscreenCamera] = useState(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))

  // Plasma shader material (lives in offscreen scene)
  const plasmaMatRef = useRef<THREE.ShaderMaterial | null>(null)

  // Display quad material (shows write FBO)
  const displayMatRef = useRef<THREE.MeshBasicMaterial | null>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_mid:         { value: 0 },
    u_high:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_color0:      { value: new THREE.Color(palette[0]) },
    u_color1:      { value: new THREE.Color(palette[1]) },
    u_color2:      { value: new THREE.Color(palette[2]) },
    u_prevFrame:   { value: null as THREE.Texture | null },
    u_feedback:    { value: 0.88 },
  }), [])  // eslint-disable-line react-hooks/exhaustive-deps

  // Populate offscreen scene once
  useEffect(() => {
    const mat = new THREE.ShaderMaterial({
      vertexShader:   tunnelVert,
      fragmentShader: plasmaFrag,
      uniforms,
      depthWrite: false,
      depthTest:  false,
    })
    const geo  = new THREE.PlaneGeometry(2, 2)
    const mesh = new THREE.Mesh(geo, mat)
    offscreenScene.add(mesh)
    plasmaMatRef.current = mat
    return () => {
      offscreenScene.remove(mesh)
      mat.dispose()
      geo.dispose()
    }
  }, [offscreenScene, uniforms])

  useFrame(({ gl, clock }) => {
    const pMat = plasmaMatRef.current
    const dMat = displayMatRef.current
    if (!pMat || !dMat) return

    const u = pMat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_bass.value        = bands.bass
    u.u_mid.value         = bands.mid
    u.u_high.value        = bands.high
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_tension.value     = tension
    u.u_release.value     = release
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])
    u.u_prevFrame.value   = pp.read.texture

    // Render plasma → write FBO
    gl.setRenderTarget(pp.write)
    gl.clear()
    gl.render(offscreenScene, offscreenCamera)
    gl.setRenderTarget(null)

    // Show result
    dMat.map          = pp.write.texture
    dMat.needsUpdate  = true

    pp.swap()
  }, 1)

  return (
    <mesh scale={[2, 2, 1]}>
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial ref={displayMatRef} depthWrite={false} depthTest={false} />
    </mesh>
  )
}
```

- [ ] **Step 4: Test visually**

```bash
pnpm dev
```

Select the plasma scene. Visuals should show trailing/echo behaviour — patterns persist and blur rather than snapping. Beat impulse should clear the echo momentarily. No console errors.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/usePingPong.ts src/scenes/plasma/PlasmaScene.tsx src/shaders/plasma.frag.glsl
git commit -m "feat: feedback loop on plasma scene — temporal echo via ping-pong FBO"
```

---

## Task 9: Kaleidoscope Feedback

**Files:**
- Modify: `src/scenes/kaleidoscope/KaleidoscopeScene.tsx`
- Modify: `src/shaders/kaleidoscope.frag.glsl`

- [ ] **Step 1: Add feedback uniforms to kaleidoscope.frag.glsl**

At the top add:
```glsl
uniform sampler2D u_prevFrame;
uniform float     u_feedback;
```

At the end of `main()`, replace `gl_FragColor = vec4(col, 1.0);` with:

```glsl
  // Slight rotation in UV space for kaleidoscopic echo smear
  vec2 center  = vUv - 0.5;
  float angle  = u_time * 0.002;
  vec2 rotUv   = vec2(
    center.x * cos(angle) - center.y * sin(angle),
    center.x * sin(angle) + center.y * cos(angle)
  ) + 0.5;
  rotUv = clamp(rotUv, 0.0, 1.0);
  vec3 prev = texture2D(u_prevFrame, rotUv).rgb;

  float fbAmt = u_feedback * (1.0 - u_beatImpulse * 0.5) * (1.0 - u_release * 0.3);
  col = mix(col, prev, clamp(fbAmt, 0.0, 0.90));

  gl_FragColor = vec4(col, 1.0);
```

- [ ] **Step 2: Rewrite KaleidoscopeScene.tsx with ping-pong**

The structure is identical to PlasmaScene. Replace `src/scenes/kaleidoscope/KaleidoscopeScene.tsx`:

```tsx
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame }                              from '@react-three/fiber'
import * as THREE                               from 'three'
import type { SceneProps }                      from '@/types/audio'
import { usePingPong }                          from '@/hooks/usePingPong'
import tunnelVert                               from '@/shaders/tunnel.vert.glsl'
import kaleidoscopeFrag                         from '@/shaders/kaleidoscope.frag.glsl'

export function KaleidoscopeScene({ bands, beatImpulse, intensity, palette, tension, release }: SceneProps) {
  const pp = usePingPong()

  const [offscreenScene]  = useState(() => new THREE.Scene())
  const [offscreenCamera] = useState(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))

  const kMatRef      = useRef<THREE.ShaderMaterial | null>(null)
  const displayMatRef = useRef<THREE.MeshBasicMaterial | null>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_mid:         { value: 0 },
    u_high:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_color0:      { value: new THREE.Color(palette[0]) },
    u_color1:      { value: new THREE.Color(palette[1]) },
    u_color2:      { value: new THREE.Color(palette[2]) },
    u_prevFrame:   { value: null as THREE.Texture | null },
    u_feedback:    { value: 0.86 },
  }), [])  // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const mat = new THREE.ShaderMaterial({
      vertexShader:   tunnelVert,
      fragmentShader: kaleidoscopeFrag,
      uniforms,
      depthWrite: false,
      depthTest:  false,
    })
    const geo  = new THREE.PlaneGeometry(2, 2)
    const mesh = new THREE.Mesh(geo, mat)
    offscreenScene.add(mesh)
    kMatRef.current = mat
    return () => {
      offscreenScene.remove(mesh)
      mat.dispose()
      geo.dispose()
    }
  }, [offscreenScene, uniforms])

  useFrame(({ gl, clock }) => {
    const kMat = kMatRef.current
    const dMat = displayMatRef.current
    if (!kMat || !dMat) return

    const u = kMat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_bass.value        = bands.bass
    u.u_mid.value         = bands.mid
    u.u_high.value        = bands.high
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_tension.value     = tension
    u.u_release.value     = release
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])
    u.u_prevFrame.value   = pp.read.texture

    gl.setRenderTarget(pp.write)
    gl.clear()
    gl.render(offscreenScene, offscreenCamera)
    gl.setRenderTarget(null)

    dMat.map         = pp.write.texture
    dMat.needsUpdate = true
    pp.swap()
  }, 1)

  return (
    <mesh scale={[2, 2, 1]}>
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial ref={displayMatRef} depthWrite={false} depthTest={false} />
    </mesh>
  )
}
```

- [ ] **Step 3: Test visually**

```bash
pnpm dev
```

Select kaleidoscope. The mirrored patterns should smear and rotate between frames — a living mandala effect. Beat clears the echo.

- [ ] **Step 4: Commit**

```bash
git add src/scenes/kaleidoscope/KaleidoscopeScene.tsx src/shaders/kaleidoscope.frag.glsl
git commit -m "feat: feedback loop on kaleidoscope — rotating echo smear"
```

---

## Task 10: ParticleUniverse Scene

**Files:**
- Create: `src/shaders/particles3d.vert.glsl`
- Create: `src/shaders/particles3d.frag.glsl`
- Create: `src/scenes/particles3d/ParticleUniverse.tsx`

- [ ] **Step 1: Create vertex shader**

Create `src/shaders/particles3d.vert.glsl`:

```glsl
attribute vec3  aPosition;
attribute float aId;
attribute float aPhase;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;

varying float vBrightness;
varying float vSpeed;

// Hash functions
float hash1(float n) { return fract(sin(n) * 43758.5453123); }
vec3  hash3(float n) {
  return fract(sin(vec3(n, n + 1.7, n + 3.1)) * vec3(43758.5, 23421.6, 28979.3));
}

// Gradient noise returning a smooth value
float gnoise(vec3 p) {
  vec3 i  = floor(p);
  vec3 f  = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n = dot(i, vec3(1.0, 57.0, 113.0));
  return mix(
    mix(mix(hash1(n),       hash1(n + 1.0),   f.x),
        mix(hash1(n + 57.0), hash1(n + 58.0),  f.x), f.y),
    mix(mix(hash1(n + 113.0), hash1(n + 114.0), f.x),
        mix(hash1(n + 170.0), hash1(n + 171.0), f.x), f.y),
    f.z
  ) * 2.0 - 1.0;
}

// Curl of noise field — particle follows tangent of the field
vec3 curl(vec3 p) {
  float e = 0.12;
  float nx0 = gnoise(p + vec3(e,  0, 0)), nx1 = gnoise(p - vec3(e, 0, 0));
  float ny0 = gnoise(p + vec3(0,  e, 0)), ny1 = gnoise(p - vec3(0, e, 0));
  float nz0 = gnoise(p + vec3(0,  0, e)), nz1 = gnoise(p - vec3(0, 0, e));
  return vec3(
    (gnoise(p + vec3(0, e, 0)) - gnoise(p - vec3(0, e, 0))) -
    (gnoise(p + vec3(0, 0, e)) - gnoise(p - vec3(0, 0, e))),
    (gnoise(p + vec3(0, 0, e)) - gnoise(p - vec3(0, 0, e))) -
    (gnoise(p + vec3(e, 0, 0)) - gnoise(p - vec3(e, 0, 0))),
    (gnoise(p + vec3(e, 0, 0)) - gnoise(p - vec3(e, 0, 0))) -
    (gnoise(p + vec3(0, e, 0)) - gnoise(p - vec3(0, e, 0)))
  ) / (2.0 * e);
}

void main() {
  vec3 pos = aPosition;
  float t  = u_time * (0.12 + u_mid * 0.08) + aPhase * 6.28;

  // Curl noise drift — particles follow coherent flow
  vec3 curlForce = curl(pos * 0.35 + vec3(t * 0.08)) * 0.9;
  pos += curlForce * (0.4 + u_mid * 0.3);

  // Bass: radial repulsion pulse
  float d = length(pos);
  float bassForce = (u_bass * u_intensity * 1.8 + u_beatImpulse * 1.2) * (1.0 / max(d, 0.5));
  pos += normalize(pos + 0.001) * bassForce * 0.6;

  // Release (post-drop): explosive outward expansion then gravity
  float explode = u_release * 2.5 * (0.4 + aId * 0.6);
  pos += normalize(pos + 0.001) * explode;

  // Tension: slight compression (particles cluster, anticipation)
  pos *= 1.0 - u_tension * 0.2;

  vSpeed      = length(curlForce) * 2.0 + u_bass * 0.4 + u_release * 0.6;
  vBrightness = clamp(0.25 + u_bass * u_intensity * 0.5 + u_beatImpulse * 0.5 + u_release * 0.4, 0.0, 1.5);
  vBrightness *= clamp(1.3 - length(aPosition) * 0.2, 0.1, 1.0);

  vec4 mvPos   = modelViewMatrix * vec4(pos, 1.0);
  gl_Position  = projectionMatrix * mvPos;
  gl_PointSize = max(1.0, (1.8 + u_bass * u_intensity + u_release * 1.5) * 380.0 / (-mvPos.z));
}
```

- [ ] **Step 2: Create fragment shader**

Create `src/shaders/particles3d.frag.glsl`:

```glsl
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;
uniform float u_beatImpulse;
uniform float u_release;

varying float vBrightness;
varying float vSpeed;

void main() {
  vec2  c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;

  float alpha = smoothstep(0.5, 0.15, d) * vBrightness;

  float t = clamp(vSpeed, 0.0, 1.0);
  vec3  col;
  if (t < 0.5) {
    col = mix(u_color0, u_color1, t * 2.0);
  } else {
    col = mix(u_color1, u_color2, (t - 0.5) * 2.0);
  }

  col *= 1.0 + u_release * 0.6;
  col += u_beatImpulse * u_color2 * 0.4;

  gl_FragColor = vec4(col * alpha, alpha);
}
```

- [ ] **Step 3: Create ParticleUniverse component**

Create `src/scenes/particles3d/ParticleUniverse.tsx`:

```tsx
import { useMemo, useRef } from 'react'
import { useFrame }        from '@react-three/fiber'
import * as THREE          from 'three'
import type { Points }     from 'three'
import type { SceneProps } from '@/types/audio'
import vert                from '@/shaders/particles3d.vert.glsl'
import frag                from '@/shaders/particles3d.frag.glsl'

const COUNT = 300_000

export function ParticleUniverse({
  bands, beatImpulse, intensity, palette, tension, release,
}: SceneProps) {
  const meshRef = useRef<Points>(null!)
  const matRef  = useRef<THREE.ShaderMaterial>(null!)

  const { geometry, uniforms } = useMemo(() => {
    const position = new Float32Array(COUNT * 3)
    const aId      = new Float32Array(COUNT)
    const aPhase   = new Float32Array(COUNT)

    for (let i = 0; i < COUNT; i++) {
      // Distribute in a sphere
      const theta = Math.random() * Math.PI * 2
      const phi   = Math.acos(2 * Math.random() - 1)
      const r     = 0.3 + Math.random() * 2.8

      position[i * 3]     = r * Math.sin(phi) * Math.cos(theta)
      position[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      position[i * 3 + 2] = r * Math.cos(phi)

      aId[i]    = Math.random()
      aPhase[i] = Math.random()
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position',  new THREE.BufferAttribute(position, 3))
    geo.setAttribute('aPosition', new THREE.BufferAttribute(position.slice(), 3))
    geo.setAttribute('aId',       new THREE.BufferAttribute(aId,   1))
    geo.setAttribute('aPhase',    new THREE.BufferAttribute(aPhase, 1))

    const uni = {
      u_time:        { value: 0 },
      u_bass:        { value: 0 },
      u_mid:         { value: 0 },
      u_high:        { value: 0 },
      u_intensity:   { value: 1 },
      u_beatImpulse: { value: 0 },
      u_tension:     { value: 0 },
      u_release:     { value: 0 },
      u_color0: { value: new THREE.Color(palette[0]) },
      u_color1: { value: new THREE.Color(palette[1]) },
      u_color2: { value: new THREE.Color(palette[2]) },
    }

    return { geometry: geo, uniforms: uni }
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    const mat  = matRef.current
    const mesh = meshRef.current
    if (!mat || !mesh) return

    const u = mat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_bass.value        = bands.bass
    u.u_mid.value         = bands.mid
    u.u_high.value        = bands.high
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_tension.value     = tension
    u.u_release.value     = release
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])

    // Slow rotation — mid steers, high adds wobble
    mesh.rotation.y += 0.0005 + bands.mid * 0.004
    mesh.rotation.x += 0.0002 + bands.high * 0.002
  })

  return (
    <points ref={meshRef}>
      <primitive object={geometry} attach="geometry" />
      <shaderMaterial
        ref={matRef}
        vertexShader={vert}
        fragmentShader={frag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
```

- [ ] **Step 4: Test visually**

```bash
pnpm dev
```

The scene won't be reachable from the HUD yet (registered in Task 13), but you can temporarily add `'particle_universe'` as the default scene in `App.tsx` (`DEFAULT_CONFIG.scene = 'particle_universe'`) to preview it.

Confirm: 300k particles visible as a glowing cloud. No console errors. Performance should be 60fps on a mid-range desktop GPU.

- [ ] **Step 5: Revert any temporary default scene change**

If you changed `DEFAULT_CONFIG.scene`, revert it to `'plasma'`.

- [ ] **Step 6: Commit**

```bash
git add src/shaders/particles3d.vert.glsl src/shaders/particles3d.frag.glsl src/scenes/particles3d/ParticleUniverse.tsx
git commit -m "feat: ParticleUniverse — 300k GPU particle scene with curl force field"
```

---

## Task 11: MorphingEntity Scene

**Files:**
- Create: `src/shaders/entity.vert.glsl`
- Create: `src/shaders/entity.frag.glsl`
- Create: `src/scenes/entity/MorphingEntity.tsx`

- [ ] **Step 1: Create vertex shader**

Create `src/shaders/entity.vert.glsl`:

```glsl
uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;

varying vec3  vNormal;
varying float vDisplacement;

float ehash(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float esmooth(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = ehash(i),              n100 = ehash(i + vec3(1,0,0));
  float n010 = ehash(i + vec3(0,1,0)), n110 = ehash(i + vec3(1,1,0));
  float n001 = ehash(i + vec3(0,0,1)), n101 = ehash(i + vec3(1,0,1));
  float n011 = ehash(i + vec3(0,1,1)), n111 = ehash(i + vec3(1,1,1));
  return mix(mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y),
             mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y), f.z);
}

float efbm(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += esmooth(p) * a;
    p  = p * 2.1 + vec3(1.7, 9.2, 3.4);
    a *= 0.5;
  }
  return v;
}

float warpedDisp(vec3 n, float t) {
  // Two-level domain warp in 3D
  vec3 q = vec3(efbm(n + vec3(0,0,0)), efbm(n + vec3(5.2,1.3,2.8)), efbm(n + vec3(1.7,9.2,3.1)));
  return efbm(n + q * 1.2 + vec3(t * 0.15));
}

void main() {
  vec3 n = normalize(normal);
  float t = u_time * (0.18 + u_mid * 0.12);

  float disp = warpedDisp(n * (2.8 + u_bass * u_intensity * 3.5), t);

  float amp = 0.04
    + u_tension     * 0.55
    + u_bass        * u_intensity * 0.35
    + u_beatImpulse * 0.18
    + u_release     * 0.75;

  vec3 displaced = position + n * disp * amp;

  vDisplacement = disp * amp;
  vNormal       = normalMatrix * n;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
```

- [ ] **Step 2: Create fragment shader**

Create `src/shaders/entity.frag.glsl`:

```glsl
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;
uniform float u_bass;
uniform float u_intensity;
uniform float u_tension;
uniform float u_release;
uniform float u_beatImpulse;

varying vec3  vNormal;
varying float vDisplacement;

void main() {
  vec3 n = normalize(vNormal);

  float t = clamp(vDisplacement * 2.5, 0.0, 1.0);
  vec3 col;
  if (t < 0.5) {
    col = mix(u_color0, u_color1, t * 2.0);
  } else {
    col = mix(u_color1, u_color2, (t - 0.5) * 2.0);
  }

  // Rim light — glows at silhouette edges, pulses with tension
  float rim = 1.0 - abs(dot(n, vec3(0.0, 0.0, 1.0)));
  rim = pow(rim, 2.0);
  col += rim * u_color2 * (0.4 + u_tension * 0.5 + u_release * 0.4);

  // Beat flash
  col += u_beatImpulse * u_color2 * 0.3;

  // Post-drop brightness
  col *= 1.0 + u_release * 0.7;

  col = clamp(col, 0.0, 3.0);
  gl_FragColor = vec4(col, 1.0);
}
```

- [ ] **Step 3: Create MorphingEntity component**

Create `src/scenes/entity/MorphingEntity.tsx`:

```tsx
import { useMemo, useRef } from 'react'
import { useFrame }        from '@react-three/fiber'
import * as THREE          from 'three'
import type { Mesh }       from 'three'
import type { SceneProps } from '@/types/audio'
import vert                from '@/shaders/entity.vert.glsl'
import frag                from '@/shaders/entity.frag.glsl'

export function MorphingEntity({
  bands, beatImpulse, intensity, palette, tension, release,
}: SceneProps) {
  const meshRef  = useRef<Mesh>(null!)
  const matRef   = useRef<THREE.ShaderMaterial>(null!)
  const groupRef = useRef<THREE.Group>(null!)

  // Camera distance target — close during sparse, far during peak
  const distRef = useRef(4.0)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_mid:         { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_color0: { value: new THREE.Color(palette[0]) },
    u_color1: { value: new THREE.Color(palette[1]) },
    u_color2: { value: new THREE.Color(palette[2]) },
  }), [])  // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock, camera }) => {
    const mat = matRef.current
    if (!mat) return

    const t = clock.getElapsedTime()
    const u = mat.uniforms
    u.u_time.value        = t
    u.u_bass.value        = bands.bass
    u.u_mid.value         = bands.mid
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_tension.value     = tension
    u.u_release.value     = release
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])

    // Slow orbit
    const orbitSpeed = 0.08 + bands.mid * 0.12
    const orbitR     = distRef.current
    camera.position.x = Math.sin(t * orbitSpeed) * orbitR
    camera.position.z = Math.cos(t * orbitSpeed) * orbitR
    camera.position.y = Math.sin(t * orbitSpeed * 0.4) * orbitR * 0.3
    camera.lookAt(0, 0, 0)

    // Target camera distance — close=sparse, far=peak
    const targetDist = 2.5 + tension * 2.0 + release * 1.5
    distRef.current  = distRef.current + (targetDist - distRef.current) * 0.02
  })

  return (
    <group ref={groupRef}>
      <mesh ref={meshRef}>
        <sphereGeometry args={[1, 128, 128]} />
        <shaderMaterial
          ref={matRef}
          vertexShader={vert}
          fragmentShader={frag}
          uniforms={uniforms}
          side={THREE.FrontSide}
        />
      </mesh>
      {/* Subtle ambient light */}
      <ambientLight intensity={0.1} />
    </group>
  )
}
```

- [ ] **Step 4: Test MorphingEntity**

Temporarily set `DEFAULT_CONFIG.scene = 'morphing_entity'` in `App.tsx` to preview. Confirm a sphere that breathes and deforms is visible. Camera should slowly orbit it.

Revert the temporary change afterward.

- [ ] **Step 5: Commit**

```bash
git add src/shaders/entity.vert.glsl src/shaders/entity.frag.glsl src/scenes/entity/MorphingEntity.tsx
git commit -m "feat: MorphingEntity — domain-warped vertex displacement sphere with orbiting camera"
```

---

## Task 12: Register New Scenes — SceneRenderer + HUD

**Files:**
- Modify: `src/scenes/SceneRenderer.tsx`
- Modify: `src/components/hud/HUD.tsx`

- [ ] **Step 1: Register new scenes in SceneRenderer**

In `src/scenes/SceneRenderer.tsx`, add imports:

```tsx
import { ParticleUniverse } from './particles3d/ParticleUniverse'
import { MorphingEntity }   from './entity/MorphingEntity'
```

Add two new cases to the `ActiveScene` switch:

```tsx
case 'particle_universe': return <ParticleUniverse {...rest} />
case 'morphing_entity':   return <MorphingEntity   {...rest} />
```

- [ ] **Step 2: Check HUD scene list**

Open `src/components/hud/HUD.tsx`. Find wherever the list of scenes is defined (likely an array used to render scene selector buttons). Add the two new scenes:

```tsx
// Find the SCENES array (or wherever scenes are listed) and append:
'particle_universe',
'morphing_entity',
```

Also update any display labels — add human-readable names for the new scenes:

```tsx
// If there's a label map, add:
particle_universe: 'Particles',
morphing_entity:   'Entity',
```

- [ ] **Step 3: Run full build**

```bash
pnpm build
```

Expected: no TypeScript errors, build succeeds.

- [ ] **Step 4: Test full flow end-to-end**

```bash
pnpm dev
```

- Open in browser
- Start microphone input
- Cycle through all 9 scenes using the HUD — confirm all render without errors
- Enable autopilot — confirm director switches scenes after ~25s or on drops
- Play music with a clear drop — confirm scene switches to `particle_universe` on the drop
- Confirm post-processing (bloom, grain, vignette) is visible on all scenes

- [ ] **Step 5: Commit**

```bash
git add src/scenes/SceneRenderer.tsx src/components/hud/HUD.tsx
git commit -m "feat: register ParticleUniverse and MorphingEntity in scene router and HUD"
```

---

## Task 13: Final Wiring — Camera Reset Between Scenes

**Files:**
- Modify: `src/scenes/SceneRenderer.tsx`

The `MorphingEntity` scene moves the camera to orbit the entity. When switching away from it, the camera position needs to be reset to the default `[0, 0, 1]` so other scenes (flat shader planes) render correctly.

- [ ] **Step 1: Reset camera on scene transition**

In `SceneRenderer.tsx`, inside the `useEffect` that handles scene transitions, add camera reset:

```tsx
// Inside SceneRenderer component, get camera ref:
// Add useThree import if not already present
import { Canvas, useThree } from '@react-three/fiber'

// Add a CameraReset component that fires when scene changes:
function CameraReset({ scene }: { scene: string }) {
  const { camera } = useThree()

  useEffect(() => {
    if (scene !== 'morphing_entity') {
      camera.position.set(0, 0, 1)
      camera.lookAt(0, 0, 0)
    }
  }, [scene, camera])

  return null
}
```

Add `<CameraReset scene={displayScene} />` inside the `<Canvas>` in `SceneRenderer`.

- [ ] **Step 2: Verify transitions**

```bash
pnpm dev
```

Switch from `morphing_entity` to any flat shader scene. Camera should snap back to `[0, 0, 1]` and the flat scene should fill the screen correctly. No console errors.

- [ ] **Step 3: Final commit**

```bash
git add src/scenes/SceneRenderer.tsx
git commit -m "fix: reset camera when leaving MorphingEntity scene"
```

---

## Self-Review

**Spec coverage check:**

| Spec requirement | Implemented in |
|-----------------|---------------|
| Multi-scale audio (micro/meso/macro) | Task 2 |
| Phase detection (sparse/building/peak/drop/falling) | Task 2 |
| Tension + release outputs | Task 2 |
| SpectralBrightness | Task 2 |
| NarrativeDirector scene orchestration | Task 4 |
| Anti-repetition in scene selection | Task 4 |
| Drop → immediate particle_universe | Task 4 |
| Phase → palette affinity | Task 4 |
| Wire into autopilot | Task 5 |
| Bloom driven by release + beatImpulse | Task 6 |
| ChromaticAberration driven by beatImpulse | Task 6 |
| Film grain (Noise effect) | Task 6 |
| Tension-driven vignette | Task 6 |
| Domain warping on plasma | Task 7 |
| Domain warping on kaleidoscope | Task 7 |
| Domain warping on wormhole | Task 7 |
| Domain warping on tunnel | Task 7 |
| Feedback loop on plasma | Task 8 |
| Feedback loop on kaleidoscope | Task 9 |
| 300k particle GPU scene | Task 10 |
| Curl force field physics | Task 10 |
| Drop explosion in particles | Task 10 |
| Morphing vertex-displacement sphere | Task 11 |
| Orbiting camera for entity | Task 11 |
| New scenes registered in HUD + router | Task 12 |
| Camera reset between scenes | Task 13 |

**Not covered in Phase 1 (Phase 2):** RibbonFlow scene, VolumetricSpace scene, AI Canvas (fal.ai), arc-driven visual drift, terrain/glitch/particles domain warp upgrades.

**Type consistency check:** `NarrativeState` defined in Task 1 and consumed in Task 2, 3, 4, 5 — all reference same shape. `SceneName` extended in Task 1, used in Task 4 (director), Task 12 (router/HUD). `SceneProps.tension/release/spectralBrightness` added in Task 1, consumed in Tasks 7–11.
