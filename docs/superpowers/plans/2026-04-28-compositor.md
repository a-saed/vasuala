# Compositor Architecture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single-scene slideshow with a true two-layer compositor: a 3D back layer and a shader mid layer always render simultaneously into FBOs, blended by a custom compositor shader, driven by a Conductor that outputs a composition manifest instead of a single scene name.

**Architecture:** The `Conductor` class maps audio phase → `CompositionConfig` (which scene per layer + target opacity + transition duration + palette). `LayerCompositor` inside Canvas manages two FBOs, uses r3f `createPortal` to render scene components into offline scenes, lerps opacities each frame, then composites both FBOs to screen via a full-screen quad with a custom additive-blend shader. `useAutoScene` is rewritten to drive the Conductor instead of NarrativeDirector.

**Tech Stack:** React 18, Three.js 0.170, react-three-fiber v8, TypeScript strict, Vitest

---

## File Map

### New Files
| Path | Responsibility |
|------|---------------|
| `src/types/composition.ts` | `LayerConfig` and `CompositionConfig` types |
| `src/engine/narrative/Conductor.ts` | Maps phase → CompositionConfig per frame |
| `src/engine/narrative/__tests__/Conductor.test.ts` | Unit tests for Conductor |
| `src/shaders/composite.frag.glsl` | Blends back + mid FBOs additively |
| `src/scenes/LayerCompositor.tsx` | FBO management, portal rendering, compositor quad |

### Modified Files
| Path | What changes |
|------|-------------|
| `src/hooks/useAutoScene.ts` | Rewritten: drives Conductor, outputs `CompositionConfig` |
| `src/hooks/useCameraChoreography.ts` | Remove x/y drift; guard uses `backScene` not `activeScene` |
| `src/App.tsx` | Add `composition` state; pass to SceneRenderer; simplify config |
| `src/scenes/SceneRenderer.tsx` | Remove active-scene routing + fade overlay; mount LayerCompositor |

### Deleted (absorbed)
- `src/scenes/BackgroundParticles.tsx` — absorbed into Layer 0 of compositor
- The `BackgroundParticles` mount in `SceneRenderer.tsx`

---

## Task 1: CompositionConfig Types + Failing Conductor Tests

**Files:**
- Create: `src/types/composition.ts`
- Create: `src/engine/narrative/__tests__/Conductor.test.ts`

- [ ] **Step 1: Create `src/types/composition.ts`**

```ts
import type { SceneName, PaletteName } from './audio'

export interface LayerConfig {
  scene:         SceneName
  targetOpacity: number   // desired opacity; compositor lerps toward this
  transitionMs:  number   // lerp characteristic time in ms
}

export interface CompositionConfig {
  back:    LayerConfig   // 3D scene — renders first
  mid:     LayerConfig   // shader scene — additively blended over back
  palette: PaletteName
}
```

- [ ] **Step 2: Create failing tests at `src/engine/narrative/__tests__/Conductor.test.ts`**

```ts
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
```

- [ ] **Step 3: Run tests — confirm they fail**

```bash
pnpm test
```

Expected: fail with "Cannot find module '../Conductor'"

- [ ] **Step 4: Commit**

```bash
git add src/types/composition.ts src/engine/narrative/__tests__/Conductor.test.ts
git commit -m "feat: CompositionConfig types + failing Conductor tests"
```

---

## Task 2: Conductor Class

**Files:**
- Create: `src/engine/narrative/Conductor.ts`

- [ ] **Step 1: Implement Conductor**

Create `src/engine/narrative/Conductor.ts`:

