# Visual Depth + Minimal UX Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Strip the HUD to near-invisible, add a permanent background particle layer, camera zoom choreography, and intra-scene drift so visuals feel like a psychedelic trip rather than a looping pattern.

**Architecture:** Four independent visual layers on top of the existing system: (1) `phase` threaded into SceneProps so all components know the narrative state, (2) drift uniforms computed per-scene in `useFrame` using clock time + tension, (3) `useCameraChoreography` hook inside Canvas that drives zoom/drift based on tension/release, (4) `BackgroundParticles` always rendering behind the active scene. HUD is rewritten from scratch — start screen + pulsing dot + hover-to-stop.

**Tech Stack:** React 18, Three.js 0.170, react-three-fiber v8, Tailwind v4, existing shader infrastructure (vite-plugin-glsl), Vitest for audio logic tests.

---

## File Map

### New Files
| Path | Responsibility |
|------|---------------|
| `src/hooks/useCameraChoreography.ts` | Zoom in on tension, snap out on drop, gentle drift |
| `src/scenes/BackgroundParticles.tsx` | Always-on particle layer with opacity driven by phase |

### Modified Files
| Path | What changes |
|------|-------------|
| `src/types/audio.ts` | Add `phase: AudioPhase` to `SceneProps` |
| `src/App.tsx` | Pass `narrative.phase` into sceneProps; always-on autopilot; simplify HUD props |
| `src/shaders/kaleidoscope.frag.glsl` | Add `u_drift_slow`; float segment count with drift |
| `src/scenes/kaleidoscope/KaleidoscopeScene.tsx` | Add drift uniform + compute in useFrame |
| `src/shaders/plasma.frag.glsl` | Add `u_drift_mid`; warp strength breathes with drift |
| `src/scenes/plasma/PlasmaScene.tsx` | Add drift uniform + compute in useFrame |
| `src/shaders/wormhole.frag.glsl` | Add `u_drift_fast`; rotation speed undulates |
| `src/scenes/wormhole/WormholeScene.tsx` | Add drift uniform + compute in useFrame |
| `src/shaders/tunnel.frag.glsl` | Add `u_drift_slow`; band frequency drifts |
| `src/scenes/tunnel/TunnelScene.tsx` | Add drift uniform + compute in useFrame |
| `src/shaders/particles3d.frag.glsl` | Add `u_opacity` uniform to control background blend |
| `src/scenes/particles3d/ParticleUniverse.tsx` | Add `u_opacity: 1.0` to uniforms |
| `src/scenes/SceneRenderer.tsx` | Mount BackgroundParticles + CameraChoreography inside Canvas |
| `src/components/hud/HUD.tsx` | Full rewrite — minimal start screen + pulsing dot |

---

## Task 1: Add `phase` to SceneProps and App.tsx

**Files:**
- Modify: `src/types/audio.ts`
- Modify: `src/App.tsx`

- [ ] **Step 1: Add `phase` import and field to SceneProps in `src/types/audio.ts`**

Add an import at the top of the file:
```ts
import type { AudioPhase } from '@/types/narrative'
```

Add `phase` as the last field of the `SceneProps` interface:
```ts
export interface SceneProps {
  bands: AudioBands
  bpm: number
  beatPhase: number
  beatImpulse: number
  energy: number
  drop: boolean
  intensity: number
  palette: [string, string, string]
  tension: number
  release: number
  spectralBrightness: number
  phase: AudioPhase
}
```

- [ ] **Step 2: Pass `narrative.phase` into sceneProps in `src/App.tsx`**

Add `phase: narrative.phase` to the `sceneProps` object (after `spectralBrightness`):

```tsx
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
  phase:     narrative.phase,
}
```

- [ ] **Step 3: Set autopilot always-on when starting**

In `App.tsx`, change `DEFAULT_CONFIG` so `autopilot` defaults to `true` and `intensity` to `0.85`:

```ts
const DEFAULT_CONFIG: VisualConfig = {
  scene:     'plasma',
  palette:   'void',
  intensity: 0.85,
  bloom:     0.65,
  autopilot: true,
}
```

