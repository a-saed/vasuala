# Cinematic Visual Engine Design

**Date:** 2026-04-28
**Goal:** Transform the visualizer into a cinematic story-driven experience — a journey through spatial scales (cosmic → world → human → micro → abstract) with motivated scene-to-scene transitions, 19 new scenes including real 3D geometry, an approaching entity, and a cosmic figure environment inspired by Anyma/Zamna.

---

## Core Concept: Spatial Scale Framework

Every scene lives at a spatial scale. The Conductor maps audio phases to scales, and transitions always feel motivated because they move along the scale axis — zooming in or pulling out — never jumping arbitrarily.

| Phase | Scale | Feeling | Example scenes |
|-------|-------|---------|----------------|
| sparse | cosmic | vast, weightless, infinite | galaxy, nebula, planet, black_hole |
| building | approach | closing in on something | city_grid, ocean, wireframe_city, approaching_entity |
| peak | intimate | inside the moment | cosmos_figure, murmuration, sacred_geom, dna_helix |
| drop | explosion | scale collapse | black_hole, gravity_well, solar_system |
| falling | ethereal | drifting back out | cosmos_figure, approaching_entity, cell_forms, nebula |

---

## Part 1: Motivated Transition System

### What it replaces
Currently LayerCompositor cross-dissolves opacity when scenes change. This produces a TV-remote-style cut with no spatial story. The new system makes every back-layer scene change a cinematic event.

### Architecture

Three new elements added to `LayerCompositor`:

1. **`snapshotFBO`** — A `WebGLRenderTarget` that captures the outgoing back layer as a still texture at the moment of scene change.
2. **`tempBackFBO`** — A second back render target used to render the incoming scene during transition (so `backFBO` itself is free to receive the transition output).
3. **`transitionMat`** — A set of five `ShaderMaterial` instances (one per transition type), switched based on what the Conductor requests.

**Transition state machine** (in `LayerCompositor`):

```
idle
  │  back scene changes
  ▼
snapshot (1 frame): render backScene → snapshotFBO
  │
  ▼
transitioning (1.5s): 
  each frame: render newScene → tempBackFBO
              render transition(snapshot, tempBackFBO) → backFBO
  │  progress reaches 1.0
  ▼
idle: backScene renders directly into backFBO as normal
```

The mid layer fades at its own pace throughout — unaffected.

### Transition Types

**`zoom_in`** — Camera rushes forward. Old scene zooms into a bright central point. New scene zooms out from the same point. Flash at midpoint.

**`zoom_out`** — Reverse. Old scene expands to edges and falls away. New scene grows from the center.

**`shatter`** — Voronoi crack lines spread across the old frame from a random seed point (driven by `_hash`). Each cell displaces away from center, revealing the new scene underneath.

**`dissolve`** — Each pixel has a random dissolve threshold (from `_hash(vUv)`). When `progress > threshold`, it shows the new scene. Pixels near their threshold briefly scatter spatially before resolving — like sand washing away.

**`warp`** — Default for unspecified pairs. Space-warp UV distortion (domain warp from `utils.glsl`) ramps up to progress=0.5 then ramps back down, while cross-fading between scenes.

### Transition Shader Uniforms (all five shaders share):

```glsl
uniform sampler2D u_from;     // snapshot of outgoing scene
uniform sampler2D u_to;       // live render of incoming scene
uniform float     u_progress; // 0→1 over transition duration
```

### FROM→TO Lookup Table

Defined in `Conductor` as `TRANSITION_MAP`:

```ts
const TRANSITION_MAP: Partial<Record<string, TransitionType>> = {
  'galaxy->planet':               'zoom_in',
  'star_field->planet':           'zoom_in',
  'planet->city_grid':            'zoom_in',
  'planet->cosmos_figure':        'zoom_out',
  'city_grid->cosmos_figure':     'zoom_out',
  'cosmos_figure->black_hole':    'zoom_in',
  'cosmos_figure->murmuration':   'dissolve',
  'approaching_entity->cosmos_figure': 'dissolve',
  'approaching_entity->black_hole': 'zoom_in',
  'black_hole->galaxy':           'zoom_out',
  'black_hole->star_field':       'zoom_out',
  'ocean->city_grid':             'zoom_out',
  'crystal_cave->fractal':        'zoom_in',
  'murmuration->sacred_geom':     'warp',
  // all other pairs fall back to 'warp'
}
```