```ts
import type { AudioPhase } from '@/types/narrative'
import type { SceneName, PaletteName } from '@/types/audio'
import type { CompositionConfig, LayerConfig } from '@/types/composition'

type BackScene = 'particle_universe' | 'morphing_entity' | 'terrain'
type MidScene  = 'plasma' | 'kaleidoscope' | 'wormhole' | 'tunnel' | 'glitch'

interface PhaseTarget {
  back:         BackScene
  backOpacity:  number
  mid:          MidScene
  midOpacity:   number
  transitionMs: number
  palette:      PaletteName
}

const PHASE_TARGETS: Record<AudioPhase, PhaseTarget> = {
  sparse:   { back: 'particle_universe', backOpacity: 0.25, mid: 'wormhole',     midOpacity: 0.18, transitionMs: 3000, palette: 'void'        },
  building: { back: 'particle_universe', backOpacity: 0.55, mid: 'kaleidoscope', midOpacity: 0.45, transitionMs: 1800, palette: 'ultraviolet'  },
  peak:     { back: 'particle_universe', backOpacity: 0.80, mid: 'plasma',       midOpacity: 0.60, transitionMs: 1500, palette: 'neon'         },
  drop:     { back: 'particle_universe', backOpacity: 1.00, mid: 'plasma',       midOpacity: 0.00, transitionMs: 0,    palette: 'fire'         },
  falling:  { back: 'morphing_entity',   backOpacity: 0.65, mid: 'wormhole',     midOpacity: 0.38, transitionMs: 2000, palette: 'sunset'       },
}

const MID_ROTATION: Record<AudioPhase, MidScene[]> = {
  sparse:   ['wormhole', 'tunnel'],
  building: ['kaleidoscope', 'wormhole', 'plasma'],
  peak:     ['plasma', 'kaleidoscope', 'glitch'],
  drop:     ['plasma'],
  falling:  ['wormhole', 'plasma'],
}

const MID_ROTATION_MS = 45_000

function makeLayer(scene: SceneName, targetOpacity: number, transitionMs: number): LayerConfig {
  return { scene, targetOpacity, transitionMs }
}

export class Conductor {
  private _back:    LayerConfig
  private _mid:     LayerConfig
  private _palette: PaletteName = 'void'

  private midSinceMs    = 0
  private midRotIdx     = 0
  private prevPhase: AudioPhase | null = null

  constructor() {
    const t = PHASE_TARGETS['sparse']
    this._back = makeLayer(t.back, t.backOpacity, 1000)
    this._mid  = makeLayer(t.mid,  t.midOpacity,  1000)
  }

  get state(): CompositionConfig {
    return {
      back:    { ...this._back },
      mid:     { ...this._mid },
      palette: this._palette,
    }
  }

  update(phase: AudioPhase, nowMs: number): void {
    const t = PHASE_TARGETS[phase]
    this._palette = t.palette

    // Back layer: swap scene + update target opacity
    if (this._back.scene !== t.back) {
      this._back = makeLayer(t.back, t.backOpacity, t.transitionMs)
    } else {
      this._back.targetOpacity = t.backOpacity
      this._back.transitionMs  = t.transitionMs
    }

    // Mid layer: phase change or 45s rotation
    const phaseChanged = phase !== this.prevPhase
    const rotationDue  = nowMs - this.midSinceMs > MID_ROTATION_MS
    this.prevPhase     = phase

    if (phaseChanged) {
      // Phase changed: set mid to phase default
      this._mid = makeLayer(t.mid, t.midOpacity, t.transitionMs)
      this.midSinceMs = nowMs
      this.midRotIdx  = 0
    } else if (rotationDue) {
      // Rotate to next mid scene for this phase
      const rotation   = MID_ROTATION[phase]
      const candidates = rotation.filter(s => s !== this._mid.scene)
      const pool       = candidates.length > 0 ? candidates : rotation
      this.midRotIdx   = (this.midRotIdx + 1) % pool.length
      this._mid = makeLayer(pool[this.midRotIdx], t.midOpacity, t.transitionMs)
      this.midSinceMs  = nowMs
    } else {
      this._mid.targetOpacity = t.midOpacity
      this._mid.transitionMs  = t.transitionMs
    }
  }

  reset(): void {
    const t       = PHASE_TARGETS['sparse']
    this._back    = makeLayer(t.back, t.backOpacity, 1000)
    this._mid     = makeLayer(t.mid,  t.midOpacity,  1000)
    this._palette = 'void'
    this.midSinceMs   = 0
    this.midRotIdx    = 0
    this.prevPhase    = null
  }
}
```

- [ ] **Step 2: Run tests — confirm they pass**

```bash
pnpm test
```