Also ensure autopilot is forced on when audio starts — in the `onMicStart` and `onFileUpload` callbacks, set config to include `autopilot: true`:

```tsx
const onMicStart   = useCallback(() => {
  setConfig(c => ({ ...c, autopilot: true }))
  start('microphone')
}, [start])

const onFileUpload = useCallback((file: File) => {
  setConfig(c => ({ ...c, autopilot: true }))
  start('file', file)
}, [start])
```

- [ ] **Step 4: Verify build**

```bash
pnpm build
```

Expected: TypeScript error about existing scene components missing `phase` prop — they all accept `SceneProps` via spread and `phase` will pass through unused. If any component destructures `SceneProps` exhaustively and TypeScript complains, it's because they don't use `phase` — that's fine, TypeScript allows extra props in spreads.

If there are actual errors, check `src/scenes/SceneRenderer.tsx` — `ActiveScene` spreads `...rest` which now includes `phase`. All existing scene components accept it without issue since they just ignore unknown props from destructuring.

- [ ] **Step 5: Run tests**

```bash
pnpm test
```

Expected: 11/11 pass.

- [ ] **Step 6: Commit**

```bash
git add src/types/audio.ts src/App.tsx
git commit -m "feat: add phase to SceneProps, always-on autopilot"
```

---

## Task 2: Intra-Scene Drift — Kaleidoscope

**Files:**
- Modify: `src/shaders/kaleidoscope.frag.glsl`
- Modify: `src/scenes/kaleidoscope/KaleidoscopeScene.tsx`

- [ ] **Step 1: Add `u_drift_slow` uniform to `kaleidoscope.frag.glsl`**

Add after the existing uniforms block (after `u_feedback`):
```glsl
uniform float u_drift_slow;
```

Change the `segs` line from:
```glsl
float segs = 6.0 + floor(u_bass * u_intensity * 6.0 + u_beatImpulse * 2.0);
```
To:
```glsl
float segs = 6.0 + floor(u_drift_slow * 7.0 + u_bass * u_intensity * 3.0 + u_beatImpulse * 1.5);
```

This makes the segment count drift between 6 and 13 over ~60s, independently of bass — so the mandala slowly opens and closes.

- [ ] **Step 2: Add `u_drift_slow` to `KaleidoscopeScene.tsx`**

In the `useMemo` uniforms object, add:
```tsx
u_drift_slow: { value: 0 },
```

In `useFrame`, after the existing uniform updates, add the drift computation and update:
```tsx
const t = clock.getElapsedTime()
const driftSpeed = 0.6 + tension * 0.9
u.u_drift_slow.value = Math.sin(t * driftSpeed * Math.PI * 2 / 60) * 0.5 + 0.5
```

Note: `tension` is available because `KaleidoscopeScene` destructures it from `SceneProps`.

- [ ] **Step 3: Verify build**

```bash
pnpm build
```

Expected: clean.

- [ ] **Step 4: Commit**

```bash
git add src/shaders/kaleidoscope.frag.glsl src/scenes/kaleidoscope/KaleidoscopeScene.tsx
git commit -m "feat: kaleidoscope drift — segment count floats 6-13 over 60s cycle"
```

---

## Task 3: Intra-Scene Drift — Plasma

**Files:**
- Modify: `src/shaders/plasma.frag.glsl`
- Modify: `src/scenes/plasma/PlasmaScene.tsx`

- [ ] **Step 1: Add `u_drift_mid` to `plasma.frag.glsl`**

Add after the `u_feedback` uniform:
```glsl
uniform float u_drift_mid;
```

Change the `warpStrength` line from:
```glsl
float warpStrength = 0.6 + u_tension * 1.2 + u_release * 0.8;
```
To:
```glsl
float warpStrength = 0.3 + u_drift_mid * 0.9 + u_tension * 0.9 + u_release * 0.6;
```

This makes the plasma breathe between tight/simple (`u_drift_mid` near 0) and loose/fractal (`u_drift_mid` near 1) on a 25-second cycle.

- [ ] **Step 2: Add `u_drift_mid` to `PlasmaScene.tsx`**

In the `useMemo` uniforms object, add:
```tsx
u_drift_mid: { value: 0 },
```

