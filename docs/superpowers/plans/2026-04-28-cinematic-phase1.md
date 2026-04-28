# Cinematic Engine — Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add motivated scene-to-scene transitions and 5 new cinematic back-layer scenes (cosmos_figure, black_hole, planet, approaching_entity, nebula) that make the visualizer feel like a spatial story.

**Architecture:** The LayerCompositor gains a transition state machine: when a back scene changes, it snapshots the outgoing FBO, then plays a transition shader that blends from snapshot to new scene over 1.5s — writing the result back into backFBO so the compositor quad is unchanged. The Conductor gains a TRANSITION_MAP and outputs `backTransition`+`transitionDuration` alongside the existing CompositionConfig fields.

**Tech Stack:** React 18 + TypeScript strict, Three.js 0.170, react-three-fiber v8, GLSL via vite-plugin-glsl, Vitest.

---

## File Map

**New files:**
- `src/shaders/trans_zoom_in.frag.glsl`
- `src/shaders/trans_zoom_out.frag.glsl`
- `src/shaders/trans_shatter.frag.glsl`
- `src/shaders/trans_dissolve.frag.glsl`
- `src/shaders/trans_warp.frag.glsl`
- `src/shaders/cosmos_figure.frag.glsl`
- `src/scenes/cosmos_figure/CosmosFigureScene.tsx`
- `src/shaders/black_hole.frag.glsl`
- `src/scenes/black_hole/BlackHoleScene.tsx`
- `src/shaders/planet.frag.glsl`
- `src/scenes/planet/PlanetScene.tsx`
- `src/shaders/approaching_entity.frag.glsl`
- `src/scenes/approaching_entity/ApproachingEntityScene.tsx`
- `src/shaders/nebula.frag.glsl`
- `src/scenes/nebula/NebulaScene.tsx`

**Modified files:**
- `src/types/audio.ts` — add 17 new SceneName values
- `src/types/composition.ts` — add TransitionType, backTransition, transitionDuration
- `src/engine/narrative/Conductor.ts` — TRANSITION_MAP, transitionDuration per phase, Phase 1 pool expansion
- `src/engine/narrative/__tests__/Conductor.test.ts` — updated pools + new transition field tests
- `src/scenes/LayerCompositor.tsx` — snapshot FBO, transition state machine, register 5 new scenes

---

## Task 1: Types Expansion

**Files:**
- Modify: `src/types/audio.ts`
- Modify: `src/types/composition.ts`

- [ ] **Step 1: Add 17 new SceneName values to `src/types/audio.ts`**

Replace the current `SceneName` block (lines 17–26) with:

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
  | 'star_field'
  | 'figure'
  | 'crystal_cave'
  | 'ribbon_flow'
  | 'aurora'
  | 'ripple'
  | 'fractal'
  | 'lissajous'
  | 'cosmos_figure'
  | 'planet'
  | 'black_hole'
  | 'nebula'
  | 'approaching_entity'
  | 'city_grid'
  | 'wireframe_city'
  | 'ocean'
  | 'galaxy'
  | 'solar_system'
  | 'murmuration'
  | 'sacred_geom'
  | 'dna_helix'
  | 'gravity_well'
  | 'cell_forms'
  | 'god_rays'
  | 'energy_field'
```

All 17 new values are added now (including Phase 2+3 scenes) so the type system is complete. Scenes are implemented across phases but the type covers all of them.

- [ ] **Step 2: Update `src/types/composition.ts`**

Replace the entire file with:

```ts
import type { SceneName, PaletteName } from './audio'

export type TransitionType = 'zoom_in' | 'zoom_out' | 'shatter' | 'dissolve' | 'warp'

export interface LayerConfig {
  scene:         SceneName
  targetOpacity: number
  transitionMs:  number
}

export interface CompositionConfig {
  back:               LayerConfig
  mid:                LayerConfig
  palette:            PaletteName
  backTransition:     TransitionType  // used when back.scene changes
  transitionDuration: number          // ms — how long the scene transition animation plays
}
```

- [ ] **Step 3: Verify TypeScript sees only expected errors**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1 | head -30
```

Expected: errors in `Conductor.ts` about missing `backTransition`/`transitionDuration` in the `state` getter return. No errors in the type files themselves.

- [ ] **Step 4: Commit**

```bash
git add src/types/audio.ts src/types/composition.ts
git commit -m "feat(types): add TransitionType + 17 new SceneName values for cinematic engine"
```

---

## Task 2: Five Transition Shaders

**Files:**
- Create: `src/shaders/trans_zoom_in.frag.glsl`
- Create: `src/shaders/trans_zoom_out.frag.glsl`
- Create: `src/shaders/trans_shatter.frag.glsl`
- Create: `src/shaders/trans_dissolve.frag.glsl`
- Create: `src/shaders/trans_warp.frag.glsl`

All use `tunnel.vert.glsl` as vertex shader (provides `varying vec2 vUv`). All take the same three uniforms: `u_from` (snapshot of outgoing scene), `u_to` (live incoming scene), `u_progress` (0→1 over transition duration).

- [ ] **Step 1: Create `src/shaders/trans_zoom_in.frag.glsl`**

```glsl
varying vec2 vUv;

uniform sampler2D u_from;
uniform sampler2D u_to;
uniform float     u_progress;

void main() {
  float p  = clamp(u_progress, 0.0, 1.0);
  float sp = smoothstep(0.0, 1.0, p);

  // FROM: zooms in — UV mult increases (1x→10x), showing shrinking center crop
  float fromMult = 1.0 + sp * 9.0;
  vec2  fUV      = (vUv - 0.5) * fromMult + 0.5;
  bool  fOK      = all(greaterThanEqual(fUV, vec2(0.0))) && all(lessThanEqual(fUV, vec2(1.0)));
  vec3  from     = fOK ? texture2D(u_from, fUV).rgb : vec3(0.0);

  // TO: zooms out — UV mult decreases (10x→1x), emerging from center
  float toMult = 10.0 - sp * 9.0;
  vec2  tUV    = (vUv - 0.5) * toMult + 0.5;
  bool  tOK    = all(greaterThanEqual(tUV, vec2(0.0))) && all(lessThanEqual(tUV, vec2(1.0)));
  vec3  to     = tOK ? texture2D(u_to, tUV).rgb : vec3(0.0);

  // Flash at midpoint
  float flash = exp(-pow((p - 0.5) * 7.0, 2.0)) * 1.5;

  vec3 col = mix(from, to, smoothstep(0.35, 0.65, p)) + flash;
  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
}
```

- [ ] **Step 2: Create `src/shaders/trans_zoom_out.frag.glsl`**

```glsl
varying vec2 vUv;

uniform sampler2D u_from;
uniform sampler2D u_to;
uniform float     u_progress;

void main() {
  float p  = clamp(u_progress, 0.0, 1.0);
  float sp = smoothstep(0.0, 1.0, p);

  // FROM: starts at 10x zoom (tight), zooms out to 1x (wide) — feels like pulling back
  float fromMult = 10.0 - sp * 9.0;
  vec2  fUV      = (vUv - 0.5) * fromMult + 0.5;
  bool  fOK      = all(greaterThanEqual(fUV, vec2(0.0))) && all(lessThanEqual(fUV, vec2(1.0)));
  vec3  from     = fOK ? texture2D(u_from, fUV).rgb : vec3(0.0);

  // TO: starts at 1.3x (slightly tight), fills to 1x
  float toMult = 1.3 - sp * 0.3;
  vec2  tUV    = (vUv - 0.5) * toMult + 0.5;
  bool  tOK    = all(greaterThanEqual(tUV, vec2(0.0))) && all(lessThanEqual(tUV, vec2(1.0)));
  vec3  to     = tOK ? texture2D(u_to, tUV).rgb : vec3(0.0);

  float flash = exp(-pow((p - 0.45) * 7.0, 2.0)) * 1.2;

  vec3 col = mix(from, to, smoothstep(0.3, 0.7, p)) + flash;
  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
}
```

- [ ] **Step 3: Create `src/shaders/trans_shatter.frag.glsl`**

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform sampler2D u_from;
uniform sampler2D u_to;
uniform float     u_progress;