### Types

New type added to `src/types/composition.ts`:

```ts
export type TransitionType = 'zoom_in' | 'zoom_out' | 'shatter' | 'dissolve' | 'warp'
```

`CompositionConfig` gains one field:

```ts
export interface CompositionConfig {
  back:           LayerConfig
  mid:            LayerConfig
  palette:        PaletteName
  backTransition: TransitionType  // used when back.scene changes
}
```

### Transition Duration

- Default: **1500ms**
- Drop phase transitions: **750ms** (faster, more explosive)
- Stored in `PHASE_TARGETS` as `transitionDuration: number`

### Files

- Create: `src/shaders/trans_zoom_in.frag.glsl`
- Create: `src/shaders/trans_zoom_out.frag.glsl`
- Create: `src/shaders/trans_shatter.frag.glsl`
- Create: `src/shaders/trans_dissolve.frag.glsl`
- Create: `src/shaders/trans_warp.frag.glsl`
- Modify: `src/scenes/LayerCompositor.tsx` — add snapshot FBO, tempBackFBO, transition state machine
- Modify: `src/types/composition.ts` — add TransitionType, backTransition field
- Modify: `src/engine/narrative/Conductor.ts` — add TRANSITION_MAP, output backTransition

---

## Part 2: New Scenes

### Implementation Priority

**Phase 1** (most impactful, built first):
cosmos_figure, black_hole, planet, approaching_entity, nebula

**Phase 2** (cinematic worlds):
galaxy, solar_system, city_grid, wireframe_city, ocean

**Phase 3** (living organisms + abstract):
murmuration, sacred_geom, gravity_well, dna_helix, cell_forms, god_rays, energy_field

---

### Back Layer — Cosmic Scale

---

#### `cosmos_figure`

**What it is:** The Anyma scene. SDF humanoid floating weightless in a rich cosmic environment — not a black void.

**Visual:** Deep space nebula background (volumetric 3D noise raymarched as fog). Procedural star field. 20k small particles distributed in a halo around the figure, slowly orbiting. The figure itself is tiny against the infinite background — that scale contrast is the emotional core. Bass causes subsurface scatter from within the body. Tension = figure slowly ascends and brightens. Release = particles scatter outward in a burst.

**Implementation:** Fullscreen shader quad (same as `figure.frag.glsl`). Extend `figure.frag.glsl` into a new `cosmos_figure.frag.glsl` that adds:
1. Background miss branch: instead of dark void, raymarch 3D fbm noise along the ray for nebula density, accumulate as fog color
2. Orbital particles: in background, compute distance to a set of 12 parametric orbit paths (trig-based), contribute glow if near
3. Star field: hash-based stars in the background miss branch

**Files:**
- `src/shaders/cosmos_figure.frag.glsl`
- `src/scenes/cosmos_figure/CosmosFigureScene.tsx`

---

#### `black_hole`

**What it is:** A Schwarzschild black hole with gravitational lensing. The most dramatic single scene in the library.

**Visual:** Background star field (from `star_field.frag.glsl` logic). UV rays near the black hole are bent toward it — stars appear in a ring (Einstein ring effect). Accretion disk: a procedural glowing torus with heat gradient (inner hot white, outer cooler orange). Photon sphere: bright ring just outside the event horizon. The event horizon itself: a perfect black circle that absorbs everything. Bass = accretion disk pulses brighter. Tension = camera slowly spirals inward. Drop = camera crosses event horizon (frame goes black then a brief flash as the new scene starts).

**Implementation:** Fullscreen shader. UV distortion computed as `uv_bent = uv + (uv - center) * lensStrength / distFromCenter²`. Accretion disk via distance to a torus SDF in 2D (simplified to a ring in screen space with angular noise for texture).

**Files:**
- `src/shaders/black_hole.frag.glsl`
- `src/scenes/black_hole/BlackHoleScene.tsx`

---

#### `planet`

**What it is:** A raymarched sphere with procedural surface — craters or terrain depending on palette — seen from orbit. Camera slowly circles it.