In `useFrame`, add drift computation after the existing uniform updates:
```tsx
const t = clock.getElapsedTime()
const driftSpeed = 0.6 + tension * 0.9
u.u_drift_mid.value = Math.sin(t * driftSpeed * Math.PI * 2 / 25) * 0.5 + 0.5
```

Note: `PlasmaScene` uses the ping-pong FBO pattern. The `useFrame` sets uniforms on `pMat.uniforms`. `tension` comes from props destructuring.

- [ ] **Step 3: Verify build**

```bash
pnpm build
```

Expected: clean.

- [ ] **Step 4: Commit**

```bash
git add src/shaders/plasma.frag.glsl src/scenes/plasma/PlasmaScene.tsx
git commit -m "feat: plasma drift — warp strength breathes on 25s cycle"
```

---

## Task 4: Intra-Scene Drift — Wormhole + Tunnel

**Files:**
- Modify: `src/shaders/wormhole.frag.glsl`
- Modify: `src/scenes/wormhole/WormholeScene.tsx`
- Modify: `src/shaders/tunnel.frag.glsl`
- Modify: `src/scenes/tunnel/TunnelScene.tsx`

- [ ] **Step 1: Add `u_drift_fast` to `wormhole.frag.glsl`**

Add after the `u_release` uniform:
```glsl
uniform float u_drift_fast;
```

Change the `rotation` line from:
```glsl
float rotation = u_time * (0.15 + u_mid * u_intensity * 0.4);
```
To:
```glsl
float rotation = u_time * (0.04 + u_drift_fast * 0.25 + u_mid * u_intensity * 0.3);
```

This makes the wormhole sometimes spin slowly (near-still) and sometimes faster on a 12-second cycle.

- [ ] **Step 2: Add `u_drift_fast` to `WormholeScene.tsx`**

In the `useMemo` uniforms object, add:
```tsx
u_drift_fast: { value: 0 },
```

In `useFrame`, after existing uniform updates, add:
```tsx
const t = clock.getElapsedTime()
const driftSpeed = 0.6 + tension * 0.9
u.u_drift_fast.value = Math.sin(t * driftSpeed * Math.PI * 2 / 12) * 0.5 + 0.5
```

- [ ] **Step 3: Add `u_drift_slow` to `tunnel.frag.glsl`**

Add after the `u_release` uniform:
```glsl
uniform float u_drift_slow;
```

Change the `bands` line from:
```glsl
float bands = fract(spin * 10.0 + tunnel * 4.0);
```
To:
```glsl
float bands = fract(spin * (7.0 + u_drift_slow * 6.0) + tunnel * 4.0);
```

This makes the tunnel band density drift between 7 and 13 over a 60-second cycle — sometimes wide sparse bands, sometimes tight dense ones.

- [ ] **Step 4: Add `u_drift_slow` to `TunnelScene.tsx`**

In the `useMemo` uniforms object, add:
```tsx
u_drift_slow: { value: 0 },
```

In `useFrame`, after existing uniform updates, add:
```tsx
const t = clock.getElapsedTime()
const driftSpeed = 0.6 + tension * 0.9
u.u_drift_slow.value = Math.sin(t * driftSpeed * Math.PI * 2 / 60) * 0.5 + 0.5
```

- [ ] **Step 5: Verify build and tests**

```bash
pnpm build && pnpm test
```

Expected: clean build, 11/11 tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/shaders/wormhole.frag.glsl src/scenes/wormhole/WormholeScene.tsx src/shaders/tunnel.frag.glsl src/scenes/tunnel/TunnelScene.tsx
git commit -m "feat: wormhole + tunnel drift — rotation and band density cycle independently"
```

---

## Task 5: Camera Choreography

**Files:**
- Create: `src/hooks/useCameraChoreography.ts`
- Modify: `src/scenes/SceneRenderer.tsx`

- [ ] **Step 1: Create `src/hooks/useCameraChoreography.ts`**

```ts
import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

interface Props {
  tension: number
  release: number
  activeScene: string
}