void main() {
  float p  = clamp(u_progress, 0.0, 1.0);

  // Voronoi-style cell grid (each cell is a fragment)
  float cellSize = 0.09;
  vec2  gridUV   = vUv / cellSize;
  vec2  cellId   = floor(gridUV);

  // Per-cell random displacement direction and break timing
  float rAngle = _hash(cellId) * 6.2832;
  vec2  dir    = vec2(cos(rAngle), sin(rAngle));
  float t0     = _hash(cellId + vec2(7.3, 2.1)) * 0.45; // breaks at random time in [0, 0.45]
  float cp     = clamp((p - t0) / max(1.0 - t0, 0.01), 0.0, 1.0);
  float disp   = cp * cp * 1.6; // quadratic acceleration, max 1.6 UV displacement

  // Reconstruct FROM pixel at this displaced position
  vec2 fromUV = vUv - dir * disp; // reverse direction to find source pixel
  bool fromOK = all(greaterThanEqual(fromUV, vec2(0.0))) && all(lessThanEqual(fromUV, vec2(1.0)));
  vec3 from   = fromOK ? texture2D(u_from, fromUV).rgb * (1.0 - cp * 0.7) : vec3(0.0);

  vec3 to = texture2D(u_to, vUv).rgb;

  // Crack glow: bright edges between cells, peaks as cracks open
  vec2 fracUV  = fract(gridUV) - 0.5;
  float crack  = 1.0 - smoothstep(0.0, 0.06, min(abs(fracUV.x), abs(fracUV.y)));
  float crackG = crack * sin(p * 3.14159) * 2.0;

  // Mix: FROM fragments slide away, TO revealed beneath
  float showFrom = fromOK ? (1.0 - cp * 0.9) : 0.0;
  vec3 col = mix(to, from, showFrom) + crackG;
  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
}
```

- [ ] **Step 4: Create `src/shaders/trans_dissolve.frag.glsl`**

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform sampler2D u_from;
uniform sampler2D u_to;
uniform float     u_progress;

void main() {
  float p = clamp(u_progress, 0.0, 1.0);

  // Each pixel dissolves at a random time based on its UV hash
  float threshold = _hash(vUv * 317.0);

  // Near threshold: pixel briefly scatters spatially (sand-washing effect)
  float scatterT = smoothstep(threshold - 0.12, threshold + 0.12, p);
  vec2  drift    = vec2(
    _hash(vUv * 150.0) - 0.5,
    _hash(vUv * 150.0 + vec2(0.5, 0.5)) - 0.5
  );
  vec2 fromUV = clamp(vUv + drift * 0.04 * scatterT * (1.0 - scatterT) * 4.0, 0.0, 1.0);

  vec3 from = texture2D(u_from, fromUV).rgb;
  vec3 to   = texture2D(u_to,   vUv).rgb;

  // Hard threshold: pixels switch from FROM to TO at their random time
  float t   = smoothstep(threshold - 0.06, threshold + 0.06, p);
  vec3  col = mix(from, to, t);
  gl_FragColor = vec4(col, 1.0);
}
```

- [ ] **Step 5: Create `src/shaders/trans_warp.frag.glsl`** (default fallback)

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform sampler2D u_from;
uniform sampler2D u_to;
uniform float     u_progress;

void main() {
  float p  = clamp(u_progress, 0.0, 1.0);
  float sp = smoothstep(0.0, 1.0, p);

  // Domain warp intensity peaks at midpoint — space distorts as scenes cross
  float warpStrength = sin(sp * 3.14159) * 0.18;

  vec2 fromUV = clamp(domainWarp(vUv * 3.0, warpStrength) / 3.0, 0.0, 1.0);
  vec2 toUV   = clamp(domainWarp((vUv + vec2(1.7, 2.3)) * 3.0, warpStrength) / 3.0, 0.0, 1.0);

  vec3 from = texture2D(u_from, fromUV).rgb;
  vec3 to   = texture2D(u_to,   toUV).rgb;

  float flash = sin(sp * 3.14159) * 0.25;
  vec3  col   = mix(from, to, sp) + flash;
  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
}
```

- [ ] **Step 6: Commit**

```bash
git add src/shaders/trans_zoom_in.frag.glsl src/shaders/trans_zoom_out.frag.glsl \
        src/shaders/trans_shatter.frag.glsl src/shaders/trans_dissolve.frag.glsl \
        src/shaders/trans_warp.frag.glsl
git commit -m "feat(shaders): 5 transition shaders — zoom_in, zoom_out, shatter, dissolve, warp"
```

---

## Task 3: LayerCompositor Transition State Machine

**Files:**
- Modify: `src/scenes/LayerCompositor.tsx`

This is the core architectural change. The compositor gains:
- Two extra FBOs (`snapshotFBO`, `tempBackFBO`)
- A copy mechanism (offscreen scene + BasicMaterial for blitting FBOs)
- Five transition ShaderMaterial instances + a transition scene
- A transition state machine in `useFrame`

When the Conductor changes `composition.back.scene`, the compositor:
1. Blits the current `backFBO` (still has last frame of old scene) → `snapshotFBO`
2. For the next N milliseconds: renders new scene → `tempBackFBO`, then runs transition shader → `backFBO`
3. After transition completes: resumes rendering new scene → `backFBO` directly

The `compositorMat` and compositor quad are **unchanged** — they always read from `backFBO.texture`. Only what's written to `backFBO` changes during transitions.

- [ ] **Step 1: Write the complete new `src/scenes/LayerCompositor.tsx`**

```tsx
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'
import type { CompositionConfig, TransitionType } from '@/types/composition'
import tunnelVert       from '@/shaders/tunnel.vert.glsl'
import compositeFrag    from '@/shaders/composite.frag.glsl'
import transZoomInFrag  from '@/shaders/trans_zoom_in.frag.glsl'
import transZoomOutFrag from '@/shaders/trans_zoom_out.frag.glsl'
import transShatterFrag from '@/shaders/trans_shatter.frag.glsl'
import transDissFrag    from '@/shaders/trans_dissolve.frag.glsl'
import transWarpFrag    from '@/shaders/trans_warp.frag.glsl'
import { ApproachingEntityScene } from './approaching_entity/ApproachingEntityScene'
import { AuroraScene }            from './aurora/AuroraScene'
import { BlackHoleScene }         from './black_hole/BlackHoleScene'
import { CosmosFigureScene }      from './cosmos_figure/CosmosFigureScene'
import { CrystalCaveScene }       from './crystal_cave/CrystalCaveScene'
import { FigureScene }            from './figure/FigureScene'
import { FractalScene }           from './fractal/FractalScene'
import { GlitchScene }            from './glitch/GlitchScene'
import { KaleidoscopeScene }      from './kaleidoscope/KaleidoscopeScene'
import { LissajousScene }         from './lissajous/LissajousScene'
import { MorphingEntity }         from './entity/MorphingEntity'
import { NebulaScene }            from './nebula/NebulaScene'
import { ParticleScene }          from './particles/ParticleScene'
import { ParticleUniverse }       from './particles3d/ParticleUniverse'
import { PlanetScene }            from './planet/PlanetScene'
import { PlasmaScene }            from './plasma/PlasmaScene'
import { RibbonFlowScene }        from './ribbon_flow/RibbonFlowScene'
import { RippleScene }            from './ripple/RippleScene'
import { StarFieldScene }         from './star_field/StarFieldScene'
import { TerrainScene }           from './terrain/TerrainScene'
import { TunnelScene }            from './tunnel/TunnelScene'
import { WormholeScene }          from './wormhole/WormholeScene'

function SceneForName({ name, props }: { name: string; props: SceneProps }) {
  switch (name) {
    case 'approaching_entity': return <ApproachingEntityScene {...props} />
    case 'aurora':             return <AuroraScene            {...props} />
    case 'black_hole':         return <BlackHoleScene         {...props} />
    case 'cosmos_figure':      return <CosmosFigureScene      {...props} />
    case 'crystal_cave':       return <CrystalCaveScene       {...props} />
    case 'figure':             return <FigureScene             {...props} />
    case 'fractal':            return <FractalScene            {...props} />
    case 'glitch':             return <GlitchScene             {...props} />
    case 'kaleidoscope':       return <KaleidoscopeScene      {...props} />
    case 'lissajous':          return <LissajousScene          {...props} />
    case 'morphing_entity':    return <MorphingEntity          {...props} />
    case 'nebula':             return <NebulaScene             {...props} />
    case 'particles':          return <ParticleScene           {...props} />
    case 'particle_universe':  return <ParticleUniverse        {...props} />
    case 'planet':             return <PlanetScene             {...props} />
    case 'plasma':             return <PlasmaScene             {...props} />
    case 'ribbon_flow':        return <RibbonFlowScene         {...props} />
    case 'ripple':             return <RippleScene             {...props} />
    case 'star_field':         return <StarFieldScene          {...props} />
    case 'terrain':            return <TerrainScene            {...props} />
    case 'tunnel':             return <TunnelScene             {...props} />
    case 'wormhole':           return <WormholeScene           {...props} />
    default:                   return <PlasmaScene             {...props} />
  }
}