**Visual:** Sphere at origin, radius 0.8. Surface detail via fbm displacement on the SDF — craters from multiple smooth-subtracted spheres, or mountain terrain from layered fbm. Atmosphere: a larger transparent sphere using Mie scattering approximation (glow ring around the limb). Star field background. Camera orbits at fixed altitude, speed driven by tension.

**Implementation:** Raymarched sphere SDF with surface displacement. The SDF is `length(p) - 0.8 - fbm(normalize(p) * 4.0) * 0.08`. Atmosphere rendered as second SDF sphere with `exp(-dist * atmosphereScale)` blending.

**Files:**
- `src/shaders/planet.frag.glsl`
- `src/scenes/planet/PlanetScene.tsx`

---

#### `nebula`

**What it is:** Flying slowly through a volumetric gas cloud. Used as a calm, enveloping background — good under mid-layer scenes.

**Visual:** Raymarched 3D noise. Camera ray accumulates density along its path using 8 samples of `fbm(p + u_time * 0.01)`. Density maps to color from the palette (color0 = thin gas, color2 = dense core). Stars visible through the thinner parts.

**Implementation:** Standard raymarching with alpha accumulation. 8 steps along the ray, accumulate `density += fbm(p) * stepSize`. Early exit when accumulated density > 0.95.

**Files:**
- `src/shaders/nebula.frag.glsl`
- `src/scenes/nebula/NebulaScene.tsx`

---

#### `approaching_entity`

**What it is:** An abstract cosmic entity that approaches the camera, makes "eye contact" at closest approach, then retreats. The most interactive-feeling scene — the crowd senses something is aware of them.

**Visual:** Abstract SDF entity — not the humanoid figure. Form: a dense core sphere surrounded by 6 smooth-unioned flowing arm/tendril capsules that drift and curl via domain warp. Not humanoid — more like an ancient cosmic organism, a jellyfish or sea creature shape abstracted into pure light and form. Starts as a small bright speck at z=-18, slowly approaches over 20s, fills the screen at z=0.3, lingers for 3s "looking" (core pulses, tendrils spread), then retreats over 15s. Loop repeats.

**Approach/retreat driven by:** A smoothly looping approach curve `approachZ = -18 + 18.35 * smoothstep(0.0, 0.45, loopT) - 18.35 * smoothstep(0.55, 1.0, loopT)` where `loopT = fract(u_time / 40.0)`. 40-second full cycle.

**Bass:** Entity breathes (scale pulses). Beat: entity flinches 10% closer suddenly (brief additive offset to approachZ). Tension: approach speed increases.

**Files:**
- `src/shaders/approaching_entity.frag.glsl`
- `src/scenes/approaching_entity/ApproachingEntityScene.tsx`

---

### Back Layer — Approach Scale

---

#### `city_grid`

**What it is:** Procedural night city, camera looking straight down, slowly descending.

**Visual:** 2D hash-based grid of glowing rectangles (buildings) with window lights. Streets as dark seams between building blocks. Camera at altitude `y = 8 - u_time * 0.05`, so over ~2.5 minutes it descends from high altitude to street level before resetting. Beat = windows flash bright across a random city district. Tension = building density increases (grid scale decreases).

**Implementation:** Fullscreen shader. `floor(uv * gridScale)` for grid cell, `_hash(cellId)` for building size and window pattern. Window lights: `sin(cellId.x * 127 + u_time * 0.3) > 0.7` per sub-grid within cell.

**Files:**
- `src/shaders/city_grid.frag.glsl`
- `src/scenes/city_grid/CityGridScene.tsx`

---

#### `wireframe_city`

**What it is:** Camera at street level looking up through a grid of wireframe skyscrapers. Tron/cyberpunk aesthetic.

**Visual:** Grid of `THREE.BoxGeometry` instances (20x20 grid, each building a box of random height). `THREE.EdgesGeometry` extracts wireframe edges rendered as `THREE.LineSegments`. Buildings glow via additive blending. Color from palette accent. Camera walks forward slowly. Beat = buildings briefly scale up 15%.

**Implementation:** One single `THREE.LineSegments` with a combined `THREE.BufferGeometry` containing all edges pre-baked. For each of 400 buildings, compute its 12 edges (a box has 12 unique edges) with the building's world-space transform already applied, and push all vertices into a flat `Float32Array`. One draw call, no per-frame updates. Building heights seeded from `Math.sin(i * 127.1) * 0.5 + 0.5`.