export function useCameraChoreography({ tension, release, activeScene }: Props) {
  const { camera } = useThree()
  const zRef    = useRef(1.0)
  const timeRef = useRef(0)

  useFrame((_, delta) => {
    // MorphingEntity manages its own camera
    if (activeScene === 'morphing_entity') return

    timeRef.current += delta

    // Zoom: pull in on buildup (tension → z ↓), snap far on drop (release → z ↑)
    const targetZ = release > 0.15
      ? 1.0 + release * 1.3
      : 1.0 - tension * 0.38

    // Fast snap on release, slow drift otherwise
    const tau = release > 0.2 ? 0.05 : 0.04
    zRef.current += (targetZ - zRef.current) * (1 - Math.exp(-delta / tau))

    // Gentle side oscillation — adds a sense of presence
    const driftAmp = 0.03 + tension * 0.05
    camera.position.x = Math.sin(timeRef.current * 0.05) * driftAmp
    camera.position.y = Math.sin(timeRef.current * 0.037) * driftAmp * 0.6
    camera.position.z = zRef.current
    camera.lookAt(0, 0, 0)
  })
}
```

- [ ] **Step 2: Add `CameraChoreography` component inside Canvas in `SceneRenderer.tsx`**

Add the import at the top of `SceneRenderer.tsx`:
```tsx
import { useCameraChoreography } from '@/hooks/useCameraChoreography'
```

Add a new component just before the `CameraReset` component:
```tsx
function CameraChoreography({ tension, release, activeScene }: {
  tension: number
  release: number
  activeScene: string
}) {
  useCameraChoreography({ tension, release, activeScene })
  return null
}
```

Mount it inside `<Canvas>` after `<CameraReset>`:
```tsx
<Canvas ...>
  <color attach="background" args={['#000000']} />
  <CameraReset scene={config.scene} />
  <CameraChoreography
    tension={sceneProps.tension}
    release={sceneProps.release}
    activeScene={displayScene}
  />
  <ActiveScene {...sceneProps} sceneName={displayScene} />
  <Effects sceneProps={sceneProps} config={config} />
</Canvas>
```

- [ ] **Step 3: Verify build**

```bash
pnpm build
```

Expected: clean.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/useCameraChoreography.ts src/scenes/SceneRenderer.tsx
git commit -m "feat: camera choreography — zoom in on tension, snap back on drop"
```

---

## Task 6: Background Particle Layer

**Files:**
- Modify: `src/shaders/particles3d.frag.glsl`
- Modify: `src/scenes/particles3d/ParticleUniverse.tsx`
- Create: `src/scenes/BackgroundParticles.tsx`
- Modify: `src/scenes/SceneRenderer.tsx`

- [ ] **Step 1: Add `u_opacity` to `particles3d.frag.glsl`**

Add after the `u_release` uniform:
```glsl
uniform float u_opacity;
```

Replace the final `gl_FragColor` line:
```glsl
gl_FragColor = vec4(col * alpha, alpha);
```
With:
```glsl
gl_FragColor = vec4(col * alpha * u_opacity, alpha * u_opacity);
```

- [ ] **Step 2: Add `u_opacity: 1.0` to `ParticleUniverse.tsx` uniforms**

In the `uniforms` object inside `useRef`, add:
```tsx
u_opacity: { value: 1.0 },
```

No `useFrame` update needed — it stays at 1.0 (fully opaque) for the routed scene.

- [ ] **Step 3: Create `src/scenes/BackgroundParticles.tsx`**