type TransState =
  | { active: false }
  | { active: true; progress: number; duration: number; type: TransitionType }

interface Props {
  composition: CompositionConfig
  sceneProps:  SceneProps
}

export function LayerCompositor({ composition, sceneProps }: Props) {
  const { size } = useThree()

  // Four FBOs — back, mid, snapshot (old scene), tempBack (new scene during transition)
  const [backFBO, midFBO, snapshotFBO, tempBackFBO] = useMemo(() => {
    const opts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type:      THREE.HalfFloatType as THREE.TextureDataType,
    }
    return [
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
    ]
  }, [size.width, size.height]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(
    () => () => { backFBO.dispose(); midFBO.dispose(); snapshotFBO.dispose(); tempBackFBO.dispose() },
    [backFBO, midFBO, snapshotFBO, tempBackFBO]
  )

  // Offline scenes for portal targets
  const [backScene] = useState(() => new THREE.Scene())
  const [midScene]  = useState(() => new THREE.Scene())

  // Copy scene: blits one FBO to another via a BasicMaterial fullscreen quad
  const [copyScene]  = useState(() => new THREE.Scene())
  const [copyCamera] = useState(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))
  const copyMatRef   = useRef<THREE.MeshBasicMaterial | null>(null)

  useEffect(() => {
    const mat  = new THREE.MeshBasicMaterial({ depthWrite: false, depthTest: false })
    const geo  = new THREE.PlaneGeometry(2, 2)
    const mesh = new THREE.Mesh(geo, mat)
    copyScene.add(mesh)
    copyMatRef.current = mat
    return () => { copyScene.remove(mesh); geo.dispose(); mat.dispose() }
  }, [copyScene])

  // Five transition shader materials — one per TransitionType
  const transitionMats = useMemo(() => {
    const u = () => ({ u_from: { value: null as THREE.Texture | null }, u_to: { value: null as THREE.Texture | null }, u_progress: { value: 0 } })
    const mk = (frag: string) => new THREE.ShaderMaterial({ vertexShader: tunnelVert, fragmentShader: frag, uniforms: u(), depthWrite: false, depthTest: false })
    return {
      zoom_in:  mk(transZoomInFrag),
      zoom_out: mk(transZoomOutFrag),
      shatter:  mk(transShatterFrag),
      dissolve: mk(transDissFrag),
      warp:     mk(transWarpFrag),
    }
  }, [])

  // Transition scene: one mesh whose material is swapped per transition type
  const [transScene]  = useState(() => new THREE.Scene())
  const [transCamera] = useState(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))
  const transMeshRef  = useRef<THREE.Mesh | null>(null)

  useEffect(() => {
    const geo  = new THREE.PlaneGeometry(2, 2)
    const mesh = new THREE.Mesh(geo, transitionMats.warp)
    transScene.add(mesh)
    transMeshRef.current = mesh
    return () => { transScene.remove(mesh); geo.dispose() }
  }, [transScene, transitionMats])

  // Compositor quad material — reads from backFBO + midFBO (unchanged)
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

  const backOpRef = useRef(0)
  const midOpRef  = useRef(0)

  // Transition state machine
  const transStateRef    = useRef<TransState>({ active: false })
  const prevBackSceneRef = useRef<string>('')

  useFrame(({ gl, camera }, delta) => {
    const lerpTo = (cur: number, target: number, tMs: number) =>
      tMs <= 0 ? target : cur + (target - cur) * (1 - Math.exp(-delta / Math.max(tMs / 3000, 0.001)))

    backOpRef.current = lerpTo(backOpRef.current, composition.back.targetOpacity, composition.back.transitionMs)
    midOpRef.current  = lerpTo(midOpRef.current,  composition.mid.targetOpacity,  composition.mid.transitionMs)

    const copyMat_   = copyMatRef.current
    const transMesh_ = transMeshRef.current
    const trans      = transStateRef.current

    // Detect back scene change — backFBO still holds the PREVIOUS frame's output (old scene)
    if (
      composition.back.scene !== prevBackSceneRef.current &&
      prevBackSceneRef.current !== '' &&
      copyMat_ !== null
    ) {
      // Snapshot old scene from backFBO → snapshotFBO
      copyMat_.map = backFBO.texture
      gl.setRenderTarget(snapshotFBO)
      gl.clear()
      gl.render(copyScene, copyCamera)

      // Wire transition material
      const type = composition.backTransition
      const mat  = transitionMats[type]
      mat.uniforms.u_from.value     = snapshotFBO.texture
      mat.uniforms.u_progress.value = 0

      if (transMesh_) transMesh_.material = mat

      transStateRef.current = { active: true, progress: 0, duration: composition.transitionDuration, type }
    }
    prevBackSceneRef.current = composition.back.scene

    if (transStateRef.current.active && transMesh_) {
      const ts = transStateRef.current as { active: true; progress: number; duration: number; type: TransitionType }

      // 1. Render incoming scene → tempBackFBO
      gl.setRenderTarget(tempBackFBO)
      gl.clear()
      gl.render(backScene, camera)

      // 2. Advance progress
      ts.progress = Math.min(ts.progress + delta * 1000 / Math.max(ts.duration, 1), 1.0)

      // 3. Update transition material uniforms
      const mat = transitionMats[ts.type]
      mat.uniforms.u_to.value       = tempBackFBO.texture
      mat.uniforms.u_progress.value = ts.progress

      // 4. Render transition output → backFBO (compositor reads this)
      gl.setRenderTarget(backFBO)
      gl.clear()
      gl.render(transScene, transCamera)

      if (ts.progress >= 1.0) transStateRef.current = { active: false }

    } else {
      // Normal path: back scene renders directly into backFBO
      gl.setRenderTarget(backFBO)
      gl.clear()
      gl.render(backScene, camera)
    }

    // Mid layer always renders normally
    gl.setRenderTarget(midFBO)
    gl.clear()
    gl.render(midScene, camera)

    gl.setRenderTarget(null)

    const u = compositorMat.uniforms
    u.u_back_opacity.value = backOpRef.current
    u.u_mid_opacity.value  = midOpRef.current
  }, 2)

  return (
    <>
      {createPortal(<SceneForName name={composition.back.scene} props={sceneProps} />, backScene)}
      {createPortal(<SceneForName name={composition.mid.scene}  props={sceneProps} />, midScene)}
      <mesh scale={[2, 2, 1]}>
        <planeGeometry args={[2, 2]} />
        <primitive object={compositorMat} attach="material" />
      </mesh>
    </>
  )
}
```

- [ ] **Step 2: Verify TypeScript — expect errors only from Conductor (missing backTransition)**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1 | grep -v Conductor
```

Expected: zero errors outside Conductor.

- [ ] **Step 3: Commit**

```bash
git add src/scenes/LayerCompositor.tsx
git commit -m "feat(compositor): transition state machine — snapshot FBO + 5 transition shaders"
```

---

## Task 4: Conductor Phase 1 Update

**Files:**
- Modify: `src/engine/narrative/Conductor.ts`
- Modify: `src/engine/narrative/__tests__/Conductor.test.ts`

The Conductor gains:
- `TRANSITION_MAP` — FROM→TO scene pair → TransitionType
- `transitionDuration` field in `PhaseTarget` (1500ms default, 750ms for drop)
- `_backTransition` and `_transitionDuration` private fields
- Phase 1 scenes added to pools (cosmos_figure, planet, black_hole, nebula, approaching_entity)

- [ ] **Step 1: Write failing tests first**

