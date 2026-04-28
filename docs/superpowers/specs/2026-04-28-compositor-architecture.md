# Compositor Architecture Design

**Date:** 2026-04-28
**Goal:** Replace the single-scene-at-a-time model with a true compositor: two independent layers (3D back + shader mid) always rendering simultaneously, composited via FBOs, driven by a Conductor that outputs a full composition manifest instead of a scene name.

---

## Problem

The current system plays one scene at a time with a fade-to-black transition. This is a slideshow. A psychedelic trip requires simultaneous layers — depth, texture, and motion happening at the same time — with seamless cross-dissolves between states, never a black frame.

---

## Architecture

```
Audio Input
    ↓
NarrativeAudioEngine  — phase / tension / release / beatImpulse
    ↓
Conductor             — outputs CompositionState (which scene per layer, opacity, transition)
    ↓
LayerCompositor       — two WebGLRenderTargets, renders each layer independently
    ↓
CompositPass          — blends FBOs: back (normal) + mid (additive) → screen
    ↓
PostProcessing        — bloom / chromatic aberration / grain / vignette
```

---

## Types

**File:** `src/types/composition.ts`

```ts
import type { SceneName } from './audio'

export interface LayerState {
  scene:          SceneName
  opacity:        number   // current rendered opacity (smoothly interpolated)
  targetOpacity:  number   // what we're interpolating toward
  transitionMs:   number   // how long the opacity transition takes
}

export interface CompositionState {
  back: LayerState   // 3D scene — always present in back
  mid:  LayerState   // shader scene — additive blended over back
}
```

---

## Scene Categories

Scenes are categorised to prevent wrong-layer assignment:

**Back layer (3D scenes):** `particle_universe`, `morphing_entity`, `terrain`

**Mid layer (shader scenes, additive blend):** `plasma`, `kaleidoscope`, `wormhole`, `tunnel`, `glitch`, `particles`

The `particle_universe` scene is now always a back-layer scene — it was never meant to be a full-screen replacement for the visual.

---

## Conductor

**File:** `src/engine/narrative/Conductor.ts`

Replaces `NarrativeDirector`. Same input (phase, drop, nowMs) but outputs `CompositionState` instead of `{ scene, palette }`.

### Phase → Composition Table

| Phase | Back scene | Back opacity | Mid scene | Mid opacity | TransitionMs |
|-------|-----------|-------------|-----------|-------------|-------------|
| sparse | particle_universe | 0.25 | wormhole | 0.18 | 3000 |
| building | particle_universe | 0.55 | kaleidoscope | 0.45 | 1800 |
| peak | particle_universe | 0.80 | plasma | 0.60 | 1500 |
| drop | particle_universe | 1.00 | plasma | 0.00 | 0 (instant) |
| falling | morphing_entity | 0.65 | wormhole | 0.38 | 2000 |

Anti-repetition: the Conductor tracks the last mid scene shown and rotates to a different one if the same phase persists for > 45s.

Palette selection: deterministic per phase (no LCG RNG), one palette per phase from a fixed table.

### Conductor Output

```ts
// On each update() call, returns the desired composition
interface ConductorOutput {
  composition: CompositionState
  palette: PaletteName
}
```

---

## LayerCompositor

**File:** `src/scenes/LayerCompositor.tsx`

A React component rendered inside `<Canvas>`. Manages:

1. Two `WebGLRenderTarget` instances (one per layer)
2. Two `THREE.Scene` instances — scenes are portaled into them
3. A `CompositeQuad` full-screen mesh with a custom blending shader
4. Per-layer opacity interpolation toward targets (exponential lerp, τ = `transitionMs / 3000`)

```tsx
// Inside Canvas:
<LayerCompositor
  composition={composition}   // from Conductor via useAutoScene
  sceneProps={sceneProps}
/>
```

### Rendering loop (useFrame priority 1)

```
1. Update opacity for each layer toward target (lerp)
2. Render back scene → backFBO
3. Render mid scene → midFBO
4. Render composite quad to screen using compositor shader
```

### Compositor shader

```glsl
// composite.frag.glsl
uniform sampler2D u_back;
uniform sampler2D u_mid;
uniform float     u_back_opacity;
uniform float     u_mid_opacity;

void main() {
  vec3 back = texture2D(u_back, vUv).rgb * u_back_opacity;
  vec3 mid  = texture2D(u_mid,  vUv).rgb * u_mid_opacity;
  // Additive blend: mid adds light over back
  gl_FragColor = vec4(back + mid, 1.0);
}
```

---

## useAutoScene Changes

**File:** `src/hooks/useAutoScene.ts`

Swap `NarrativeDirector` for `Conductor`. The hook now returns `{ composition, palette }` and calls `onConfigChange` only for palette changes (scene changes are handled by the compositor directly).

---

## SceneRenderer Simplification

**File:** `src/scenes/SceneRenderer.tsx`

- Remove: `ActiveScene` switch, fade-to-black overlay, `displayScene`/`fading` state
- Remove: `BackgroundParticles` (absorbed into Layer 0 of compositor)
- Keep: `Canvas`, `Effects`, `CameraReset`, `CameraChoreography`
- Add: `<LayerCompositor composition={composition} sceneProps={sceneProps} />`

SceneRenderer now accepts `composition: CompositionState` as an additional prop alongside `sceneProps` and `config`.

---

## App.tsx Changes

- `useAutoScene` now returns `{ composition, palette }` (or sets them via callback)
- Pass `composition` to `SceneRenderer`
- Remove `config.scene` — scene selection is fully owned by the Conductor

---

## Camera Choreography

The existing `useCameraChoreography` hook is kept but simplified:
- Remove side drift (x/y oscillation) — gone
- Keep z-zoom: tension → zoom in, release → snap out
- MorphingEntity guard: skip when back layer is `morphing_entity`

---

## What Gets Removed

| What | Why |
|------|-----|
| `NarrativeDirector` | Replaced by `Conductor` |
| Fade-to-black overlay | Replaced by cross-dissolve opacity |
| `BackgroundParticles` component | Absorbed into Layer 0 |
| Camera x/y side drift | Feels cheap |
| `SceneRenderer` active-scene routing | Replaced by `LayerCompositor` |
| `config.scene` / `VisualConfig.scene` | Conductor owns scene selection |

---

## What Stays Unchanged

- All individual scene components (PlasmaScene, ParticleUniverse, MorphingEntity, etc.)
- `NarrativeAudioEngine`
- Post-processing (`Effects` component)
- Drift uniforms in shaders
- Camera z-zoom choreography
- HUD

---

## Non-Goals

- Third "accent" layer (future)
- More than 2 simultaneous layers (YAGNI)
- Blend modes other than additive for mid layer
- AI texture layer (Phase 2)