```tsx
import { useEffect, useRef, useState } from 'react'
import { useFrame }                    from '@react-three/fiber'
import * as THREE                      from 'three'
import type { Points }                 from 'three'
import type { AudioPhase }             from '@/types/narrative'
import vert                            from '@/shaders/particles3d.vert.glsl'
import frag                            from '@/shaders/particles3d.frag.glsl'

const BG_COUNT = 15_000

interface Props {
  bass: number
  mid: number
  high: number
  beatImpulse: number
  intensity: number
  tension: number
  release: number
  phase: AudioPhase
  palette: [string, string, string]
}

function buildBgGeometry(): THREE.BufferGeometry {
  const position = new Float32Array(BG_COUNT * 3)
  const aId      = new Float32Array(BG_COUNT)
  const aPhase   = new Float32Array(BG_COUNT)
  for (let i = 0; i < BG_COUNT; i++) {
    const theta = Math.random() * Math.PI * 2
    const phi   = Math.acos(2 * Math.random() - 1)
    const r     = 0.8 + Math.random() * 3.5
    position[i * 3]     = r * Math.sin(phi) * Math.cos(theta)
    position[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
    position[i * 3 + 2] = r * Math.cos(phi)
    aId[i]    = Math.random()
    aPhase[i] = Math.random()
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position',  new THREE.BufferAttribute(position, 3))
  geo.setAttribute('aPosition', new THREE.BufferAttribute(position.slice(), 3))
  geo.setAttribute('aId',       new THREE.BufferAttribute(aId, 1))
  geo.setAttribute('aPhase',    new THREE.BufferAttribute(aPhase, 1))
  return geo
}

export function BackgroundParticles({
  bass, mid, high, beatImpulse, intensity, tension, release, phase, palette,
}: Props) {
  const meshRef    = useRef<Points>(null!)
  const matRef     = useRef<THREE.ShaderMaterial>(null!)
  const opacityRef = useRef(0.0)

  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null)

  useEffect(() => {
    const id = setTimeout(() => setGeometry(buildBgGeometry()), 150)
    return () => clearTimeout(id)
  }, [])

  useEffect(() => {
    return () => { geometry?.dispose() }
  }, [geometry])

  const uniforms = useRef({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_mid:         { value: 0 },
    u_high:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_opacity:     { value: 0 },
    u_color0: { value: new THREE.Color() },
    u_color1: { value: new THREE.Color() },
    u_color2: { value: new THREE.Color() },
  }).current

  useFrame(({ clock }, delta) => {
    const mat  = matRef.current
    const mesh = meshRef.current
    if (!mat || !mesh) return

    // Target opacity driven by phase
    const target = phase === 'sparse' ? 0.08
      : phase === 'drop'              ? 0.55
      : release > 0.25               ? 0.50
      : 0.20
    opacityRef.current += (target - opacityRef.current) * (1 - Math.exp(-delta / 0.6))

    const u = mat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_bass.value        = bass * 0.5
    u.u_mid.value         = mid  * 0.5
    u.u_high.value        = high * 0.4
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse * 0.4
    u.u_tension.value     = tension * 0.4
    u.u_release.value     = release * 0.6
    u.u_opacity.value     = opacityRef.current
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])

    // Slow counter-rotation vs active scene
    mesh.rotation.y -= 0.0003
    mesh.rotation.x += 0.0001
  })

  if (!geometry) return null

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

- [ ] **Step 4: Mount `BackgroundParticles` in `SceneRenderer.tsx`**

Add the import:
```tsx
import { BackgroundParticles } from './BackgroundParticles'
```

Mount it inside `<Canvas>` before `<ActiveScene>` (so it renders first, active scene draws on top):
```tsx
<Canvas ...>
  <color attach="background" args={['#000000']} />
  <CameraReset scene={config.scene} />
  <CameraChoreography
    tension={sceneProps.tension}
    release={sceneProps.release}
    activeScene={displayScene}
  />
  <BackgroundParticles
    bass={sceneProps.bands.bass}
    mid={sceneProps.bands.mid}
    high={sceneProps.bands.high}
    beatImpulse={sceneProps.beatImpulse}
    intensity={sceneProps.intensity}
    tension={sceneProps.tension}
    release={sceneProps.release}
    phase={sceneProps.phase}
    palette={sceneProps.palette}
  />
  <ActiveScene {...sceneProps} sceneName={displayScene} />
  <Effects sceneProps={sceneProps} config={config} />
</Canvas>
```

- [ ] **Step 5: Verify build**

```bash
pnpm build
```

Expected: clean.

- [ ] **Step 6: Commit**

```bash
git add src/shaders/particles3d.frag.glsl src/scenes/particles3d/ParticleUniverse.tsx src/scenes/BackgroundParticles.tsx src/scenes/SceneRenderer.tsx
git commit -m "feat: background particle layer — 15k particles always on, opacity follows phase"
```

---

## Task 7: Minimal HUD

**Files:**
- Modify: `src/components/hud/HUD.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Rewrite `src/components/hud/HUD.tsx`**