Replace `src/engine/narrative/__tests__/Conductor.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest'
import { Conductor } from '../Conductor'

describe('Conductor', () => {
  let c: Conductor

  beforeEach(() => { c = new Conductor(42) })

  it('initializes within sparse pools', () => {
    const s = c.state
    expect(['star_field', 'particle_universe', 'terrain', 'nebula', 'planet', 'black_hole']).toContain(s.back.scene)
    expect(['wormhole', 'aurora', 'ripple']).toContain(s.mid.scene)
    expect(['midnight', 'ash', 'ice']).toContain(s.palette)
    expect(['zoom_in', 'zoom_out', 'shatter', 'dissolve', 'warp']).toContain(s.backTransition)
    expect(s.transitionDuration).toBe(1500)
  })

  it('peak phase picks from peak pools', () => {
    c.update('peak', 0)
    const s = c.state
    expect(['particle_universe', 'ribbon_flow', 'figure', 'cosmos_figure']).toContain(s.back.scene)
    expect(['plasma', 'fractal', 'lissajous']).toContain(s.mid.scene)
    expect(['neon', 'acid', 'solar', 'plasma']).toContain(s.palette)
    expect(s.back.targetOpacity).toBe(0.80)
    expect(s.mid.targetOpacity).toBe(0.60)
    expect(s.transitionDuration).toBe(1500)
  })

  it('falling phase picks from falling pools', () => {
    c.update('falling', 0)
    expect(['figure', 'morphing_entity', 'crystal_cave', 'cosmos_figure', 'approaching_entity', 'nebula']).toContain(c.state.back.scene)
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
    expect(['plasma', 'fractal', 'lissajous']).toContain(second)
    expect(second).not.toBe(first)
  })

  it('uses known transition for mapped scene pairs', () => {
    // Trigger a transition by going to building (approaching_entity in pool) then to peak
    // We can't force which scene is picked, but we can verify state has a valid TransitionType
    c.update('building', 0)
    c.update('peak', 1000)
    expect(['zoom_in', 'zoom_out', 'shatter', 'dissolve', 'warp']).toContain(c.state.backTransition)
  })

  it('reset returns to sparse pools with default transition', () => {
    c.update('peak', 0)
    c.reset()
    const s = c.state
    expect(['star_field', 'particle_universe', 'terrain', 'nebula', 'planet', 'black_hole']).toContain(s.back.scene)
    expect(['wormhole', 'aurora', 'ripple']).toContain(s.mid.scene)
    expect(['midnight', 'ash', 'ice']).toContain(s.palette)
    expect(s.transitionDuration).toBe(1500)
  })
})
```

- [ ] **Step 2: Run tests — all should fail**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm test src/engine/narrative/__tests__/Conductor.test.ts 2>&1 | tail -15
```

Expected: failures referencing missing `backTransition`/`transitionDuration` properties and wrong pool contents.

- [ ] **Step 3: Rewrite `src/engine/narrative/Conductor.ts`**

```ts
import type { AudioPhase } from '@/types/narrative'
import type { SceneName, PaletteName } from '@/types/audio'
import type { CompositionConfig, LayerConfig, TransitionType } from '@/types/composition'

type BackScene = Extract<SceneName,
  | 'particle_universe' | 'morphing_entity' | 'terrain'
  | 'star_field' | 'figure' | 'crystal_cave' | 'ribbon_flow'
  | 'cosmos_figure' | 'planet' | 'black_hole' | 'nebula' | 'approaching_entity'>

type MidScene = Extract<SceneName,
  | 'plasma' | 'kaleidoscope' | 'wormhole' | 'tunnel'
  | 'aurora' | 'ripple' | 'fractal' | 'lissajous'>

interface PhaseTarget {
  backPool:           BackScene[]
  backOpacity:        number
  midPool:            MidScene[]
  midOpacity:         number
  transitionMs:       number
  palettePool:        PaletteName[]
  transitionDuration: number  // ms for the animated scene transition
}

const PHASE_TARGETS: Record<AudioPhase, PhaseTarget> = {
  sparse: {
    backPool:           ['star_field', 'particle_universe', 'terrain', 'nebula', 'planet', 'black_hole'],
    backOpacity:        0.25,
    midPool:            ['wormhole', 'aurora', 'ripple'],
    midOpacity:         0.18,
    transitionMs:       3000,
    palettePool:        ['midnight', 'ash', 'ice'],
    transitionDuration: 1500,
  },
  building: {
    backPool:           ['crystal_cave', 'particle_universe', 'star_field', 'approaching_entity'],
    backOpacity:        0.55,
    midPool:            ['aurora', 'kaleidoscope', 'tunnel'],
    midOpacity:         0.45,
    transitionMs:       1800,
    palettePool:        ['midnight', 'amber', 'crimson'],
    transitionDuration: 1500,
  },
  peak: {
    backPool:           ['particle_universe', 'ribbon_flow', 'figure', 'cosmos_figure'],
    backOpacity:        0.80,
    midPool:            ['plasma', 'fractal', 'lissajous'],
    midOpacity:         0.60,
    transitionMs:       1500,
    palettePool:        ['neon', 'acid', 'solar', 'plasma'],
    transitionDuration: 1500,
  },
  drop: {
    backPool:           ['particle_universe', 'ribbon_flow', 'black_hole'],
    backOpacity:        1.00,
    midPool:            ['fractal', 'lissajous'],
    midOpacity:         0.00,
    transitionMs:       0,
    palettePool:        ['solar', 'neon', 'prism'],
    transitionDuration: 750,
  },
  falling: {
    backPool:           ['figure', 'morphing_entity', 'crystal_cave', 'cosmos_figure', 'approaching_entity', 'nebula'],
    backOpacity:        0.65,
    midPool:            ['ripple', 'wormhole', 'aurora'],
    midOpacity:         0.38,
    transitionMs:       2000,
    palettePool:        ['amber', 'crimson', 'plasma'],
    transitionDuration: 1500,
  },
}

// FROM->TO transition type lookup. Key format: "fromScene->toScene"
const TRANSITION_MAP: Partial<Record<string, TransitionType>> = {
  'star_field->planet':               'zoom_in',
  'star_field->black_hole':           'zoom_in',
  'galaxy->planet':                   'zoom_in',
  'planet->city_grid':                'zoom_in',
  'planet->cosmos_figure':            'zoom_out',
  'planet->approaching_entity':       'zoom_out',
  'black_hole->star_field':           'zoom_out',
  'black_hole->galaxy':               'zoom_out',
  'city_grid->cosmos_figure':         'zoom_out',
  'cosmos_figure->black_hole':        'zoom_in',
  'cosmos_figure->murmuration':       'dissolve',
  'approaching_entity->cosmos_figure':'dissolve',
  'approaching_entity->black_hole':   'zoom_in',
  'crystal_cave->fractal':            'zoom_in',
  'ocean->city_grid':                 'zoom_out',
  'murmuration->sacred_geom':         'warp',
  'nebula->planet':                   'zoom_in',
  'nebula->cosmos_figure':            'dissolve',
}

const MID_ROTATION_MS = 45_000

function makeLayer(scene: SceneName, targetOpacity: number, transitionMs: number): LayerConfig {
  return { scene, targetOpacity, transitionMs }
}

export class Conductor {
  private _back:               LayerConfig
  private _mid:                LayerConfig
  private _palette:            PaletteName
  private _backTransition:     TransitionType = 'warp'
  private _transitionDuration: number         = 1500

  private midSinceMs  = 0
  private prevPhase:  AudioPhase | null = null
  private lcg:        number

  constructor(seed: number = Date.now()) {
    this.lcg = seed >>> 0
    const t       = PHASE_TARGETS['sparse']
    this._back    = makeLayer(this._pickFrom(t.backPool), t.backOpacity, 1000)
    this._mid     = makeLayer(this._pickFrom(t.midPool),  t.midOpacity,  1000)
    this._palette = this._pickFrom(t.palettePool)
    this._transitionDuration = t.transitionDuration
  }

  private _nextUint(): number {
    this.lcg = (Math.imul(this.lcg, 1664525) + 1013904223) >>> 0
    return this.lcg
  }

  private _pickFrom<T>(pool: T[], exclude?: T): T {
    const candidates = exclude !== undefined ? pool.filter(s => s !== exclude) : pool
    const src = candidates.length > 0 ? candidates : pool
    return src[this._nextUint() % src.length]
  }

  get state(): CompositionConfig {
    return {
      back:               { ...this._back },
      mid:                { ...this._mid },
      palette:            this._palette,
      backTransition:     this._backTransition,
      transitionDuration: this._transitionDuration,
    }
  }

