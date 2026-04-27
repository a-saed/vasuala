# UX Redesign + Visual Depth Design

**Date:** 2026-04-28
**Goal:** Strip the UI to near-invisible and add depth/motion to make visuals feel like a psychedelic trip rather than a looping pattern.

---

## Problem

1. **UI overload**: The HUD exposes scene picker, palette picker, intensity, bloom, and autopilot toggle. For a live performance tool this is wrong — the user should not be thinking about controls during a set.

2. **Flat, repetitive visuals**: Each scene fills the screen with one pattern that loops until the director switches it. No depth, no foreground/background, no sense of traveling through something. Patterns feel like wallpaper.

---

## Design

### Part 1: Minimal HUD

**Start screen** (before audio starts):
- Two large buttons: microphone and file upload
- Nothing else

**Running state:**
- A single small pulsing dot in the bottom-left corner — confirms audio is live
- Dot pulse rate follows BPM
- Everything else hidden

**Hover/touch anywhere:**
- Stop button fades in (center or bottom), fades out after 3s of no interaction

**Debug overlay (D key toggle):**
- Shows: scene name, phase, tension, release, BPM
- For development/testing only
- Hidden by default

**Autopilot:** Always on. No manual scene/palette/intensity controls in the normal UI. The NarrativeDirector runs everything.

**Files affected:**
- `src/components/hud/HUD.tsx` — rewrite entirely
- `src/App.tsx` — simplify, remove config state for scene/palette/bloom/intensity

---

### Part 2: Background Particle Layer

A permanent second render pass: ParticleUniverse always renders to an offscreen target and is composited under the active scene.

**Behavior:**
- Always on regardless of which scene is active (even MorphingEntity)
- Base opacity: 0.25
- On `drop`/high `release`: ramps to 0.55 over ~0.5s, then decays back
- On `sparse` phase: drops to 0.10 (nearly invisible, just a hint)

**Architecture:**
- New component `BackgroundLayer` renders ParticleUniverse to a `WebGLRenderTarget`
- `SceneRenderer` composites it under the active scene using a full-screen quad with alpha blending
- Particle count stays at 30k (already performant)

**Files affected:**
- `src/scenes/BackgroundLayer.tsx` — new component
- `src/scenes/SceneRenderer.tsx` — add background composite pass

---

### Part 3: Camera Zoom Choreography

A `useCameraChoreography` hook drives the main Canvas camera based on narrative state. Applied to all flat shader scenes (not MorphingEntity).

**Per-phase behavior:**

| Phase | Camera behavior |
|-------|----------------|
| sparse | Slow gentle side drift, neutral distance |
| building | Slow dolly forward (zoom in toward center) |
| peak | Held close, subtle oscillating tilt |
| drop | Instant pull-back to wide, then slow re-approach |
| falling | Slow pull back to neutral |

**Implementation:**
- Camera target distance: driven by tension (close) and release (far burst then settle)
- For flat shader scenes: move `camera.position.z` between 0.6 (close) and 1.5 (wide)
- Slow rotation: `camera.position.x/y` oscillate with very slow sinusoids (period ~20s), amplitude driven by phase
- All transitions smoothed with exponential lerp (τ = 1.5s for normal, τ = 0.1s for drop snap)
- Guard: hook is inactive while `morphing_entity` scene is active (it has its own camera)

**Files affected:**
- `src/hooks/useCameraChoreography.ts` — new hook
- `src/scenes/SceneRenderer.tsx` — call hook inside Canvas

---

### Part 4: Intra-Scene Drift

A `useDrift` hook provides slow sinusoidal oscillators that shader scenes use to morph their parameters over time — so no scene ever looks exactly the same twice.

**Oscillators provided:**

| Name | Period | Range | Purpose |
|------|--------|-------|---------|
| `slow` | 60s | 0–1 | Long-cycle scene character |
| `mid` | 25s | 0–1 | Pattern density/scale |
| `fast` | 12s | 0–1 | Color temperature, edge sharpness |

All periods scale with narrative phase: `peak` phase speeds them up 1.5×, `sparse` slows to 0.6×.

**Per-scene usage:**

- **Kaleidoscope**: `segs` floats between 4 and 16 using `slow` drift (instead of snapping to bass-driven integer)
- **Plasma**: warp strength uses `mid` drift to breathe between tight and loose
- **Wormhole**: rotation speed modulated by `fast` drift — sometimes faster, sometimes near-still
- **Tunnel**: band frequency modulated by `slow` drift

**Architecture:**
- `useDrift` returns `{ slow, mid, fast }` (all 0–1)
- Added to `SceneProps` as `drift: { slow: number; mid: number; fast: number }`
- Each scene uses drift values in its `useFrame` uniform updates

**Files affected:**
- `src/hooks/useDrift.ts` — new hook
- `src/types/audio.ts` — add `drift` to `SceneProps`
- `src/App.tsx` — call `useDrift`, pass into sceneProps
- `src/scenes/kaleidoscope/KaleidoscopeScene.tsx` — use drift for segs
- `src/scenes/plasma/PlasmaScene.tsx` — use drift for warp strength
- `src/scenes/wormhole/WormholeScene.tsx` — use drift for rotation
- `src/scenes/tunnel/TunnelScene.tsx` — use drift for band frequency

---

## Non-Goals

- No recording/export
- No multi-scene blend (two scenes simultaneously at equal weight) — the background layer provides depth without the complexity
- No AI texture layer (Phase 2)
- No mobile optimization