Expected: all tests pass (11 existing + 6 new = 17 total).

- [ ] **Step 3: Commit**

```bash
git add src/engine/narrative/Conductor.ts
git commit -m "feat: Conductor — phase-to-composition mapper with mid-layer rotation"
```

---

## Task 3: Composite Shader + LayerCompositor

**Files:**
- Create: `src/shaders/composite.frag.glsl`
- Create: `src/scenes/LayerCompositor.tsx`

- [ ] **Step 1: Create `src/shaders/composite.frag.glsl`**

```glsl
varying vec2 vUv;

uniform sampler2D u_back;
uniform sampler2D u_mid;
uniform float     u_back_opacity;
uniform float     u_mid_opacity;

void main() {
  vec3 back = texture2D(u_back, vUv).rgb * u_back_opacity;
  vec3 mid  = texture2D(u_mid,  vUv).rgb * u_mid_opacity;
  // Mid layer adds light over back (additive blend for shader scenes)
  gl_FragColor = vec4(back + mid, 1.0);
}
```

- [ ] **Step 2: Create `src/scenes/LayerCompositor.tsx`**

```tsx
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'
import type { CompositionConfig } from '@/types/composition'
import tunnelVert    from '@/shaders/tunnel.vert.glsl'
import compositeFrag from '@/shaders/composite.frag.glsl'
import { GlitchScene }        from './glitch/GlitchScene'
import { KaleidoscopeScene }  from './kaleidoscope/KaleidoscopeScene'
import { MorphingEntity }     from './entity/MorphingEntity'
import { ParticleScene }      from './particles/ParticleScene'
import { ParticleUniverse }   from './particles3d/ParticleUniverse'
import { PlasmaScene }        from './plasma/PlasmaScene'
import { TerrainScene }       from './terrain/TerrainScene'
import { TunnelScene }        from './tunnel/TunnelScene'
import { WormholeScene }      from './wormhole/WormholeScene'

function SceneForName({ name, props }: { name: string; props: SceneProps }) {
  switch (name) {
    case 'plasma':            return <PlasmaScene       {...props} />
    case 'kaleidoscope':      return <KaleidoscopeScene {...props} />
    case 'wormhole':          return <WormholeScene      {...props} />
    case 'tunnel':            return <TunnelScene        {...props} />
    case 'glitch':            return <GlitchScene        {...props} />
    case 'particles':         return <ParticleScene      {...props} />
    case 'particle_universe': return <ParticleUniverse   {...props} />
    case 'morphing_entity':   return <MorphingEntity     {...props} />
    case 'terrain':           return <TerrainScene       {...props} />
    default:                  return <PlasmaScene        {...props} />
  }
}

interface Props {
  composition: CompositionConfig
  sceneProps:  SceneProps
}

export function LayerCompositor({ composition, sceneProps }: Props) {
  const { size } = useThree()

  // Two FBOs — one per layer
  const [backFBO, midFBO] = useMemo(() => {
    const opts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type:      THREE.HalfFloatType as THREE.TextureDataType,
    }
    return [
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
    ]
  }, [size.width, size.height])  // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { backFBO.dispose(); midFBO.dispose() }, [backFBO, midFBO])

  // Two offline THREE.Scene instances for portal targets
  const [backScene] = useState(() => new THREE.Scene())
  const [midScene]  = useState(() => new THREE.Scene())

  // Compositor shader material (stable ref — uniforms mutated each frame)
  const compositorMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader:   tunnelVert,
    fragmentShader: compositeFrag,
    uniforms: {
      u_back:         { value: backFBO.texture },
      u_mid:          { value: midFBO.texture },
      u_back_opacity: { value: 0 },
      u_mid_opacity:  { value: 0 },
    },
    depthWrite: false,
    depthTest:  false,
  }), [backFBO, midFBO])

  // Current rendered opacities (refs — no re-render on change)
  const backOpRef = useRef(0)
  const midOpRef  = useRef(0)

  // priority 2: runs after ping-pong FBO scenes (priority 1)
  useFrame(({ gl, camera }, delta) => {
    const lerpTo = (cur: number, target: number, tMs: number) =>
      tMs <= 0 ? target : cur + (target - cur) * (1 - Math.exp(-delta / Math.max(tMs / 3000, 0.001)))

    backOpRef.current = lerpTo(backOpRef.current, composition.back.targetOpacity, composition.back.transitionMs)
    midOpRef.current  = lerpTo(midOpRef.current,  composition.mid.targetOpacity,  composition.mid.transitionMs)

    // Render back layer → backFBO
    gl.setRenderTarget(backFBO)
    gl.clear()
    gl.render(backScene, camera)

    // Render mid layer → midFBO
    gl.setRenderTarget(midFBO)
    gl.clear()
    gl.render(midScene, camera)

    // Reset so r3f default render goes to screen
    gl.setRenderTarget(null)

    // Update compositor uniforms
    const u = compositorMat.uniforms
    u.u_back_opacity.value = backOpRef.current
    u.u_mid_opacity.value  = midOpRef.current
  }, 2)

  return (
    <>
      {createPortal(<SceneForName name={composition.back.scene} props={sceneProps} />, backScene)}
      {createPortal(<SceneForName name={composition.mid.scene}  props={sceneProps} />, midScene)}
      {/* Compositor quad lives in the main scene — rendered by r3f default loop */}
      <mesh scale={[2, 2, 1]}>
        <planeGeometry args={[2, 2]} />
        <primitive object={compositorMat} attach="material" />
      </mesh>
    </>
  )
}
```