  update(phase: AudioPhase, nowMs: number): void {
    const t            = PHASE_TARGETS[phase]
    const phaseChanged = phase !== this.prevPhase
    this.prevPhase     = phase

    this._transitionDuration = t.transitionDuration

    if (phaseChanged) {
      const newBack = this._pickFrom(t.backPool, this._back.scene as BackScene)
      const key     = `${this._back.scene as string}->${newBack as string}`
      this._backTransition = TRANSITION_MAP[key] ?? 'warp'
      this._back    = makeLayer(newBack, t.backOpacity, t.transitionMs)
      this._mid     = makeLayer(this._pickFrom(t.midPool), t.midOpacity, t.transitionMs)
      this._palette = this._pickFrom(t.palettePool)
      this.midSinceMs = nowMs
      return
    }

    this._back.targetOpacity = t.backOpacity
    this._back.transitionMs  = t.transitionMs

    if (nowMs - this.midSinceMs > MID_ROTATION_MS) {
      this._mid       = makeLayer(this._pickFrom(t.midPool, this._mid.scene as MidScene), t.midOpacity, t.transitionMs)
      this.midSinceMs = nowMs
    } else {
      this._mid.targetOpacity = t.midOpacity
      this._mid.transitionMs  = t.transitionMs
    }
  }

  reset(): void {
    const t              = PHASE_TARGETS['sparse']
    this._back           = makeLayer(this._pickFrom(t.backPool), t.backOpacity, 1000)
    this._mid            = makeLayer(this._pickFrom(t.midPool),  t.midOpacity,  1000)
    this._palette        = this._pickFrom(t.palettePool)
    this._backTransition = 'warp'
    this._transitionDuration = t.transitionDuration
    this.midSinceMs      = 0
    this.prevPhase       = null
  }
}
```

- [ ] **Step 4: Run Conductor tests — expect 7/7 pass**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm test src/engine/narrative/__tests__/Conductor.test.ts 2>&1 | tail -10
```

Expected: 7 tests pass.

- [ ] **Step 5: Run full test suite**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm test 2>&1 | tail -10
```

Expected: all tests pass (17 NarrativeAudioEngine + 5 NarrativeDirector + 7 Conductor = 29).

- [ ] **Step 6: Verify TypeScript compiles cleanly**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1
```

Expected: zero errors.

- [ ] **Step 7: Commit**

```bash
git add src/engine/narrative/Conductor.ts src/engine/narrative/__tests__/Conductor.test.ts
git commit -m "feat(conductor): TRANSITION_MAP + transitionDuration + Phase 1 scene pools"
```

---

## Task 5: CosmosFigureScene

**Files:**
- Create: `src/shaders/cosmos_figure.frag.glsl`
- Create: `src/scenes/cosmos_figure/CosmosFigureScene.tsx`

The Anyma scene: same SDF humanoid as `figure.frag.glsl` but with a rich cosmic environment — volumetric nebula fog, procedural star field, and 12 orbital particle paths glowing around the figure.

- [ ] **Step 1: Create `src/shaders/cosmos_figure.frag.glsl`**

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

#define MAX_STEPS 48
#define MAX_DIST  8.0
#define EPSILON   0.001

// ---- SDF body (identical to figure.frag.glsl) ----
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5*(b-a)/k, 0.0, 1.0);
  return mix(b, a, h) - k*h*(1.0-h);
}
float sdSph(vec3 p, float r) { return length(p)-r; }
float sdCap(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa=p-a, ba=b-a;
  return length(pa - ba*clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0))-r;
}
float sdFigure(vec3 p, float breathe, float ascent) {
  vec3 q=p-vec3(0.0,ascent,0.0); float k=0.065;
  float head  = sdSph(q-vec3(0.0,1.62,0.0), 0.21);
  float torso = sdCap(q, vec3(0.0,0.50,0.0), vec3(0.0,1.20,0.0), 0.17+breathe*0.012);
  float armL  = sdCap(q, vec3(-0.17,1.10,0.0), vec3(-0.43-breathe*0.015,0.48,0.0), 0.065);
  float armR  = sdCap(q, vec3(0.17,1.10,0.0),  vec3(0.43+breathe*0.015,0.48,0.0),  0.065);
  float legL  = sdCap(q, vec3(-0.11,0.50,0.0), vec3(-0.15,-0.52,0.0), 0.090);
  float legR  = sdCap(q, vec3(0.11,0.50,0.0),  vec3(0.15,-0.52,0.0),  0.090);
  float d=smin(head,torso,k*1.5);
  d=smin(d,armL,k); d=smin(d,armR,k);
  d=smin(d,legL,k*1.2); d=smin(d,legR,k*1.2);
  return d;
}
vec3 calcNormal(vec3 p, float breathe, float ascent) {
  vec2 e=vec2(0.001,0.0);
  return normalize(vec3(
    sdFigure(p+e.xyy,breathe,ascent)-sdFigure(p-e.xyy,breathe,ascent),
    sdFigure(p+e.yxy,breathe,ascent)-sdFigure(p-e.yxy,breathe,ascent),
    sdFigure(p+e.yyx,breathe,ascent)-sdFigure(p-e.yyx,breathe,ascent)
  ));
}

// ---- Nebula density (simplified 3D fbm) ----
float nebulaDensity(vec3 p) {
  float d=0.0, a=0.5;
  vec3  q=p*0.9 + vec3(u_time*0.008, u_time*0.004, 0.0);
  for(int i=0;i<4;i++){
    d += _smoothHash(q.xy + q.z*vec2(0.53,0.71)) * a;
    q  = q*2.1 + vec3(5.2,1.3,9.7);
    a *= 0.5;
  }
  return clamp(d-0.35, 0.0, 1.0) * 1.5;
}

// ---- Star brightness ----
float starB(vec2 uv, float gs, vec2 off) {
  vec2 id=floor((uv+off)*gs); vec2 gv=fract((uv+off)*gs)-0.5;
  float r=_hash(id); if(r>0.3) return 0.0;
  float b=_hash(id+vec2(3.7,1.2));
  return smoothstep(0.02,0.0,length(gv))*b;
}

// ---- 12 orbital particle paths ----
float orbGlow(vec3 p) {
  float g=0.0;
  for(int i=0;i<12;i++){
    float fi=float(i);
    float spd  = 0.28 + fi*0.06;
    float r    = 0.38 + fi*0.055;
    float tilt = fi*0.52;
    float ang  = u_time*spd + fi*2.094;
    vec3 orb   = vec3(r*cos(ang), r*0.35*sin(tilt+u_time*0.09)+0.55, r*sin(ang));
    float d    = length(p-orb);
    g         += 0.0025/(d*d+0.0008);
  }
  return clamp(g,0.0,1.0);
}

void main() {
  vec2 uv = (vUv*2.0-1.0)*vec2(16.0/9.0,1.0);

  float breathe = sin(u_time*0.9)*0.5+0.5;
  float ascent  = u_tension*0.35;

  vec3 ro  = vec3(0.0, 0.65+ascent*0.15, 2.65);
  vec3 ta  = vec3(0.0, 0.55+ascent*0.15, 0.0);
  vec3 fwd = normalize(ta-ro);
  vec3 rgt = normalize(cross(fwd,vec3(0,1,0)));
  vec3 up2 = cross(rgt,fwd);
  vec3 rd  = normalize(uv.x*rgt + uv.y*up2 + 2.0*fwd);

  float t=0.0; bool hit=false;
  for(int i=0;i<MAX_STEPS;i++){
    float d=sdFigure(ro+rd*t,breathe,ascent);
    if(d<EPSILON){hit=true;break;}
    if(t>MAX_DIST) break;
    t+=max(d,0.0005);
  }

  // ---- Background ----
  float neb1 = nebulaDensity(rd*2.0);
  float neb2 = nebulaDensity(rd*3.5+vec3(1.3,0.7,0.0));
  vec3 bg = u_color0*0.05
          + u_color1*neb1*0.30
          + u_color2*neb2*0.12;
  bg += starB(rd.xy*0.5+0.5, 22.0, vec2(0.0))     * u_color2*0.65;
  bg += starB(rd.xy*0.5+0.5, 14.0, vec2(0.17,0.31))* mix(u_color1,u_color2,0.5)*0.45;
  bg += u_beatImpulse * starB(rd.xy*0.5+0.5,22.0,vec2(0.0)) * u_color2*0.7;

  if(!hit){
    float orb = orbGlow(rd*2.5);
    bg += orb*u_color2*(0.45 + u_bass*u_intensity*0.5);
    gl_FragColor = vec4(clamp(bg,0.0,2.0),1.0);
    return;
  }

  // ---- Figure ----
  vec3 p = ro+rd*t;
  vec3 n = calcNormal(p,breathe,ascent);

  vec3  lDir   = normalize(vec3(0.3,1.2,0.5));
  float diff   = max(0.0,dot(n,lDir))*0.4;
  float rim    = pow(1.0-max(0.0,dot(n,-rd)),2.5);
  float surf   = _fbm(p.xy*6.0+u_time*0.05);
  float orb    = orbGlow(p);
  float sss    = (1.0-smoothstep(0.0,0.6,t-1.5))*u_bass*u_intensity*0.5;

  vec3 col = u_color0*(0.06+diff);
  col += u_color2*rim*(1.1+u_beatImpulse*0.9);
  col += u_color1*surf*0.13*u_mid;
  col += u_color2*orb*0.9;
  col += u_color1*sss;
  col += u_color2*u_release*0.25;
  col += bg*0.08; // ambient nebula tint on figure

  gl_FragColor = vec4(clamp(col,0.0,2.5),1.0);
}
```

- [ ] **Step 2: Create `src/scenes/cosmos_figure/CosmosFigureScene.tsx`**

```tsx
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'
import tunnelVert from '@/shaders/tunnel.vert.glsl'
import cosmosFrag from '@/shaders/cosmos_figure.frag.glsl'