**Files:**
- `src/scenes/wireframe_city/WireframeCityScene.tsx`

---

#### `ocean`

**What it is:** Gerstner wave ocean surface. Camera at wave height, looking toward the horizon.

**Visual:** Multiple Gerstner wave equations summed (4 waves, different directions/frequencies/amplitudes). Camera positioned at water height, looking slightly upward toward the horizon. Specular reflection on wave peaks driven by high frequency. Moonlight reflection streak. Dark water deep tones, pale crests. Bass = wave amplitude multiplier. Beat = brief white foam flash at crest.

**Implementation:** Fullscreen shader. Gerstner wave: `x += A * D.x * cos(dot(D,p)*k - t*w)`, `y = A * sin(dot(D,p)*k - t*w)`. Normal computed analytically from wave equations for correct specular.

**Files:**
- `src/shaders/ocean.frag.glsl`
- `src/scenes/ocean/OceanScene.tsx`

---

### Back Layer — Intimate/Peak Scale

---

#### `galaxy`

**What it is:** A spiral galaxy with two arms — 150k particles. Can be viewed from outside (sparse phase) or flown through (building/peak). One of the most iconic VJ scenes.

**Visual:** Points distributed in two logarithmic spiral arms + a dense spherical core. Each particle has a random offset from the arm center. Vertex shader rotates particles around the center axis (inner particles faster — differential rotation like a real galaxy). Core glows bright. Arm particles glow dimmer. Bass = core brightness pulse. Tension = rotation speed increases. Drop = camera rushes through the core.

**Implementation:** THREE.js `Points` with custom vertex shader. `aAngle`, `aRadius`, `aHeight`, `aSpeed` attributes per particle. Position computed in vertex shader as `(r * cos(angle + u_time * speed), height, r * sin(angle + u_time * speed))`. 150k particles — geometry built in deferred `setTimeout(0)` same as `ParticleUniverse`.

**Files:**
- `src/shaders/galaxy.vert.glsl`
- `src/shaders/galaxy.frag.glsl`
- `src/scenes/galaxy/GalaxyScene.tsx`

---

#### `solar_system`

**What it is:** 6 planets orbiting a central star. Real 3D Three.js geometry. Camera slowly orbits above the ecliptic plane.

**Visual:** Central `THREE.SphereGeometry` star with emissive material + `THREE.PointLight`. 6 planets of varying sizes (0.05 to 0.2 units radius), each on a circular orbit (0.5 to 2.5 units). 2 planets have `THREE.RingGeometry` rings. Planets colored from palette. Camera slowly orbits the whole system. Tension = orbital speeds increase.

**Implementation:** Standard Three.js geometry. Planet positions updated in `useFrame`: `x = orbitRadius * Math.cos(u_time * orbitSpeed)`, `z = orbitRadius * Math.sin(u_time * orbitSpeed)`. Each planet uses `MeshBasicMaterial` (no lighting required — palette colors + self-illumination). Star uses `MeshBasicMaterial` with bright emissive color.

**Files:**
- `src/scenes/solar_system/SolarSystemScene.tsx`

---

#### `murmuration`

**What it is:** 10k GPU boids — particles that flock like starlings or fish schools. Mesmerizing living pattern.

**Visual:** 10,000 particles moving according to three boid rules (separation, alignment, cohesion). The emergent behavior produces flowing, organic shape-shifting masses. Audio: bass = cohesion force increases (flock tightens), high = separation increases (flock spreads), beat = random scatter event (flock explodes briefly then reforms).

**Implementation:** GPGPU approach — two ping-pong `WebGLRenderTarget` pairs (position + velocity textures, each 100×100 = 10k particles). A "compute" fragment shader reads the current position/velocity textures and writes new position/velocity to the write targets. The main particle vertex shader reads from the current position texture via `texture2D(u_positions, texCoord)`. This runs entirely on the GPU.

**Files:**
- `src/shaders/murmuration_compute.frag.glsl` — boids compute pass
- `src/shaders/murmuration.vert.glsl` — particle vertex shader  
- `src/shaders/murmuration.frag.glsl` — particle fragment shader
- `src/scenes/murmuration/MurmurationScene.tsx`