- [ ] **Step 3: Verify build**

```bash
pnpm build
```

Expected: clean compile. TypeScript may warn about `CompositionConfig` not being used in App yet — that's fine.

- [ ] **Step 4: Commit**

```bash
git add src/shaders/composite.frag.glsl src/scenes/LayerCompositor.tsx
git commit -m "feat: composite shader + LayerCompositor — FBO-based two-layer renderer"
```

---

## Task 4: Wire Everything

**Files:**
- Modify: `src/hooks/useAutoScene.ts`
- Modify: `src/hooks/useCameraChoreography.ts`
- Modify: `src/App.tsx`
- Modify: `src/scenes/SceneRenderer.tsx`

- [ ] **Step 1: Rewrite `src/hooks/useAutoScene.ts`**

```ts
import { useRef, useEffect } from 'react'
import type { NarrativeState } from '@/types/narrative'
import type { CompositionConfig } from '@/types/composition'
import { Conductor } from '@/engine/narrative/Conductor'

export function useAutoScene(
  narrative: NarrativeState,
  onCompositionChange: (c: CompositionConfig) => void,
) {
  const conductorRef = useRef<Conductor | null>(null)
  const startMsRef   = useRef(Date.now())

  if (conductorRef.current === null) {
    conductorRef.current = new Conductor()
    startMsRef.current   = Date.now()
  }

  useEffect(() => {
    const conductor = conductorRef.current!
    const nowMs     = Date.now() - startMsRef.current
    conductor.update(narrative.phase, nowMs)
    onCompositionChange(conductor.state)
  }, [narrative.phase, onCompositionChange])

  // Reset conductor when audio stops (phase returns to sparse)
  useEffect(() => {
    if (narrative.phase === 'sparse') {
      conductorRef.current?.reset()
      startMsRef.current = Date.now()
    }
  }, [narrative.phase])
}
```

- [ ] **Step 2: Simplify `src/hooks/useCameraChoreography.ts`**

Replace entire file — remove x/y drift, update guard to accept `backScene`:

```ts
import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

interface Props {
  tension:   number
  release:   number
  backScene: string
}

export function useCameraChoreography({ tension, release, backScene }: Props) {
  const { camera } = useThree()
  const zRef = useRef(1.0)

  useFrame((_, delta) => {
    // MorphingEntity controls its own camera — skip
    if (backScene === 'morphing_entity') return

    const targetZ = release > 0.15
      ? 1.0 + release * 1.3
      : 1.0 - tension * 0.38

    const tau = release > 0.2 ? 0.05 : 0.04
    zRef.current += (targetZ - zRef.current) * (1 - Math.exp(-delta / tau))

    camera.position.x = 0
    camera.position.y = 0
    camera.position.z = zRef.current
    camera.lookAt(0, 0, 0)
  })
}
```