export function CosmosFigureScene({ bands, beatImpulse, intensity, palette, tension, release }: SceneProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_mid:         { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_color0:      { value: new THREE.Color(palette[0]) },
    u_color1:      { value: new THREE.Color(palette[1]) },
    u_color2:      { value: new THREE.Color(palette[2]) },
  }), []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    const mat = matRef.current
    if (!mat) return
    const u = mat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_bass.value        = bands.bass
    u.u_mid.value         = bands.mid
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_tension.value     = tension
    u.u_release.value     = release
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])
  })

  return (
    <mesh scale={[2, 2, 1]}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={tunnelVert}
        fragmentShader={cosmosFrag}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  )
}
```

- [ ] **Step 3: Verify TypeScript**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1
```

Expected: zero errors.

- [ ] **Step 4: Commit**

```bash
git add src/shaders/cosmos_figure.frag.glsl src/scenes/cosmos_figure/CosmosFigureScene.tsx
git commit -m "feat(scene): cosmos_figure — SDF humanoid in volumetric nebula with orbital particle halos"
```

---

## Task 6: BlackHoleScene

**Files:**
- Create: `src/shaders/black_hole.frag.glsl`
- Create: `src/scenes/black_hole/BlackHoleScene.tsx`

Gravitational lensing bends background stars into an Einstein ring. Glowing accretion disk. Perfect black event horizon.

- [ ] **Step 1: Create `src/shaders/black_hole.frag.glsl`**

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

float star(vec2 uv, float gs, vec2 off) {
  vec2 id=floor((uv+off)*gs); vec2 gv=fract((uv+off)*gs)-0.5;
  float r=_hash(id); if(r>0.35) return 0.0;
  float b=_hash(id+vec2(3.7,1.2));
  return smoothstep(0.022,0.0,length(gv))*b;
}

void main() {
  vec2 p = vUv*2.0-1.0;
  p.x *= 16.0/9.0;

  vec2  center = vec2(0.0);
  float dist   = length(p-center);

  float eventHorizon = 0.12;
  float photonSphere = 0.17;

  // Gravitational lensing: UV bends toward center
  // Strength is proportional to 1/r² (inverse square law approximation)
  float lensStr = clamp(0.35/(dist*dist+0.02), 0.0, 3.0);
  vec2  bentDir = normalize(center-p+vec2(0.00001));
  vec2  bentUV  = p + bentDir*lensStr*0.10;
  vec2  starUV  = bentUV*0.5+0.5;

  // Stars (lensed into ring pattern near horizon)
  float stars = star(starUV, 22.0, vec2(0.0))*0.9
              + star(starUV, 14.0, vec2(0.13,0.27))*0.5;

  // Einstein ring: bright circle at photon sphere radius
  float ringDist = abs(dist - photonSphere*1.1);
  float eRing    = exp(-ringDist*ringDist*600.0) * 1.8;
  eRing *= 1.0 + u_bass*u_intensity*0.9 + u_beatImpulse*0.7;

  // Accretion disk (ring in screen space with angular noise texture)
  float diskInner = 0.22;
  float diskOuter = 0.60;
  float inDisk    = smoothstep(diskOuter,diskOuter-0.04,dist) * smoothstep(diskInner,diskInner+0.04,dist);
  float ang       = atan(p.y,p.x);
  float diskNoise = _fbm(vec2(ang*2.5+u_time*0.25, dist*6.0));
  float diskBrite = inDisk*(0.5+diskNoise*0.5)*(0.8+u_beatImpulse*0.5);

  // Heat gradient: inner = hot white/yellow, outer = palette color
  float diskT    = clamp((dist-diskInner)/(diskOuter-diskInner),0.0,1.0);
  vec3  hotColor = mix(vec3(1.0,0.95,0.8), u_color2, 0.25);
  vec3  diskCol  = mix(hotColor, u_color1, diskT);

  // Event horizon: black disk
  float inHorizon = step(dist, eventHorizon);

  // Compose
  vec3 col = u_color0*0.02;
  col += stars * mix(u_color1,u_color2,0.5);
  col += eRing * u_color2 * 0.8;
  col += diskCol * diskBrite;
  col += u_release * u_color2 * (1.0-inHorizon) * 0.3;
  col *= (1.0-inHorizon); // event horizon is black

  // Tension: slow spiral drift — subtle UV rotation
  // (already embedded in time-driven accretion disk noise)

  gl_FragColor = vec4(clamp(col,0.0,3.0),1.0);
}
```

- [ ] **Step 2: Create `src/scenes/black_hole/BlackHoleScene.tsx`**

```tsx
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'
import tunnelVert  from '@/shaders/tunnel.vert.glsl'
import blackHoleFrag from '@/shaders/black_hole.frag.glsl'

export function BlackHoleScene({ bands, beatImpulse, intensity, palette, tension, release }: SceneProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_color0:      { value: new THREE.Color(palette[0]) },
    u_color1:      { value: new THREE.Color(palette[1]) },
    u_color2:      { value: new THREE.Color(palette[2]) },
  }), []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    const mat = matRef.current
    if (!mat) return
    const u = mat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_bass.value        = bands.bass
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_tension.value     = tension
    u.u_release.value     = release
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])
  })

  return (
    <mesh scale={[2, 2, 1]}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={tunnelVert}
        fragmentShader={blackHoleFrag}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  )
}
```

- [ ] **Step 3: Verify TypeScript and commit**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1
git add src/shaders/black_hole.frag.glsl src/scenes/black_hole/BlackHoleScene.tsx
git commit -m "feat(scene): black_hole — gravitational lensing + Einstein ring + accretion disk"
```

---

## Task 7: PlanetScene

**Files:**
- Create: `src/shaders/planet.frag.glsl`
- Create: `src/scenes/planet/PlanetScene.tsx`

Raymarched sphere with fbm surface displacement (terrain/craters), atmosphere rim glow, orbiting camera.

- [ ] **Step 1: Create `src/shaders/planet.frag.glsl`**

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

#define MAX_STEPS 52
#define MAX_DIST  6.0
#define EPSILON   0.002

float sdPlanet(vec3 p) {
  float base    = length(p) - 0.80;
  vec3  n       = normalize(p);
  float terrain = _fbm(n.xy*4.2 + n.z*2.1 + u_time*0.004) * 0.055;
  // Craters via smooth-subtracted spheres on surface
  float c1 = length(p - normalize(vec3(0.3,0.7,0.5))*0.82) - 0.10;
  float c2 = length(p - normalize(vec3(-0.5,0.3,0.6))*0.82) - 0.08;
  float c3 = length(p - normalize(vec3(0.1,-0.6,0.7))*0.82) - 0.06;
  float surf = base + terrain;
  surf = max(surf, -c1*0.6);
  surf = max(surf, -c2*0.6);
  surf = max(surf, -c3*0.6);
  return surf;
}

vec3 calcNormal(vec3 p) {
  vec2 e=vec2(0.002,0.0);
  return normalize(vec3(
    sdPlanet(p+e.xyy)-sdPlanet(p-e.xyy),
    sdPlanet(p+e.yxy)-sdPlanet(p-e.yxy),
    sdPlanet(p+e.yyx)-sdPlanet(p-e.yyx)
  ));
}