Replace the entire file:

```tsx
import { useRef, useState, useEffect, useCallback } from 'react'
import { Mic, Upload, Square } from 'lucide-react'
import type { AudioPhase } from '@/types/narrative'

interface HUDProps {
  isRunning: boolean
  bpm: number
  phase: AudioPhase
  activeScene: string
  onMicStart: () => void
  onFileUpload: (file: File) => void
  onStop: () => void
}

export function HUD({ isRunning, bpm, phase, activeScene, onMicStart, onFileUpload, onStop }: HUDProps) {
  const fileInputRef  = useRef<HTMLInputElement>(null)
  const [hovering, setHovering]   = useState(false)
  const [debug, setDebug]         = useState(false)
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // D key toggles debug overlay
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (e.key === 'd' || e.key === 'D') setDebug(v => !v)
      if ((e.key === 'Escape') && isRunning) onStop()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isRunning, onStop])

  const handleMouseEnter = useCallback(() => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
    setHovering(true)
  }, [])

  const handleMouseLeave = useCallback(() => {
    hoverTimerRef.current = setTimeout(() => setHovering(false), 1200)
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) { onFileUpload(file); e.target.value = '' }
  }

  // ── Start screen ────────────────────────────────────────────────────────────
  if (!isRunning) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 pointer-events-none">
        <div className="pointer-events-auto flex flex-col items-center gap-6">
          {/* Wordmark */}
          <span
            className="font-mono text-sm font-semibold tracking-[0.35em] uppercase select-none"
            style={{ color: 'rgba(255,255,255,0.18)' }}
          >
            VASUALA
          </span>

          {/* Input buttons */}
          <div className="flex items-center gap-5">
            <button
              onClick={onMicStart}
              className="group flex flex-col items-center gap-2.5 focus:outline-none"
            >
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 group-hover:scale-110"
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  boxShadow: '0 0 30px rgba(255,255,255,0.04)',
                }}
              >
                <Mic className="w-6 h-6 text-white/60 group-hover:text-white/90 transition-colors" />
              </div>
              <span className="text-[10px] font-mono tracking-widest text-white/25 uppercase group-hover:text-white/50 transition-colors">
                Microphone
              </span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="group flex flex-col items-center gap-2.5 focus:outline-none"
            >
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 group-hover:scale-110"
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  boxShadow: '0 0 30px rgba(255,255,255,0.04)',
                }}
              >
                <Upload className="w-6 h-6 text-white/60 group-hover:text-white/90 transition-colors" />
              </div>
              <span className="text-[10px] font-mono tracking-widest text-white/25 uppercase group-hover:text-white/50 transition-colors">
                Audio File
              </span>
            </button>
          </div>
        </div>
        <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleFileChange} />
      </div>
    )
  }

  // ── Running state ────────────────────────────────────────────────────────────
  // Pulsing animation duration tracks BPM
  const pulseDuration = `${Math.round(60000 / Math.max(bpm, 60))}ms`

  return (
    <>
      {/* Pulsing live dot — bottom left */}
      <div
        className="fixed bottom-5 left-5 z-50"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div className="relative flex items-center justify-center">
          {/* Outer glow ring */}
          <div
            className="absolute w-5 h-5 rounded-full opacity-30"
            style={{
              background: 'rgba(255,255,255,0.4)',
              animation: `ping ${pulseDuration} ease-out infinite`,
            }}
          />
          {/* Core dot */}
          <div
            className="w-2 h-2 rounded-full"
            style={{
              background: 'rgba(255,255,255,0.7)',
              boxShadow: '0 0 6px 2px rgba(255,255,255,0.3)',
            }}
          />
        </div>

        {/* Stop button — fades in on hover */}
        <button
          onClick={onStop}
          className="absolute -top-10 left-1/2 -translate-x-1/2 focus:outline-none transition-all duration-500"
          style={{
            opacity: hovering ? 1 : 0,
            pointerEvents: hovering ? 'auto' : 'none',
            transform: `translateX(-50%) translateY(${hovering ? 0 : 4}px)`,
          }}
          title="Stop (Escape)"
        >
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center"
            style={{
              background: 'rgba(0,0,0,0.7)',
              border: '1px solid rgba(255,255,255,0.12)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <Square className="w-3 h-3 text-white/60 fill-white/60" />
          </div>
        </button>
      </div>

      {/* Debug overlay — D key */}
      {debug && (
        <div
          className="fixed top-4 left-4 z-50 pointer-events-none font-mono text-[10px] tracking-wider"
          style={{ color: 'rgba(255,255,255,0.35)' }}
        >
          <div>{activeScene.toUpperCase()}</div>
          <div>{phase.toUpperCase()}</div>
          <div>{bpm} BPM</div>
        </div>
      )}

      <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleFileChange} />
    </>
  )
}
```

