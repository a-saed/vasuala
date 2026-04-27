# Visual Engine Design — Vasuala

**Date:** 2026-04-28  
**Goal:** Transform Vasuala from a reactive audio visualizer into a professional visual storytelling engine — one that understands music's emotional arc and produces Anyma/Zamna-quality visuals in real-time, for any live set.

---

## Problem Statement

The current system is **memoryless and linear**: it maps instantaneous audio values (bass/mid/high) directly to shader parameters. If bass stays at 0.7 for 30 seconds, the visual sits there pulsing the same way. There is no sense of narrative, no building tension, no earned release. All scenes are flat fullscreen quads — no 3D, no depth, no cinematic camera.

The result feels like a demo, not a performance tool.

---

## Architecture: 5 Layers

```
┌─────────────────────────────────────────────┐
│  LAYER 5: Post-Processing                   │
│  Bloom · Chromatic Aberration · Film Grain  │
│  Color Grading · Vignette                   │
├─────────────────────────────────────────────┤
│  LAYER 4: AI Canvas  (Phase 2)              │
│  fal.ai style frames → shader textures      │
├─────────────────────────────────────────────┤
│  LAYER 3: Visual Scenes                     │
│  3D (new) + Shaders (upgraded)              │
├─────────────────────────────────────────────┤
│  LAYER 2: Narrative Director                │
│  Scene · Palette · Transition orchestration │
├─────────────────────────────────────────────┤
│  LAYER 1: Audio Intelligence                │
│  Phase · Tension · Release · Arc            │
└─────────────────────────────────────────────┘
```

---

## Layer 1: Audio Intelligence Engine

**File:** `src/engine/audio/NarrativeAudioEngine.ts`  
Replaces/extends `AudioAnalyzer`.

### Outputs

```ts
interface NarrativeState {
  // Existing
  bands: AudioBands        // bass / mid / high / presence
  beatImpulse: number      // 0–1, decays ~125ms after beat
  beatPhase: number        // 0–1 within current beat
  drop: boolean

  // New
  phase: 'sparse' | 'building' | 'peak' | 'drop' | 'falling'
  tension: number          // 0–1, how much music is building toward something
  release: number          // 0–1, post-drop energy, decays ~8s
  spectralBrightness: number  // 0–1, perceptual brightness (high freq weight)
  onsetDensity: number     // 0–1, events/sec normalized over 4s window
  arc: number              // 0–1, where we are in the macro set energy history
}
```

### Internal Windows

| Window | Size | Purpose |
|--------|------|---------|
| Micro | 2s (~120 frames) | Instant reactivity, beat detection |
| Meso | 30s (~1800 frames) | Phase detection, trend slope |
| Macro | 120s (~7200 frames) | Set arc, overall energy history |

### Phase Detection Algorithm

```
recent_2s   = mean(micro window)
meso_avg    = mean(meso window)
meso_slope  = linear regression slope over last 10s of meso

sparse:   recent_2s < 0.3 × meso_avg  AND  meso_slope ≈ 0
building: meso_slope > 0.003/frame  (sustained upward trend)
peak:     recent_2s > 1.2 × meso_avg  AND  |meso_slope| < 0.001
drop:     recent_2s > 1.6 × recent_10s_avg  (existing logic, kept)
falling:  recent_2s declining AND previous phase was peak/drop
```

Phases have a minimum hold time of 3s to prevent flickering.

### Tension

Derived from:
- Meso slope (normalized 0–1)
- Energy building without a drop in the last 8s (anticipation factor)
- Absence of beat during high energy (pre-drop silence)

Smoothed with exponential moving average (τ = 1.5s).

### Release

- Fires to 1.0 on drop detection
- Decays exponentially with τ = 8s
- Used to drive post-drop visual euphoria (bloom, expansion)

### SpectralBrightness

Weighted mean of FFT bins: `sum(bin[i] × freq[i]) / sum(bin[i])`, normalized 0–1 over 0–20kHz range. Tracks whether music is "dark" (sub-heavy) or "bright" (hi-hat heavy).