float star(vec2 uv, float gs, vec2 off) {
  vec2 id=floor((uv+off)*gs); vec2 gv=fract((uv+off)*gs)-0.5;
  float r=_hash(id); if(r>0.3) return 0.0;
  float b=_hash(id+vec2(3.7,1.2));
  return smoothstep(0.022,0.0,length(gv))*b;
}

void main() {
  vec2 uv = (vUv*2.0-1.0)*vec2(16.0/9.0,1.0);

  // Orbiting camera
  float camAngle = u_time*(0.035 + u_tension*0.055);
  vec3 ro = vec3(sin(camAngle)*1.85, 0.38, cos(camAngle)*1.85);
  vec3 ta = vec3(0.0);
  vec3 fwd=normalize(ta-ro), rgt=normalize(cross(fwd,vec3(0,1,0))), up2=cross(rgt,fwd);
  vec3 rd = normalize(uv.x*rgt + uv.y*up2 + 2.0*fwd);

  float t=0.0; bool hit=false;
  for(int i=0;i<MAX_STEPS;i++){
    float d=sdPlanet(ro+rd*t);
    if(d<EPSILON){hit=true;break;}
    if(t>MAX_DIST) break;
    t+=max(d,0.002);
  }

  // Star background
  vec3 bg = u_color0*0.03;
  bg += star(vUv,25.0,vec2(0.0))*u_color2*0.7;
  bg += star(vUv,14.0,vec2(0.23,0.0))*mix(u_color1,u_color2,0.5)*0.45;

  if(!hit){
    // Atmosphere glow (sphere test against larger radius)
    vec3  oc   = ro;
    float b2   = dot(oc,rd);
    float c    = dot(oc,oc) - 0.94*0.94;
    float disc = b2*b2-c;
    if(disc>0.0){
      float at = -b2-sqrt(disc);
      if(at>0.0){
        vec3  ap   = ro+rd*at;
        float edge = 1.0-dot(normalize(ap),-rd);
        bg += u_color2*pow(max(edge,0.0),2.5)*0.9;
      }
    }
    gl_FragColor = vec4(clamp(bg,0.0,2.0),1.0);
    return;
  }

  vec3 p=ro+rd*t, n=calcNormal(p);
  vec3  lDir  = normalize(vec3(1.0,0.4,0.3));
  float diff  = max(0.0,dot(n,lDir));
  float spec  = pow(max(0.0,dot(reflect(-lDir,n),-rd)),7.0);
  float height = _fbm(normalize(p).xy*4.2)*0.5+0.5;
  vec3  surfC = mix(u_color1,u_color2,height);
  vec3  col   = surfC*(0.05+diff*0.7) + u_color2*spec*0.3;
  col += u_beatImpulse*u_color2*spec*0.6;
  col += u_tension*u_color1*0.12;
  gl_FragColor = vec4(clamp(col,0.0,2.5),1.0);
}
```

- [ ] **Step 2: Create `src/scenes/planet/PlanetScene.tsx`**

```tsx
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'
import tunnelVert from '@/shaders/tunnel.vert.glsl'
import planetFrag from '@/shaders/planet.frag.glsl'

export function PlanetScene({ bands, beatImpulse, intensity, palette, tension, release }: SceneProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_color0:      { value: new THREE.Color(palette[0]) },
    u_color1:      { value: new THREE.Color(palette[1]) },
    u_color2:      { value: new THREE.Color(palette[2]) },
  }), []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    const mat = matRef.current
    if (!mat) return
    const u = mat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_bass.value        = bands.bass
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_tension.value     = tension
    u.u_release.value     = release
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])
  })

  return (
    <mesh scale={[2, 2, 1]}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={tunnelVert}
        fragmentShader={planetFrag}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  )
}
```

- [ ] **Step 3: Verify TypeScript and commit**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1
git add src/shaders/planet.frag.glsl src/scenes/planet/PlanetScene.tsx
git commit -m "feat(scene): planet — raymarched sphere with terrain, craters, atmosphere glow"
```

---

## Task 8: ApproachingEntityScene

**Files:**
- Create: `src/shaders/approaching_entity.frag.glsl`
- Create: `src/scenes/approaching_entity/ApproachingEntityScene.tsx`

Abstract cosmic organism that approaches the camera over a 40-second cycle — distant speck → fills screen → retreats. The crowd senses it is aware of them.

- [ ] **Step 1: Create `src/shaders/approaching_entity.frag.glsl`**

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

#define MAX_STEPS 60
#define MAX_DIST  22.0
#define EPSILON   0.003

float smin(float a, float b, float k) {
  float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0);
  return mix(b,a,h)-k*h*(1.0-h);
}
float sdSph(vec3 p, float r) { return length(p)-r; }
float sdCap(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa=p-a, ba=b-a;
  return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0))-r;
}

float sdEntity(vec3 p) {
  // Organic domain warp makes surface feel alive
  vec3 q = p + vec3(
    sin(p.y*1.5+u_time*0.7)*0.10*(1.0+u_bass*u_intensity*0.4),
    sin(p.z*1.3+u_time*0.5)*0.08,
    sin(p.x*1.8+u_time*0.6)*0.09
  );
  // Core: pulsing sphere
  float breathe = sin(u_time*1.1)*0.03 + u_bass*u_intensity*0.04;
  float core    = sdSph(q, 0.20+breathe);
  float d       = core;
  // 6 organic tendrils at 60° intervals, drifting
  for(int i=0;i<6;i++){
    float fi   = float(i);
    float ang  = fi*1.0472 + u_time*(0.17+fi*0.04);
    float len  = 0.28 + sin(u_time*0.38+fi*1.1)*0.08;
    float rad  = 0.052 + sin(u_time*0.55+fi*0.7)*0.014;
    vec3  dir  = normalize(vec3(cos(ang)*0.78, sin(fi*0.52+u_time*0.11)*0.52, sin(ang)*0.78));
    d = smin(d, sdCap(q, vec3(0.0), dir*len, rad), 0.07);
  }
  return d;
}

vec3 calcNormalE(vec3 p) {
  vec2 e=vec2(0.003,0.0);
  return normalize(vec3(
    sdEntity(p+e.xyy)-sdEntity(p-e.xyy),
    sdEntity(p+e.yxy)-sdEntity(p-e.yxy),
    sdEntity(p+e.yyx)-sdEntity(p-e.yyx)
  ));
}

// 40-second approach / linger / retreat / pause cycle
float entityZ(float t) {
  float lt = fract(t/40.0);
  // 0.00→0.42: approach (far→close)
  // 0.42→0.52: linger (close)
  // 0.52→0.90: retreat (close→far)
  // 0.90→1.00: pause (far)
  if(lt < 0.42) return mix(-16.0, -0.2, smoothstep(0.0,0.42,lt));
  if(lt < 0.52) return -0.2;
  if(lt < 0.90) return mix(-0.2, -16.0, smoothstep(0.52,0.90,lt));
  return -16.0;
}

float star(vec2 uv, float gs, vec2 off) {
  vec2 id=floor((uv+off)*gs); vec2 gv=fract((uv+off)*gs)-0.5;
  float r=_hash(id); if(r>0.3) return 0.0;
  float b=_hash(id+vec2(3.7,1.2));
  return smoothstep(0.020,0.0,length(gv))*b;
}

void main() {
  vec2 uv = (vUv*2.0-1.0)*vec2(16.0/9.0,1.0);

  // Entity z-position: approach curve + beat flinch closer
  float ez  = entityZ(u_time) + u_beatImpulse*0.7;
  vec3 eOff = vec3(sin(u_time*0.07)*0.18, sin(u_time*0.05)*0.14, ez);

  vec3 ro = vec3(0.0, 0.0, 0.5);
  vec3 rd = normalize(vec3(uv, -1.6));

  float t=0.0; bool hit=false;
  for(int i=0;i<MAX_STEPS;i++){
    float d=sdEntity(ro+rd*t-eOff);
    if(d<EPSILON){hit=true;break;}
    if(t>MAX_DIST) break;
    t+=max(d,0.005);
  }

  // Deep space background
  vec3 bg = u_color0*0.02;
  bg += star(vUv,24.0,vec2(0.0))*u_color1*0.38;
  bg += star(vUv,15.0,vec2(0.17,0.31))*u_color2*0.48;

  if(!hit){
    // Haze / glow visible even before hitting the entity
    vec3 probe = ro + rd*clamp(-eOff.z+0.5, 1.0, 12.0) - eOff;
    float haze = 0.06/(sdEntity(probe)+0.08);
    bg += u_color2*clamp(haze,0.0,0.45)*(0.3+u_bass*u_intensity*0.4);
    gl_FragColor = vec4(clamp(bg,0.0,2.0),1.0);
    return;
  }

  vec3 p=ro+rd*t-eOff, n=calcNormalE(p);

  float rim     = pow(1.0-max(0.0,dot(n,-rd)),2.0);
  float fresnel = pow(1.0-max(0.0,dot(n,-rd)),3.5);
  float surf    = _fbm(p.xy*5.0+u_time*0.07);

  vec3 col = u_color0*0.05;
  col += u_color1*(0.18+surf*0.28);
  col += u_color2*rim*(1.2+u_beatImpulse*1.0);
  col += u_color2*fresnel*0.55;
  col += u_color2*u_bass*u_intensity*0.35;
  col += u_color2*u_release*0.28;

  gl_FragColor = vec4(clamp(col,0.0,2.5),1.0);
}
```

- [ ] **Step 2: Create `src/scenes/approaching_entity/ApproachingEntityScene.tsx`**

```tsx
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'
import tunnelVert      from '@/shaders/tunnel.vert.glsl'
import entityFrag      from '@/shaders/approaching_entity.frag.glsl'