- [ ] **Step 2: Update `App.tsx` to use simplified HUD props**

The `HUD` component no longer accepts `config`, `onConfigChange`, `beatPhase`. Update the HUD usage in `App.tsx`:

```tsx
<HUD
  isRunning={isRunning}
  bpm={bpm}
  phase={narrative.phase}
  activeScene={config.scene}
  onMicStart={onMicStart}
  onFileUpload={onFileUpload}
  onStop={stop}
/>
```

Remove the wordmark `<div>` from `App.tsx` (the wordmark is now inside `HUD`'s start screen):
```tsx
// DELETE this block:
{/* Wordmark */}
<div className="absolute top-4 left-4 z-40 pointer-events-none select-none">
  <span ...>VASUALA</span>
</div>
```

- [ ] **Step 3: Add `ping` keyframe animation to CSS**

The pulsing dot uses Tailwind's `animate-ping` class pattern but with a custom duration via inline style. The `ping` keyframe is already defined in Tailwind's base styles. Verify by checking that `animate-ping` exists — if not, add the keyframe to the global CSS.

Check `src/index.css` or the main CSS file. If there's no `@keyframes ping`, add:

```css
@keyframes ping {
  75%, 100% { transform: scale(2); opacity: 0; }
}
```

If Tailwind is already providing `animate-ping`, the class is available and no extra CSS is needed. Use `animate-ping` as a Tailwind class instead of the inline animation style:

```tsx
// Replace the outer glow div's style with className:
<div className="absolute w-5 h-5 rounded-full opacity-30 animate-ping"
     style={{ background: 'rgba(255,255,255,0.4)', animationDuration: pulseDuration }} />
```

- [ ] **Step 4: Verify build and tests**

```bash
pnpm build && pnpm test
```

Expected: clean build, 11/11 pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/hud/HUD.tsx src/App.tsx
git commit -m "feat: minimal HUD — start screen + pulsing dot + hover stop + debug overlay"
```

---

## Self-Review

**Spec coverage:**

| Spec requirement | Task |
|-----------------|------|
| Start screen: mic + file, nothing else | Task 7 |
| Running: pulsing dot only | Task 7 |
| Hover → stop button | Task 7 |
| D key → debug overlay (scene, phase, bpm) | Task 7 |
| Autopilot always on | Task 1 |
| Background particle layer, opacity by phase | Task 6 |
| Opacity 0.08 sparse / 0.20 normal / 0.55 drop | Task 6 |
| Camera zoom in on tension | Task 5 |
| Camera snap out on release | Task 5 |
| Gentle side drift | Task 5 |
| MorphingEntity excluded from camera choreography | Task 5 |
| Kaleidoscope segment drift 60s | Task 2 |
| Plasma warp strength drift 25s | Task 3 |
| Wormhole rotation drift 12s | Task 4 |
| Tunnel band density drift 60s | Task 4 |
| `phase` in SceneProps | Task 1 |

**Type consistency check:**
- `AudioPhase` imported in `audio.ts` from `@/types/narrative` — same type used in `BackgroundParticles`, `HUD`, `useCameraChoreography`
- `BackgroundParticles` receives `bass/mid/high` individually (not `bands`) to keep its interface minimal
- `u_opacity` added to both `particles3d.frag.glsl` and `ParticleUniverse` uniforms (default 1.0) — consistent
- Drift uniform names `u_drift_slow/mid/fast` are unique per scene — no cross-contamination