- [ ] **Step 3: Rewrite `src/App.tsx`**

Replace the entire file:

```tsx
import { useState, useCallback, useMemo } from 'react'
import { useAudioEngine }  from '@/hooks/useAudioEngine'
import { useAutoScene }    from '@/hooks/useAutoScene'
import { SceneRenderer }   from '@/scenes/SceneRenderer'
import { HUD }             from '@/components/hud/HUD'
import { getPaletteColors } from '@/lib/palettes'
import type { CompositionConfig } from '@/types/composition'

const DEFAULT_COMPOSITION: CompositionConfig = {
  back:    { scene: 'particle_universe', targetOpacity: 0.25, transitionMs: 1000 },
  mid:     { scene: 'wormhole',          targetOpacity: 0.18, transitionMs: 1000 },
  palette: 'void',
}

export default function App() {
  const [composition, setComposition] = useState<CompositionConfig>(DEFAULT_COMPOSITION)

  const {
    bands, bpm, beatPhase, beatImpulse, energy, drop,
    narrative, isRunning, error, start, stop,
  } = useAudioEngine()

  const onCompositionChange = useCallback(setComposition, [])
  useAutoScene(narrative, onCompositionChange)

  const onMicStart   = useCallback(() => start('microphone'), [start])
  const onFileUpload = useCallback((file: File) => start('file', file), [start])

  const sceneProps = useMemo(() => ({
    bands,
    bpm,
    beatPhase,
    beatImpulse,
    energy,
    drop,
    intensity:          0.85,
    palette:            getPaletteColors(composition.palette),
    tension:            narrative.tension,
    release:            narrative.release,
    spectralBrightness: narrative.spectralBrightness,
    phase:              narrative.phase,
  }), [bands, bpm, beatPhase, beatImpulse, energy, drop, composition.palette,
       narrative.tension, narrative.release, narrative.spectralBrightness, narrative.phase])

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      <div className="absolute inset-0">
        <SceneRenderer
          sceneProps={sceneProps}
          composition={composition}
        />
      </div>

      {error && (
        <div className="absolute top-4 right-4 z-40 pointer-events-none">
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono"
            style={{
              background: 'rgba(220,38,38,0.18)',
              border: '1px solid rgba(220,38,38,0.4)',
              color: '#fca5a5',
              backdropFilter: 'blur(8px)',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
            {error}
          </div>
        </div>
      )}

      <HUD
        isRunning={isRunning}
        bpm={bpm}
        phase={narrative.phase}
        activeScene={composition.back.scene}
        onMicStart={onMicStart}
        onFileUpload={onFileUpload}
        onStop={stop}
      />
    </div>
  )
}
```

- [ ] **Step 4: Rewrite `src/scenes/SceneRenderer.tsx`**

Replace the entire file:

```tsx
import { useEffect, useRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import {
  EffectComposer, Bloom, ChromaticAberration, Vignette, Noise,
} from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { Vector2 } from 'three'
import type { SceneProps } from '@/types/audio'
import type { CompositionConfig } from '@/types/composition'
import { useCameraChoreography } from '@/hooks/useCameraChoreography'
import { LayerCompositor } from './LayerCompositor'

interface SceneRendererProps {
  sceneProps:  SceneProps
  composition: CompositionConfig
}

function CameraReset({ backScene }: { backScene: string }) {
  const { camera } = useThree()
  useEffect(() => {
    if (backScene !== 'morphing_entity') {
      camera.position.set(0, 0, 1)
      camera.lookAt(0, 0, 0)
    }
  }, [backScene, camera])
  return null
}

function CameraChoreography({ tension, release, backScene }: {
  tension: number; release: number; backScene: string
}) {
  useCameraChoreography({ tension, release, backScene })
  return null
}

function Effects({ sceneProps }: { sceneProps: SceneProps }) {
  const { beatImpulse, tension, release } = sceneProps
  const bloomIntensity   = 0.65 * 2.5 + release * 1.8 + beatImpulse * 0.8
  const aberrationOffset = beatImpulse * 0.007 + release * 0.003
  const aberrationVec    = useRef(new Vector2(0, 0))
  aberrationVec.current.set(aberrationOffset, 0)

  return (
    <EffectComposer>
      <Bloom intensity={bloomIntensity} luminanceThreshold={0.45} luminanceSmoothing={0.85} />
      <ChromaticAberration
        blendFunction={BlendFunction.NORMAL}
        offset={aberrationVec.current}
        radialModulation={false}
        modulationOffset={0}
      />
      <Noise premultiply opacity={0.035} />
      <Vignette eskil={false} offset={0.3} darkness={0.5 + tension * 0.25} />
    </EffectComposer>
  )
}

export function SceneRenderer({ sceneProps, composition }: SceneRendererProps) {
  return (
    <div className="w-full h-full">
      <Canvas
        className="w-full h-full"
        camera={{ position: [0, 0, 1], fov: 75 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#000000']} />
        <CameraReset     backScene={composition.back.scene} />
        <CameraChoreography
          tension={sceneProps.tension}
          release={sceneProps.release}
          backScene={composition.back.scene}
        />
        <LayerCompositor composition={composition} sceneProps={sceneProps} />
        <Effects sceneProps={sceneProps} />
      </Canvas>
    </div>
  )
}
```

