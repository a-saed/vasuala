# Scene Library Expansion Design

**Date:** 2026-04-28
**Goal:** Expand the visual engine from 8 scenes to 16, covering both dark/cinematic and colorful/psychedelic aesthetics. Overhaul the palette system with 10 intentionally designed palettes. Give the Conductor aesthetic awareness — dark scenes for intimate phases, color for peaks and drops.

---

## New Scenes Overview

### Back Layer Scenes (3D)

**`figure`** — Raymarched abstract humanoid
A smooth, weightless humanoid body rendered entirely in a fragment shader via signed distance functions. No model file. The figure breathes, rises, dissolves. During sparse it floats still; during building it slowly ascends; on drop it shatters into light then reforms. Dark/cinematic. This is the signature emotional scene — used sparingly, never cheapened.

SDF construction: head (sphere) + torso (capsule) + arms (capsules) + legs (capsules), all smoothly unioned with `smin()`. Domain warping on the surface for organic skin texture. Single rim light from above, colored by palette accent.

**`crystal_cave`** — Raymarched crystalline architecture
A raymarched scene of angular crystal formations. Camera drifts slowly forward through a cavern of sharp geometric shapes. Cold, precise, otherworldly. Dark/cinematic by default, can shift to color on peak. Formations grow taller and denser during tension; shatter on drop (briefly cut to black then rebuild). Built from multiple SDF box/cone primitives with smooth edges.

**`ribbon_flow`** — 3D curl-noise tubes
60 `THREE.TubeGeometry` instances tracing paths through a 3D curl noise field, updated each frame in a Web Worker to avoid main-thread stall. New ribbons birth on beat onset from near-center. Old ribbons fade over 3s. Works across both aesthetics — ribbon color and density follow the palette and energy. During dark phases: sparse, slow, single color. During peak: dense, fast, full palette explosion.

**`star_field`** — Deep parallax space
Three layers of particles at different z-depths, scrolling at different speeds (parallax). Creates the illusion of flying through infinite space. Bass causes a brief forward lurch. Beat causes a subtle flash of nearby stars. Dark/cinematic, grounding — feels vast and calm. Used primarily during sparse and building phases as a base layer.

---

### Mid Layer Scenes (Shader)

**`fractal`** — Mandelbrot/Julia set
A classic Mandelbrot set with audio-reactive zoom orbit. The zoom target shifts slowly based on `tension` (as tension builds, camera orbits inward toward an interesting region). On drop, the zoom explosively pulls out then crashes back in. Palette cycling: dark phases use a single-channel palette (near monochrome), peak/drop uses full color mapping. Julia set mode toggles on extended peak (more variety over a long set).

**`aurora`** — Flowing vertical ribbons
Vertical sheets of translucent light flowing from bottom to top, like aurora borealis. Each ribbon is a sin-based wave with multiple harmonics modulated by audio bands. High frequency drives fine ripple. Bass drives amplitude. Color: dark phases = green+teal, peak/drop = warm purple+pink. This scene has meditative quality — works well during building phases.

**`lissajous`** — Oscilloscope curves
Audio-reactive Lissajous figures drawn as thick glowing lines. The two axes are driven by bass and mid frequency oscillators respectively. As frequencies converge (musical consonance), the figures become stable and geometric. As they diverge (dissonance), they turn chaotic. Color: neon on black. This is the most "raw signal" scene — shows the literal shape of the music. Used during peak/falling.

**`ripple`** — Fluid interference
3–5 ripple centers placed pseudo-randomly across the screen. Each ripple expands outward as a sine wave with phase and amplitude driven by audio bands. Where ripples overlap, interference creates bright and dark regions. Bass = low-frequency slow ripples. High = fast fine ripples. Color: dark phases = single cool color, peak = warm accent color. Meditative and hypnotic.

---

## Palette System Overhaul

### Dark / Cinematic Palettes