---

#### `sacred_geom`

**What it is:** 3D sacred geometry wireframe. An icosahedron or Metatron's Cube structure, rotating, with glowing nodes at vertices.

**Visual:** `THREE.IcosahedronGeometry(1, 1)` (20 faces, subdivided once = 80 faces). `THREE.EdgesGeometry` for wireframe lines rendered as `LineSegments` with additive blending. Instanced spheres at each vertex (`THREE.SphereGeometry` small). Nested inner structure at scale 0.618 (golden ratio). Slow Z-axis rotation + slight X wobble. Beat = scale pulse. Tension = rotation speed and scale increase. On drop = brief wireframe explosion (scale to 3x, then snaps back).

**Files:**
- `src/scenes/sacred_geom/SacredGeomScene.tsx`

---

#### `dna_helix`

**What it is:** Double helix of instanced spheres. Very organic-geometric. Rotates and responds to tension.

**Visual:** Two helices, each with 60 spheres, on a parametric helix path. Cross-connecting rungs between the two helices every 10 steps. All rendered as `THREE.InstancedMesh` (120 spheres total, one instanced mesh). Helix axis rotates slowly. Tension = pitch of helix tightens (spheres wind closer together). Release = helix uncoils briefly.

**Files:**
- `src/scenes/dna_helix/DnaHelixScene.tsx`

---

### Back Layer — Micro Scale

---

#### `gravity_well`

**What it is:** A high-subdivision mesh deformed by moving mass points. Hypnotic, elegant.

**Visual:** `THREE.PlaneGeometry(4, 4, 120, 120)` — 14,400 vertices. Vertex shader deforms each vertex: `y -= sum(mass_i / (dist_i² + 0.1))` for 3 moving mass points. Mass point positions driven by time and audio. Camera looking at the plane from slightly above. Bass = mass point weight increases (deeper wells). Beat = sudden mass point jump (shockwave). Rendered as wireframe overlay + solid below for depth.

**Files:**
- `src/shaders/gravity_well.vert.glsl`
- `src/shaders/gravity_well.frag.glsl`
- `src/scenes/gravity_well/GravityWellScene.tsx`

---

#### `cell_forms`

**What it is:** Smooth metaball organic blobs — biological-looking forms that divide and merge.

**Visual:** 6 SDF sphere metaballs with independent slow movement paths. `smin()` smoothly merges them when close. Each blob moves on a Lissajous-like path in 3D space. When two blobs approach within threshold, they merge. When one gets large and tension is high, it divides (one ball becomes two, drifting apart). Rendered as raymarched fullscreen shader.

**Files:**
- `src/shaders/cell_forms.frag.glsl`
- `src/scenes/cell_forms/CellFormsScene.tsx`

---

### Mid Layer Additions

---

#### `god_rays`

**What it is:** Volumetric light shafts from a central point. Works over any back scene — additive blended on top.

**Visual:** Radial "god ray" technique: sample multiple points along a ray from pixel toward a central light source. At each sample, check if we're inside a "shadow" (computed from fbm noise, simulating cloud occlusion). Accumulate light contribution. Result: bright radial shafts with soft edges. Bass = light intensity. Beat = brief brightness burst. Central point position: `(0.5, 0.7)` on screen by default, drifts slowly.

**Files:**
- `src/shaders/god_rays.frag.glsl`
- `src/scenes/god_rays/GodRaysScene.tsx`

---

#### `energy_field`

**What it is:** Flowing force-field / magnetic field line visualization. Additive over any back scene.

**Visual:** Streamlines traced through a 2D curl noise field. 200 streamline seed points evenly distributed. Each streamline computed as a polyline following the velocity field. Rendered as thin bright lines with additive blending. Field direction slowly rotates with time. Bass = line brightness. Tension = field turbulence increases.

**Files:**
- `src/shaders/energy_field.frag.glsl`
- `src/scenes/energy_field/EnergyFieldScene.tsx`

---

## Part 3: Updated Conductor Phase Pools