- [ ] **Step 5: Verify build and tests**

```bash
pnpm build && pnpm test
```

Expected: clean build, 17/17 tests pass.

Note: TypeScript may complain about unused imports in files that previously imported `VisualConfig` but no longer need it. Clean those up — remove any `import ... VisualConfig` that is now unused.

- [ ] **Step 6: Commit**

```bash
git add src/hooks/useAutoScene.ts src/hooks/useCameraChoreography.ts src/App.tsx src/scenes/SceneRenderer.tsx
git commit -m "feat: wire compositor — Conductor drives LayerCompositor via useAutoScene"
```

---

## Task 5: Remove Dead Code

**Files:**
- Delete: `src/scenes/BackgroundParticles.tsx` (absorbed into compositor Layer 0)

- [ ] **Step 1: Delete BackgroundParticles**

```bash
rm src/scenes/BackgroundParticles.tsx
```

- [ ] **Step 2: Verify nothing imports it**

```bash
pnpm build
```

Expected: clean — nothing should import `BackgroundParticles` any more (it was removed from SceneRenderer in Task 4).

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "chore: remove BackgroundParticles — absorbed into LayerCompositor Layer 0"
```

---

## Self-Review

**Spec coverage:**

| Requirement | Task |
|------------|------|
| `LayerConfig` + `CompositionConfig` types | Task 1 |
| Conductor: phase → composition manifest | Task 2 |
| Conductor: mid rotation every 45s | Task 2 |
| Drop: mid opacity → 0 instantly | Task 2 |
| Falling: morphing_entity in back | Task 2 |
| Composite additive shader | Task 3 |
| LayerCompositor: two FBOs | Task 3 |
| LayerCompositor: opacity lerp | Task 3 |
| LayerCompositor: portal per layer | Task 3 |
| LayerCompositor: compositor quad | Task 3 |
| useAutoScene drives Conductor | Task 4 |
| Remove x/y drift from CameraChoreography | Task 4 |
| CameraChoreography guard: backScene | Task 4 |
| CameraReset uses backScene | Task 4 |
| SceneRenderer: no fade-to-black overlay | Task 4 |
| SceneRenderer: no ActiveScene switch | Task 4 |
| App.tsx: composition state | Task 4 |
| BackgroundParticles removed | Task 5 |

**Type consistency check:**
- `LayerConfig` defined in Task 1, used in Conductor (Task 2), LayerCompositor (Task 3), App.tsx (Task 4) — all reference same shape
- `CompositionConfig.back.scene` used in `CameraReset` and `CameraChoreography` — consistent with `composition.back.scene`
- `useCameraChoreography` prop renamed from `activeScene` to `backScene` — updated in both the hook (Task 4 step 2) and the wrapper component (Task 4 step 4)
- `useAutoScene` no longer accepts `drop`, `_energy`, `config`, `onConfigChange` — App.tsx updated to match new signature