| Name | Color 0 (deep) | Color 1 (mid) | Color 2 (accent) | Character |
|------|---------------|--------------|-----------------|-----------|
| `midnight` | `#000814` deep navy | `#001d3d` navy | `#00b4d8` electric cyan | Cold, infinite space |
| `amber` | `#0d0500` near-black | `#3d1a00` deep brown | `#ff9500` warm gold | Warm, ancient, fire |
| `crimson` | `#0d0000` near-black | `#330000` deep red | `#ff2244` crimson | Intense, dramatic |
| `ice` | `#000d1a` deep blue | `#003366` navy | `#e8f4fd` ice white | Cold precision |
| `ash` | `#0a0a0a` near-black | `#2a2a2a` dark gray | `#c8c8c8` cool white | Monochrome, minimal |

### Psychedelic Palettes

| Name | Color 0 | Color 1 | Color 2 | Character |
|------|---------|---------|---------|-----------|
| `neon` | `#0d001a` dark | `#ff00ff` magenta | `#00ffff` cyan | Classic rave neon |
| `acid` | `#001a00` dark green | `#39ff14` electric green | `#ccff00` acid yellow | Toxic, energetic |
| `solar` | `#1a0500` dark | `#ff6600` orange | `#ffdd00` yellow | Warm explosion |
| `plasma` | `#0a0015` near-black | `#7700cc` purple | `#ff00aa` hot pink | Electric, psychedelic |
| `prism` | `#ff0000` red | `#00ff88` green | `#0088ff` blue | Full spectrum |

---

## Conductor Aesthetic Awareness

The Conductor tracks two aesthetic modes:
- **`dark`** — sparse, building, falling phases
- **`color`** — peak, drop phases

Updated `PHASE_TARGETS` table uses this to pick from the appropriate scene and palette pools.

### Extended Phase → Composition Table

| Phase | Aesthetic | Back scene pool | Mid scene pool | Palette pool |
|-------|-----------|----------------|---------------|-------------|
| sparse | dark | star_field, particle_universe, terrain | wormhole, aurora, ripple | midnight, ash, ice |
| building | dark | crystal_cave, particle_universe, star_field | aurora, kaleidoscope, tunnel | midnight, amber, crimson |
| peak | color | particle_universe, ribbon_flow, figure | plasma, fractal, lissajous | neon, acid, solar, plasma |
| drop | color | particle_universe, ribbon_flow | fractal, lissajous | solar, neon, prism |
| falling | dark→color | figure, morphing_entity, crystal_cave | ripple, wormhole, aurora | amber, crimson, plasma |

The Conductor randomly selects from the pool (using its deterministic LCG) so each set feels different, while always matching the aesthetic mode to the phase.

---

## Architecture

All new scenes follow existing patterns:
- Back layer scenes: Three.js components, `useFrame`, accept full `SceneProps`
- Mid layer shader scenes: fullscreen quad + fragment shader, `tunnel.vert.glsl` vertex shader
- Ribbon flow: uses Web Worker for path computation to avoid main-thread blocking

New `SceneName` values added to `src/types/audio.ts`:
`'figure' | 'crystal_cave' | 'ribbon_flow' | 'star_field' | 'fractal' | 'aurora' | 'lissajous' | 'ripple'`

New `PaletteName` values added:
`'midnight' | 'amber' | 'crimson' | 'ice' | 'ash' | 'solar' | 'plasma' | 'prism'`
(replacing existing `mono`, `ocean`, `techno`, `ultraviolet`, `infrared`, `sunset`, `fire` which are either absorbed or retired)

Conductor updated to use new scene pools and palettes.

---

## Delivery Order

1. Types (new scene + palette names)
2. Palette overhaul
3. `star_field` scene (simplest back scene — just particles)
4. `figure` scene (most iconic — raymarched SDF)
5. `crystal_cave` scene (raymarched architecture)
6. `ribbon_flow` scene (3D tubes + Web Worker)
7. `aurora` shader
8. `ripple` shader
9. `fractal` shader
10. `lissajous` shader
11. Conductor expansion (new pools, aesthetic modes)
12. Register all scenes in LayerCompositor + types

---

## Non-Goals

- Photo-realistic 3D models (GLTF/FBX)
- Real fluid simulation (too expensive)
- AI texture generation (Phase 2)
- Multi-layer blending beyond back+mid
- Sound-reactive lyrics or text