---

## Layer 2: Narrative Director

**File:** `src/engine/narrative/NarrativeDirector.ts`

### Responsibilities

- Owns which scene is active
- Owns current palette
- Prevents boring repetition (min scene duration, usage weighting)
- Decides transition type and duration

### Scene Affinity Map

| Phase | Preferred Scenes | Why |
|-------|-----------------|-----|
| sparse | VolumetricSpace, MorphingEntity | Intimate, cinematic |
| building | MorphingEntity, RibbonFlow | Tension, growth |
| peak | ParticleUniverse, RibbonFlow | Intensity, chaos |
| drop | ParticleUniverse | Explosion, release |
| falling | Wormhole (upgraded), Kaleidoscope (upgraded) | Dissolving, echoing |

### Transition Rules

| Trigger | Duration | Type |
|---------|----------|------|
| drop → ParticleUniverse | 0ms | Hard cut |
| building → peak | 2s | Crossfade |
| peak → falling | 3s | Crossfade |
| * → sparse | 4s | Slow dissolve |
| Manual override | 1s | Crossfade |

### Anti-Repetition

- Each scene has a minimum display duration (30s default)
- Director tracks a usage history (last 5 scenes shown)
- Scenes recently shown get a weight penalty for the next selection
- On very long `peak` phases (>90s), director blends between two scenes rather than holding one

### Palette Selection

Palettes shift on phase transitions:
- `sparse` → dark, monochromatic (single hue, low saturation)
- `building` → desaturated with one vivid accent
- `peak` + `drop` → full saturation, high contrast
- `falling` → warm/fading version of peak palette

---

## Layer 3: Visual Scenes

### New 3D Scenes

#### ParticleUniverse
**File:** `src/scenes/particles3d/ParticleUniverse.tsx`

- `THREE.Points` with `BufferGeometry`, 500,000 particles
- Custom vertex shader moves each particle using a force field:
  - **Rest state**: slow drift following fBm curl noise field
  - **Bass**: radial repulsion pulse from center (amplitude = bass × intensity)
  - **Beat**: directional shockwave (sweep angle from spectral centroid)
  - **Drop**: full explosion outward, then gravity pull back over ~3s
- Fragment shader: color per velocity magnitude, mapped to current palette
- Particle size driven by proximity to camera + energy
- GPU-only physics — no CPU particle update loop

#### MorphingEntity
**File:** `src/scenes/entity/MorphingEntity.tsx`

- `THREE.SphereGeometry` at ~128×128 segments
- Vertex displacement shader: domain-warped fBm noise displaces each vertex along its normal
- Displacement amplitude = `tension × 1.5 + bass × 0.8`
- Shape character:
  - `sparse` → smooth, barely breathing (amplitude ~0.05)
  - `building` → growing spikes (amplitude climbs to 0.8)
  - `peak` → fully aggressive, turbulent (amplitude ~1.2)
  - `drop` → instant scatter to points, reforms over 3s
- Camera: slow orbit (speed driven by mid), distance driven by phase (close=sparse, far=peak)
- Subtle point light at center, intensity driven by bass

#### RibbonFlow
**File:** `src/scenes/ribbons/RibbonFlow.tsx`

- 60 `THREE.TubeGeometry` instances, updated each frame
- Each ribbon traces a path through a curl noise field
- Paths recomputed in a Web Worker to avoid main-thread blocking
- **Birth**: new ribbon spawned on beat onset, from a random point near center
- **Death**: ribbon fades over 2–4s, removed when alpha = 0
- Tube radius: driven by the energy band matching the ribbon's "frequency lane"
- Color: maps to palette via ribbon age + energy
- Camera drifts slowly through the ribbon field

#### VolumetricSpace
**File:** `src/scenes/volumetric/VolumetricSpace.tsx`