```
sparse:   back=[star_field, galaxy, nebula, planet, black_hole]
          mid=[wormhole, aurora, ripple, god_rays]
          palette=[midnight, ash, ice]
          transitionDuration=1500

building: back=[city_grid, ocean, crystal_cave, wireframe_city, approaching_entity]
          mid=[aurora, kaleidoscope, tunnel, energy_field]
          palette=[midnight, amber, crimson]
          transitionDuration=1500

peak:     back=[cosmos_figure, murmuration, sacred_geom, ribbon_flow, dna_helix]
          mid=[plasma, fractal, lissajous, god_rays]
          palette=[neon, acid, solar, plasma]
          transitionDuration=1500

drop:     back=[black_hole, particle_universe, gravity_well, solar_system]
          mid=[fractal, lissajous]
          palette=[solar, neon, prism]
          transitionDuration=750

falling:  back=[cosmos_figure, approaching_entity, nebula, star_field, cell_forms]
          mid=[ripple, wormhole, aurora, energy_field]
          palette=[amber, crimson, plasma]
          transitionDuration=1500
```

New `SceneName` values to add:
`cosmos_figure | planet | black_hole | nebula | approaching_entity | city_grid | wireframe_city | ocean | galaxy | solar_system | murmuration | sacred_geom | dna_helix | gravity_well | cell_forms | god_rays | energy_field`

---

## Implementation Phases

### Phase 1 — Transition System + Priority Scenes

**New files:**
- `src/types/composition.ts` — add `TransitionType`, `backTransition` to `CompositionConfig`
- `src/shaders/trans_zoom_in.frag.glsl`
- `src/shaders/trans_zoom_out.frag.glsl`
- `src/shaders/trans_shatter.frag.glsl`
- `src/shaders/trans_dissolve.frag.glsl`
- `src/shaders/trans_warp.frag.glsl`
- `src/shaders/cosmos_figure.frag.glsl` + `src/scenes/cosmos_figure/CosmosFigureScene.tsx`
- `src/shaders/black_hole.frag.glsl` + `src/scenes/black_hole/BlackHoleScene.tsx`
- `src/shaders/planet.frag.glsl` + `src/scenes/planet/PlanetScene.tsx`
- `src/shaders/approaching_entity.frag.glsl` + `src/scenes/approaching_entity/ApproachingEntityScene.tsx`
- `src/shaders/nebula.frag.glsl` + `src/scenes/nebula/NebulaScene.tsx`

**Modified files:**
- `src/types/audio.ts` — add 17 new SceneName values
- `src/types/composition.ts` — TransitionType + backTransition
- `src/engine/narrative/Conductor.ts` — TRANSITION_MAP, expanded pools, transitionDuration
- `src/engine/narrative/__tests__/Conductor.test.ts`
- `src/scenes/LayerCompositor.tsx` — snapshot FBO, transition state machine, register new scenes

### Phase 2 — Cinematic Worlds

- `src/shaders/city_grid.frag.glsl` + component
- `src/scenes/wireframe_city/WireframeCityScene.tsx`
- `src/shaders/ocean.frag.glsl` + component
- `src/scenes/galaxy/GalaxyScene.tsx` + shaders
- `src/scenes/solar_system/SolarSystemScene.tsx`
- `src/shaders/nebula.frag.glsl` (already in Phase 1)
- Conductor: add Phase 2 scenes to pools, register in LayerCompositor

### Phase 3 — Living Organisms

- `src/scenes/murmuration/MurmurationScene.tsx` + GPGPU shaders
- `src/scenes/sacred_geom/SacredGeomScene.tsx`
- `src/shaders/gravity_well.vert.glsl` / `.frag.glsl` + component
- `src/scenes/dna_helix/DnaHelixScene.tsx`
- `src/shaders/cell_forms.frag.glsl` + component
- `src/shaders/god_rays.frag.glsl` + component
- `src/shaders/energy_field.frag.glsl` + component
- Conductor: add Phase 3 scenes to pools, register in LayerCompositor

---

## Non-Goals

- Photo-realistic rendering (no PBR, no shadow maps, no GLTF models)
- Real fluid simulation (too expensive — Gerstner waves approximate fluid)
- AI-generated textures
- More than 2 simultaneous scene layers
- Murmuration O(N²) true neighbor search (too expensive at 10k particles — replaced with a spatial hash bucket approach: each particle only checks neighbors in adjacent grid cells, capped at 16 neighbors per particle, computed in the GPGPU fragment shader)