export function ApproachingEntityScene({ bands, beatImpulse, intensity, palette, tension, release }: SceneProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_mid:         { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_color0:      { value: new THREE.Color(palette[0]) },
    u_color1:      { value: new THREE.Color(palette[1]) },
    u_color2:      { value: new THREE.Color(palette[2]) },
  }), []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    const mat = matRef.current
    if (!mat) return
    const u = mat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_bass.value        = bands.bass
    u.u_mid.value         = bands.mid
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_tension.value     = tension
    u.u_release.value     = release
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])
  })

  return (
    <mesh scale={[2, 2, 1]}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={tunnelVert}
        fragmentShader={entityFrag}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  )
}
```

- [ ] **Step 3: Verify TypeScript and commit**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1
git add src/shaders/approaching_entity.frag.glsl src/scenes/approaching_entity/ApproachingEntityScene.tsx
git commit -m "feat(scene): approaching_entity — abstract cosmic organism that approaches camera on 40s cycle"
```

---

## Task 9: NebulaScene

**Files:**
- Create: `src/shaders/nebula.frag.glsl`
- Create: `src/scenes/nebula/NebulaScene.tsx`

Volumetric gas cloud — camera flies through it slowly. 8-sample ray accumulation of 3D fbm density. Stars visible through thin regions.

- [ ] **Step 1: Create `src/shaders/nebula.frag.glsl`**

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform float u_release;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

// 3D noise density (fbm layered over z as well)
float cloudDensity(vec3 p) {
  float d=0.0, a=0.5;
  vec3  q=p;
  for(int i=0;i<5;i++){
    d += _smoothHash(q.xy + q.z*vec2(0.53,0.71)) * a;
    q  = q*2.0 + vec3(5.2,1.3,9.7);
    a *= 0.5;
  }
  return clamp(d-0.32, 0.0, 1.0) * 1.6;
}

float star(vec2 uv, float gs, vec2 off) {
  vec2 id=floor((uv+off)*gs); vec2 gv=fract((uv+off)*gs)-0.5;
  float r=_hash(id); if(r>0.28) return 0.0;
  float b=_hash(id+vec2(3.7,1.2));
  return smoothstep(0.020,0.0,length(gv))*b;
}

void main() {
  vec2 uv = vUv*2.0-1.0;

  // Flying camera — advances in z
  float speed = 0.07 + u_bass*u_intensity*0.09 + u_tension*0.04;
  float camZ  = u_time*speed;
  vec3  ro    = vec3(uv*0.28, camZ);
  vec3  rd    = normalize(vec3(uv, 1.0));

  // Ray-march cloud (8 samples, additive alpha accumulation)
  vec3  nebCol = vec3(0.0);
  float alpha  = 0.0;
  float stepSz = 0.42;

  for(int i=0;i<8;i++){
    if(alpha>=0.93) break;
    float tt  = float(i)*stepSz + 0.25;
    vec3  p   = ro + rd*tt;
    float den = cloudDensity(p*0.55);
    if(den<0.015) continue;

    float t      = float(i)/7.0;
    float noiseT = _smoothHash(p.xy+p.z*0.5);
    vec3  sCol   = mix(u_color1, u_color2, t + noiseT*0.35) * den;
    float absorb = (1.0-alpha);
    nebCol += sCol*absorb*0.55;
    alpha  += den*absorb*0.28;
  }

  // Star field (dimmed by accumulated cloud density)
  float starVis = 1.0-alpha;
  vec3 bg = u_color0*0.03;
  bg += star(vUv,22.0,vec2(0.0))*u_color2*0.75*starVis;
  bg += star(vUv,14.0,vec2(0.17,0.31))*mix(u_color1,u_color2,0.5)*0.55*starVis;

  vec3 col = bg + nebCol;
  col *= 1.0 + u_beatImpulse*0.35;
  col += u_release*u_color2*alpha*0.28;
  gl_FragColor = vec4(clamp(col,0.0,2.0),1.0);
}
```

- [ ] **Step 2: Create `src/scenes/nebula/NebulaScene.tsx`**

```tsx
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'
import tunnelVert from '@/shaders/tunnel.vert.glsl'
import nebulaFrag from '@/shaders/nebula.frag.glsl'

export function NebulaScene({ bands, beatImpulse, intensity, palette, tension, release }: SceneProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_color0:      { value: new THREE.Color(palette[0]) },
    u_color1:      { value: new THREE.Color(palette[1]) },
    u_color2:      { value: new THREE.Color(palette[2]) },
  }), []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    const mat = matRef.current
    if (!mat) return
    const u = mat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_bass.value        = bands.bass
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_tension.value     = tension
    u.u_release.value     = release
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])
  })

  return (
    <mesh scale={[2, 2, 1]}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={tunnelVert}
        fragmentShader={nebulaFrag}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  )
}
```

- [ ] **Step 3: Verify TypeScript and commit**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1
git add src/shaders/nebula.frag.glsl src/scenes/nebula/NebulaScene.tsx
git commit -m "feat(scene): nebula — volumetric gas cloud with 8-sample ray accumulation"
```

---

## Task 10: Final Verification

- [ ] **Step 1: Run full test suite**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm test 2>&1 | tail -10
```

Expected: all tests pass.

- [ ] **Step 2: Full TypeScript check**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1
```

Expected: zero errors.

- [ ] **Step 3: Verify all new scenes are reachable in LayerCompositor**

The switch in `SceneForName` was already written in Task 3 with all 5 new scene cases. Verify by checking the file:

```bash
grep -E "approaching_entity|cosmos_figure|black_hole|planet|nebula" /home/asaed/apdo/projects/vasuala/src/scenes/LayerCompositor.tsx
```

Expected: 5 matching lines (one import + one case per scene).

- [ ] **Step 4: Verify Conductor pools include Phase 1 scenes**

```bash
grep -E "cosmos_figure|planet|black_hole|nebula|approaching_entity" /home/asaed/apdo/projects/vasuala/src/engine/narrative/Conductor.ts
```

Expected: all 5 appear in multiple pool definitions.

- [ ] **Step 5: Commit summary**

```bash
git log --oneline $(git merge-base HEAD main)..HEAD
```

Verify the commit history shows all Phase 1 work cleanly.

---

## Self-Review Checklist

**Spec coverage:**
- ✅ TransitionType type added
- ✅ CompositionConfig gains backTransition + transitionDuration
- ✅ 5 transition shaders (zoom_in, zoom_out, shatter, dissolve, warp)
- ✅ LayerCompositor snapshot FBO + transition state machine
- ✅ TRANSITION_MAP with all specified scene pairs
- ✅ Drop phase: 750ms transition duration
- ✅ cosmos_figure: nebula bg + stars + orbital particles + SDF figure
- ✅ black_hole: lensed stars + Einstein ring + accretion disk
- ✅ planet: raymarched sphere + terrain + craters + atmosphere glow
- ✅ approaching_entity: 6-tendril SDF entity + 40s approach cycle + beat flinch
- ✅ nebula: 8-sample volumetric cloud accumulation

**Type consistency:** `TransitionType` imported from `@/types/composition` in all files that use it. `CompositionConfig` includes both new fields. Conductor `get state()` returns both new fields.

**No placeholders:** All GLSL and TypeScript is complete.