- Full-screen quad with raymarched fragment shader
- 3D noise density field sampled along each ray
- Camera position as uniform, moves forward at `0.3 + tension × 0.8` units/sec
- On drop: camera lurches forward (speed spike then settle)
- Density reacts to bass (thicker fog on low end)
- 3 colored point lights in the volume, positions driven by mid/high band
- Depth fog creates natural vignette

### Upgraded Shader Scenes

All 7 existing shader scenes receive:

**1. Domain Warping**
Replace `fbm(p)` with `fbm(p + fbm(p + fbm(p)))` — three levels of self-referential warping. Turns simple noise into fractal complexity at near-zero cost.

**2. Feedback Loop**
Each scene gets a ping-pong render target pair:
- Previous frame blended in at factor `0.82 + tension × 0.10`
- Slight UV zoom/rotate on previous frame (zoom = `1.0 + bass × 0.008`)
- Drop = feedback factor drops to 0.0 for 2 frames (clean slate), then ramps back
- Creates trails, echo, temporal depth — the single biggest visual upgrade

**3. Simplex Noise**
Replace value noise (`smoothHash`) with GPU Simplex noise implementation. Smoother, less grid artifacts, better for organic-looking patterns.

---

## Layer 4: AI Canvas (Phase 2)

**File:** `src/engine/ai/AITextureWorker.ts`

- Web Worker running parallel to main thread
- Calls `fal.ai` `flux/schnell` endpoint (fastest, lowest latency ~800ms–1.5s)
- Prompt constructed from current phase + palette + music character keywords
  - Example: `"dark psychedelic void, electric purple tendrils, deep bass energy, 8k abstract art"`
- Generates 512×512 RGBA image every 2–3 seconds
- Main thread receives image data, uploads to `THREE.DataTexture`
- Smooth crossfade between current and incoming texture (2s blend)
- Each scene exposes `u_aiTexture: sampler2D` and `u_aiBlend: float`
- Used as: warp source, color overlay, or displacement input (scene-specific)
- Graceful degradation: if offline or API error, `u_aiBlend` stays 0.0

---

## Layer 5: Post-Processing Pipeline

**Package:** `@react-three/postprocessing`

| Effect | Parameters | Audio Mapping |
|--------|-----------|---------------|
| Bloom | threshold=0.55 | intensity = `0.4 + release × 1.2 + beatImpulse × 0.6` |
| ChromaticAberration | — | offset = `beatImpulse × 0.006` (0 at rest) |
| Noise (film grain) | — | opacity=0.035, always on |
| Vignette | — | darkness=`0.35 + tension × 0.2` |
| HueSaturation | — | saturation = `0.0 + tension × 0.3` (subtle boost during buildups) |

All effect uniforms updated each frame in `useFrame`.

---

## Tech Stack Changes

### Phase 1 additions
```
@react-three/postprocessing   # post-processing pipeline
```

### Phase 2 additions
```
@fal-ai/client                # AI texture generation
```

No other major new dependencies. All 3D work uses existing Three.js + react-three-fiber.

---

## Phased Delivery

### Phase 1 — The Engine (build this first)

1. `NarrativeAudioEngine` — multi-scale audio analysis, phase/tension/release
2. `NarrativeDirector` — scene orchestration, transition logic
3. `ParticleUniverse` scene — the most impactful new 3D scene
4. `MorphingEntity` scene
5. Post-processing pipeline (Layer 5)
6. Feedback loops on all existing shaders
7. Domain warping on all existing shaders

**Deliverable:** A visualizer that tells a story. Noticeably different from current.

### Phase 2 — Depth & AI

8. `RibbonFlow` scene
9. `VolumetricSpace` scene
10. AI Canvas layer (fal.ai integration)
11. Palette system tied to narrative phases
12. Advanced particle physics (Web Worker)

---

## Non-Goals

- Mobile optimization (desktop/laptop first)
- Recording / export to video
- MIDI input (future)
- Multi-screen output (future)
- Song identification / Shazam-style analysis
