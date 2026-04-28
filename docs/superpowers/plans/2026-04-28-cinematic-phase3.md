# Cinematic Engine — Phase 3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 7 scenes — murmuration (GPGPU boids), sacred_geom (wireframe icosahedron), gravity_well (vertex deformation mesh), dna_helix (InstancedMesh double helix), cell_forms (raymarched metaballs), god_rays (volumetric light shafts, mid), energy_field (curl-noise streamlines, mid) — plus Conductor and LayerCompositor registration.

**Architecture:** murmuration uses ping-pong WebGLRenderTargets for GPU-side boid simulation (velocity compute → position integrate, both as fullscreen shader passes before LayerCompositor renders). sacred_geom, dna_helix are Three.js geometry scenes. gravity_well uses a custom vertex shader deforming a high-subdivision plane. cell_forms, god_rays, energy_field are fullscreen GLSL shaders. god_rays and energy_field go into mid pools (additive overlay over back layer). Conductor gains 5 new BackScene values, 2 new MidScene values.

**Tech Stack:** React 18 + TypeScript strict, Three.js 0.170, react-three-fiber v8, GLSL via vite-plugin-glsl (`#include "./utils.glsl"`), Vitest.

---

## File Map

**New files:**
- `src/shaders/murmuration_compute.frag.glsl`
- `src/shaders/murmuration.vert.glsl`
- `src/shaders/murmuration.frag.glsl`
- `src/scenes/murmuration/MurmurationScene.tsx`
- `src/scenes/sacred_geom/SacredGeomScene.tsx`
- `src/shaders/gravity_well.vert.glsl`
- `src/shaders/gravity_well.frag.glsl`
- `src/scenes/gravity_well/GravityWellScene.tsx`
- `src/scenes/dna_helix/DnaHelixScene.tsx`
- `src/shaders/cell_forms.frag.glsl`
- `src/scenes/cell_forms/CellFormsScene.tsx`
- `src/shaders/god_rays.frag.glsl`
- `src/scenes/god_rays/GodRaysScene.tsx`
- `src/shaders/energy_field.frag.glsl`
- `src/scenes/energy_field/EnergyFieldScene.tsx`

**Modified files:**
- `src/engine/narrative/Conductor.ts` — expand BackScene/MidScene types + phase pools
- `src/scenes/LayerCompositor.tsx` — register 7 new scenes in SceneForName

---

## Task 1: MurmurationScene (GPGPU Boids)

**Files:**
- Create: `src/shaders/murmuration_compute.frag.glsl`
- Create: `src/shaders/murmuration.vert.glsl`
- Create: `src/shaders/murmuration.frag.glsl`
- Create: `src/scenes/murmuration/MurmurationScene.tsx`

10,000 GPU particles forming a boid flock. Four 100×100 WebGLRenderTargets hold position/velocity as float textures. Each frame: (1) velocity compute shader reads pos+vel textures, applies separation/alignment/cohesion, writes new velocity; (2) position integrate shader reads pos+vel, writes new pos; (3) ping-pong swap; (4) Points mesh reads pos texture in vertex shader. Compute passes run in useFrame at priority 1, before LayerCompositor (priority 2).

- [ ] **Step 1: Create `src/shaders/murmuration_compute.frag.glsl`**

```glsl
varying vec2 vUv;

uniform sampler2D u_posTex;
uniform sampler2D u_velTex;
uniform float     u_time;
uniform float     u_bass;
uniform float     u_high;
uniform float     u_intensity;
uniform float     u_beatImpulse;
uniform float     u_tension;
uniform float     u_delta;

const float SEP_STR   = 0.55;
const float ALI_STR   = 0.22;
const float COH_STR   = 0.16;
const float MAX_SPEED = 0.9;
const float BOUNDS    = 2.8;
const float NEIGH_R   = 1.4;

float h21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 19.19);
  return fract(p.x * p.y);
}

void main() {
  vec3 pos = texture2D(u_posTex, vUv).xyz;
  vec3 vel = texture2D(u_velTex, vUv).xyz;

  vec3 sep   = vec3(0.0);
  vec3 ali   = vec3(0.0);
  vec3 coh   = vec3(0.0);
  float cnt  = 0.0;

  // Sample 16 random neighbours in texture-space offsets
  for (int i = 0; i < 16; i++) {
    float fi = float(i);
    vec2 off = vec2(
      sin(fi * 7.13  + u_time * 0.07) * 0.28,
      cos(fi * 11.71 + u_time * 0.07) * 0.28
    );
    vec2 sUv  = fract(vUv + off);
    vec3 nPos = texture2D(u_posTex, sUv).xyz;
    vec3 nVel = texture2D(u_velTex, sUv).xyz;
    vec3 diff = pos - nPos;
    float dist = length(diff);
    if (dist < NEIGH_R && dist > 0.001) {
      sep += normalize(diff) / (dist + 0.01);
      ali += nVel;
      coh += nPos;
      cnt += 1.0;
    }
  }

  if (cnt > 0.0) {
    float sepStr = SEP_STR * (1.0 + u_high * u_intensity * 0.6);
    float cohStr = COH_STR * (1.0 + u_bass * u_intensity * 0.5);
    vel += sep / cnt * sepStr;
    vel += (ali / cnt - vel) * ALI_STR;
    vel += (coh / cnt - pos) * cohStr;
  }

  // Beat: brief scatter impulse
  if (u_beatImpulse > 0.4) {
    float bh = h21(vUv + fract(vec2(u_time)));
    vel += vec3(bh * 2.0 - 1.0,
                h21(vUv + vec2(1.3)) * 2.0 - 1.0,
                h21(vUv + vec2(2.7)) * 2.0 - 1.0) * u_beatImpulse * 2.8;
  }

  // Boundary: steer toward origin when outside bounds
  vec3 bForce = -sign(pos) * max(vec3(0.0), abs(pos) - BOUNDS);
  vel += bForce * 0.45;

  // Speed limit
  float speed = length(vel);
  float maxSpd = MAX_SPEED * (1.0 + u_tension * 0.7);
  if (speed > maxSpd) vel = vel / speed * maxSpd;

  gl_FragColor = vec4(vel, 1.0);
}
```

- [ ] **Step 2: Create `src/shaders/murmuration.vert.glsl`**

```glsl
uniform sampler2D u_posTex;
uniform sampler2D u_velTex;
uniform float     u_intensity;
uniform float     u_beatImpulse;

attribute vec2 aTexUv;

varying float vSpeed;
varying float vBrightness;

void main() {
  vec3 pos  = texture2D(u_posTex, aTexUv).xyz;
  vec3 vel  = texture2D(u_velTex, aTexUv).xyz;
  float spd = length(vel);

  vSpeed      = spd;
  vBrightness = 0.3 + spd * 0.55 + u_beatImpulse * 0.25;

  gl_Position  = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = clamp(1.5 + spd * 1.8 * u_intensity, 0.5, 6.0);
}
```

- [ ] **Step 3: Create `src/shaders/murmuration.frag.glsl`**

```glsl
uniform vec3  u_color1;
uniform vec3  u_color2;
uniform float u_intensity;

varying float vSpeed;
varying float vBrightness;

void main() {
  vec2  coord = gl_PointCoord - 0.5;
  float r     = length(coord);
  if (r > 0.5) discard;

  float alpha = (1.0 - r * 2.0) * vBrightness;
  vec3  col   = mix(u_color1, u_color2, clamp(vSpeed * 0.7, 0.0, 1.0));

  gl_FragColor = vec4(col * alpha, alpha);
}
```

- [ ] **Step 4: Create `src/scenes/murmuration/MurmurationScene.tsx`**

```tsx
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree }                   from '@react-three/fiber'
import * as THREE                               from 'three'
import type { SceneProps }                      from '@/types/audio'
import tunnelVert           from '@/shaders/tunnel.vert.glsl'
import murmComputeFrag      from '@/shaders/murmuration_compute.frag.glsl'
import murmVert             from '@/shaders/murmuration.vert.glsl'
import murmFrag             from '@/shaders/murmuration.frag.glsl'

const TEX  = 100
const COUNT = TEX * TEX

function makeRT() {
  return new THREE.WebGLRenderTarget(TEX, TEX, {
    minFilter:    THREE.NearestFilter,
    magFilter:    THREE.NearestFilter,
    type:         THREE.HalfFloatType,
    format:       THREE.RGBAFormat,
    depthBuffer:  false,
  })
}

// Inline seed shaders — avoid extra .glsl files for one-time use
const SEED_POS_FRAG = `
  varying vec2 vUv;
  float h(float n){ return fract(sin(n)*43758.5453); }
  void main(){
    float id = vUv.y * float(${TEX}) + vUv.x;
    gl_FragColor = vec4(h(id*0.1+0.1)*6.0-3.0, h(id*0.1+0.2)*6.0-3.0, h(id*0.1+0.3)*6.0-3.0, 1.0);
  }
`
const SEED_VEL_FRAG = `
  varying vec2 vUv;
  float h(float n){ return fract(sin(n)*43758.5453); }
  void main(){
    float id = vUv.y * float(${TEX}) + vUv.x;
    gl_FragColor = vec4((h(id*0.2+1.1)-0.5)*0.4, (h(id*0.2+1.2)-0.5)*0.4, (h(id*0.2+1.3)-0.5)*0.4, 1.0);
  }
`
const POS_INT_FRAG = `
  uniform sampler2D u_posTex;
  uniform sampler2D u_velTex;
  uniform float     u_delta;
  varying vec2 vUv;
  void main(){
    vec3 p = texture2D(u_posTex, vUv).xyz;
    vec3 v = texture2D(u_velTex, vUv).xyz;
    gl_FragColor = vec4(p + v * u_delta, 1.0);
  }
`

export function MurmurationScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const { gl } = useThree()

  // Four ping-pong render targets
  const posA = useMemo(() => makeRT(), [])
  const posB = useMemo(() => makeRT(), [])
  const velA = useMemo(() => makeRT(), [])
  const velB = useMemo(() => makeRT(), [])

  // Track current read/write pair as a ref (avoids React state)
  const pingRef = useRef({ posRead: posA, posWrite: posB, velRead: velA, velWrite: velB })

  // Offline scene + camera for compute passes
  const [computeScene] = useState(() => new THREE.Scene())
  const [computeCamera] = useState(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))
  const computeQuadRef = useRef<THREE.Mesh | null>(null)

  // Velocity compute material
  const velMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader:   tunnelVert,
    fragmentShader: murmComputeFrag,
    uniforms: {
      u_posTex:      { value: null as THREE.Texture | null },
      u_velTex:      { value: null as THREE.Texture | null },
      u_time:        { value: 0 },
      u_bass:        { value: 0 },
      u_high:        { value: 0 },
      u_intensity:   { value: 1 },
      u_beatImpulse: { value: 0 },
      u_tension:     { value: 0 },
      u_delta:       { value: 0.016 },
    },
    depthWrite: false,
    depthTest:  false,
  }), [])

  // Position integrate material (inline GLSL)
  const posMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader:   tunnelVert,
    fragmentShader: POS_INT_FRAG,
    uniforms: {
      u_posTex: { value: null as THREE.Texture | null },
      u_velTex: { value: null as THREE.Texture | null },
      u_delta:  { value: 0.016 },
    },
    depthWrite: false,
    depthTest:  false,
  }), [])

  // Particle render material
  const renderMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader:   murmVert,
    fragmentShader: murmFrag,
    uniforms: {
      u_posTex:      { value: null as THREE.Texture | null },
      u_velTex:      { value: null as THREE.Texture | null },
      u_intensity:   { value: 1 },
      u_beatImpulse: { value: 0 },
      u_color1:      { value: new THREE.Color(palette[1]) },
      u_color2:      { value: new THREE.Color(palette[2]) },
    },
    transparent: true,
    depthWrite:  false,
    depthTest:   false,
    blending:    THREE.AdditiveBlending,
  }), []) // eslint-disable-line react-hooks/exhaustive-deps

  // Build particle geometry: dummy positions + per-particle texcoord
  const particleGeo = useMemo(() => {
    const positions = new Float32Array(COUNT * 3)
    const texUvs    = new Float32Array(COUNT * 2)
    for (let i = 0; i < COUNT; i++) {
      const x = i % TEX
      const y = Math.floor(i / TEX)
      texUvs[i * 2]     = (x + 0.5) / TEX
      texUvs[i * 2 + 1] = (y + 0.5) / TEX
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aTexUv',   new THREE.BufferAttribute(texUvs,    2))
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 5)
    return geo
  }, [])

  // Setup compute quad + seed render targets
  useEffect(() => {
    const geo  = new THREE.PlaneGeometry(2, 2)
    const mesh = new THREE.Mesh(geo, velMat)
    computeScene.add(mesh)
    computeQuadRef.current = mesh

    // Seed helper
    const seedScene  = new THREE.Scene()
    const seedCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

    const runSeed = (frag: string, targets: THREE.WebGLRenderTarget[]) => {
      const mat  = new THREE.ShaderMaterial({ vertexShader: tunnelVert, fragmentShader: frag, depthWrite: false, depthTest: false })
      const smsh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
      seedScene.add(smsh)
      targets.forEach(rt => {
        gl.setRenderTarget(rt)
        gl.clear()
        gl.render(seedScene, seedCamera)
      })
      seedScene.remove(smsh)
      smsh.geometry.dispose()
      mat.dispose()
    }

    runSeed(SEED_POS_FRAG, [posA, posB])
    runSeed(SEED_VEL_FRAG, [velA, velB])
    gl.setRenderTarget(null)

    // Initialise render material texture
    renderMat.uniforms.u_posTex.value = posA.texture
    renderMat.uniforms.u_velTex.value = velA.texture

    return () => {
      computeScene.remove(mesh)
      geo.dispose()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Cleanup RTs on unmount
  useEffect(() => () => {
    posA.dispose(); posB.dispose(); velA.dispose(); velB.dispose()
    velMat.dispose(); posMat.dispose(); renderMat.dispose()
    particleGeo.dispose()
  }, [posA, posB, velA, velB, velMat, posMat, renderMat, particleGeo])

  // Compute passes run at priority 1, before LayerCompositor (priority 2)
  useFrame(({ clock }, delta) => {
    const { posRead, posWrite, velRead, velWrite } = pingRef.current
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)

    // 1. Velocity compute: read posRead + velRead → write velWrite
    const vu = velMat.uniforms
    vu.u_posTex.value      = posRead.texture
    vu.u_velTex.value      = velRead.texture
    vu.u_time.value        = t
    vu.u_bass.value        = bands.bass
    vu.u_high.value        = bands.high
    vu.u_intensity.value   = intensity
    vu.u_beatImpulse.value = beatImpulse
    vu.u_tension.value     = tension
    vu.u_delta.value       = dt

    const quad = computeQuadRef.current
    if (!quad) return
    quad.material = velMat
    gl.setRenderTarget(velWrite)
    gl.render(computeScene, computeCamera)

    // 2. Position integrate: read posRead + velWrite → write posWrite
    const pu = posMat.uniforms
    pu.u_posTex.value = posRead.texture
    pu.u_velTex.value = velWrite.texture
    pu.u_delta.value  = dt

    quad.material = posMat
    gl.setRenderTarget(posWrite)
    gl.render(computeScene, computeCamera)

    gl.setRenderTarget(null)

    // 3. Ping-pong swap
    pingRef.current = {
      posRead:  posWrite,
      posWrite: posRead,
      velRead:  velWrite,
      velWrite: velRead,
    }

    // 4. Update render material with fresh positions + velocities
    renderMat.uniforms.u_posTex.value      = posWrite.texture
    renderMat.uniforms.u_velTex.value      = velWrite.texture
    renderMat.uniforms.u_intensity.value   = intensity
    renderMat.uniforms.u_beatImpulse.value = beatImpulse
    renderMat.uniforms.u_color1.value.set(palette[1])
    renderMat.uniforms.u_color2.value.set(palette[2])
  }, 1)

  return (
    <points frustumCulled={false}>
      <primitive object={particleGeo} attach="geometry" />
      <primitive object={renderMat}   attach="material" />
    </points>
  )
}
```

- [ ] **Step 5: Verify TypeScript**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1 | grep -E "murmur|error" | head -20
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/shaders/murmuration_compute.frag.glsl src/shaders/murmuration.vert.glsl src/shaders/murmuration.frag.glsl src/scenes/murmuration/MurmurationScene.tsx
git commit -m "feat(scene): murmuration — 10k GPGPU boids with ping-pong float textures"
```

---

## Task 2: SacredGeomScene

**Files:**
- Create: `src/scenes/sacred_geom/SacredGeomScene.tsx`

Animated wireframe sacred geometry. Outer `IcosahedronGeometry(1, 1)` + inner `IcosahedronGeometry(0.618, 1)` — both rendered as `LineSegments` via `EdgesGeometry`. Nested groups rotate at different speeds. Beat causes scale pulse. Inner structure uses golden-ratio scale (0.618). Pure Three.js geometry, no custom shaders.

- [ ] **Step 1: Create `src/scenes/sacred_geom/SacredGeomScene.tsx`**

```tsx
import { useEffect, useMemo, useRef } from 'react'
import { useFrame }                   from '@react-three/fiber'
import * as THREE                     from 'three'
import type { SceneProps }            from '@/types/audio'

export function SacredGeomScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const outerRef = useRef<THREE.Group>(null!)
  const innerRef = useRef<THREE.Group>(null!)

  const { outerLines, innerLines, outerMat, innerMat } = useMemo(() => {
    const outerGeo  = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.0,  1))
    const innerGeo  = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.618, 1))

    const outerMat = new THREE.LineBasicMaterial({
      color:       new THREE.Color(palette[2]),
      transparent: true,
      opacity:     0.80,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    })
    const innerMat = new THREE.LineBasicMaterial({
      color:       new THREE.Color(palette[1]),
      transparent: true,
      opacity:     0.50,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    })

    return {
      outerLines: new THREE.LineSegments(outerGeo, outerMat),
      innerLines: new THREE.LineSegments(innerGeo, innerMat),
      outerMat,
      innerMat,
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const og = outerRef.current
    const ig = innerRef.current
    if (!og || !ig) return
    og.add(outerLines)
    ig.add(innerLines)
    return () => {
      og.remove(outerLines)
      ig.remove(innerLines)
      outerLines.geometry.dispose()
      innerLines.geometry.dispose()
      outerMat.dispose()
      innerMat.dispose()
    }
  }, [outerLines, innerLines, outerMat, innerMat])

  useFrame(({ clock }) => {
    const t     = clock.getElapsedTime()
    const outer = outerRef.current
    const inner = innerRef.current
    if (!outer || !inner) return

    const speedMult = 1.0 + tension * 0.5

    // Outer: slow rotation on all axes
    outer.rotation.y = t * 0.10 * speedMult
    outer.rotation.x = t * 0.07 * speedMult + Math.sin(t * 0.3) * 0.15
    outer.rotation.z = t * 0.04 * speedMult

    // Inner: counter-rotates on Y, same X/Z
    inner.rotation.y = -t * 0.15 * speedMult
    inner.rotation.x = outer.rotation.x
    inner.rotation.z = outer.rotation.z

    // Scale pulse on beat
    const scale = 1.0 + beatImpulse * 0.35 + bands.bass * intensity * 0.12
    outer.scale.setScalar(scale)
    inner.scale.setScalar(scale)

    // Color updates
    outerMat.color.set(palette[2])
    innerMat.color.set(palette[1])
    outerMat.opacity = 0.55 + bands.bass * intensity * 0.3 + beatImpulse * 0.25
    innerMat.opacity = 0.35 + bands.bass * intensity * 0.2 + beatImpulse * 0.15
  })

  return (
    <>
      <group ref={outerRef} />
      <group ref={innerRef} />
    </>
  )
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1 | grep -E "sacred|error" | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/scenes/sacred_geom/SacredGeomScene.tsx
git commit -m "feat(scene): sacred_geom — icosahedron wireframe at golden ratio, counter-rotating layers"
```

---

## Task 3: GravityWellScene

**Files:**
- Create: `src/shaders/gravity_well.vert.glsl`
- Create: `src/shaders/gravity_well.frag.glsl`
- Create: `src/scenes/gravity_well/GravityWellScene.tsx`

High-subdivision plane (120×120 segments) deformed by 3 orbiting mass points. The vertex shader reads 3 `vec2` uniforms (XZ positions of mass points) and pulls each vertex downward proportional to `mass / (dist² + epsilon)`. A wireframe overlay mesh uses the same geometry to show the grid. Camera sits slightly above looking down.

- [ ] **Step 1: Create `src/shaders/gravity_well.vert.glsl`**

```glsl
uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;

uniform vec2 u_mass0;
uniform vec2 u_mass1;
uniform vec2 u_mass2;

varying float vDepth;

void main() {
  vec2 xz = vec2(position.x, position.z);

  float w = 0.28 + u_bass * u_intensity * 0.55 + u_beatImpulse * 0.9;

  float d0 = dot(xz - u_mass0, xz - u_mass0);
  float d1 = dot(xz - u_mass1, xz - u_mass1);
  float d2 = dot(xz - u_mass2, xz - u_mass2);

  float disp = -(w / (d0 + 0.14) + w * 0.7 / (d1 + 0.14) + w * 0.5 / (d2 + 0.14));
  disp = clamp(disp, -3.2, 0.0);

  vDepth = -disp;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, disp, position.z, 1.0);
}
```

- [ ] **Step 2: Create `src/shaders/gravity_well.frag.glsl`**

```glsl
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;

varying float vDepth;

void main() {
  float t   = clamp(vDepth * 0.6, 0.0, 1.0);
  vec3  col = mix(u_color0 * 0.18, u_color1, t);
  col      += u_color2 * clamp(vDepth * vDepth * 0.2, 0.0, 1.0);
  col      += u_beatImpulse * u_color2 * clamp(vDepth * 0.4, 0.0, 1.0);
  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 0.92);
}
```

- [ ] **Step 3: Create `src/scenes/gravity_well/GravityWellScene.tsx`**

```tsx
import { useEffect, useMemo, useRef } from 'react'
import { useFrame }                   from '@react-three/fiber'
import * as THREE                     from 'three'
import type { SceneProps }            from '@/types/audio'
import gravityVert from '@/shaders/gravity_well.vert.glsl'
import gravityFrag from '@/shaders/gravity_well.frag.glsl'

export function GravityWellScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const solidRef = useRef<THREE.Mesh>(null!)
  const wireRef  = useRef<THREE.Mesh>(null!)

  // Reused Vector2 refs — no per-frame allocation
  const m0 = useRef(new THREE.Vector2())
  const m1 = useRef(new THREE.Vector2())
  const m2 = useRef(new THREE.Vector2())

  const { solidMat, wireMat } = useMemo(() => {
    const solidMat = new THREE.ShaderMaterial({
      vertexShader:   gravityVert,
      fragmentShader: gravityFrag,
      uniforms: {
        u_time:        { value: 0 },
        u_bass:        { value: 0 },
        u_intensity:   { value: 1 },
        u_beatImpulse: { value: 0 },
        u_tension:     { value: 0 },
        u_mass0:       { value: new THREE.Vector2() },
        u_mass1:       { value: new THREE.Vector2() },
        u_mass2:       { value: new THREE.Vector2() },
        u_color0:      { value: new THREE.Color(palette[0]) },
        u_color1:      { value: new THREE.Color(palette[1]) },
        u_color2:      { value: new THREE.Color(palette[2]) },
      },
      side:        THREE.DoubleSide,
      transparent: true,
    })
    const wireMat = new THREE.MeshBasicMaterial({
      color:       new THREE.Color(palette[2]).multiplyScalar(0.35),
      wireframe:   true,
      transparent: true,
      opacity:     0.25,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    })
    return { solidMat, wireMat }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { solidMat.dispose(); wireMat.dispose() }, [solidMat, wireMat])

  useFrame(({ clock, camera }) => {
    const t = clock.getElapsedTime()

    // 3 mass points on Lissajous paths — no allocation
    m0.current.set(Math.sin(t * 0.31) * 1.5, Math.cos(t * 0.47) * 1.5)
    m1.current.set(Math.cos(t * 0.53) * 1.2, Math.sin(t * 0.29) * 1.2)
    m2.current.set(Math.sin(t * 0.71 + 1.2) * 0.9, Math.cos(t * 0.61) * 0.9)

    const u = solidMat.uniforms
    u.u_time.value        = t
    u.u_bass.value        = bands.bass
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_tension.value     = tension
    u.u_mass0.value.copy(m0.current)
    u.u_mass1.value.copy(m1.current)
    u.u_mass2.value.copy(m2.current)
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])

    wireMat.color.set(new THREE.Color(palette[2]).multiplyScalar(0.35))

    // Slow camera orbit slightly above the plane
    camera.position.set(
      Math.sin(t * 0.04) * 0.8,
      3.2,
      3.5 + Math.cos(t * 0.04) * 0.3
    )
    camera.lookAt(0, -0.5, 0)
  })

  return (
    <>
      <mesh ref={solidRef} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8, 8, 120, 120]} />
        <primitive object={solidMat} attach="material" />
      </mesh>
      <mesh ref={wireRef} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8, 8, 120, 120]} />
        <primitive object={wireMat} attach="material" />
      </mesh>
    </>
  )
}
```

- [ ] **Step 4: Verify TypeScript**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1 | grep -E "gravity|error" | head -20
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/shaders/gravity_well.vert.glsl src/shaders/gravity_well.frag.glsl src/scenes/gravity_well/GravityWellScene.tsx
git commit -m "feat(scene): gravity_well — 120×120 plane deformed by 3 orbiting mass points"
```

---

## Task 4: DnaHelixScene

**Files:**
- Create: `src/scenes/dna_helix/DnaHelixScene.tsx`

Two helices, each with 60 spheres, on a parametric helix path — 120 total sphere instances via `THREE.InstancedMesh`. 6 connecting rungs (every 10 steps) as `THREE.LineSegments` with a pre-allocated buffer updated each frame. Tension tightens the helix pitch. Helix group rotates slowly on Y.

- [ ] **Step 1: Create `src/scenes/dna_helix/DnaHelixScene.tsx`**

```tsx
import { useEffect, useMemo, useRef } from 'react'
import { useFrame }                   from '@react-three/fiber'
import * as THREE                     from 'three'
import type { SceneProps }            from '@/types/audio'

const STEPS   = 60   // spheres per strand
const RUNGS   = 6    // cross-connections (every 10 steps)
const RADIUS  = 0.55

export function DnaHelixScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const groupRef = useRef<THREE.Group>(null!)
  const meshRef  = useRef<THREE.InstancedMesh | null>(null)
  const rungsRef = useRef<THREE.LineSegments | null>(null)
  const dummy    = useMemo(() => new THREE.Object3D(), [])

  // Pre-allocated rung position buffer (6 rungs × 2 endpoints × 3 floats)
  const rungPositions = useMemo(() => new Float32Array(RUNGS * 2 * 3), [])
  const rungGeoRef    = useRef<THREE.BufferGeometry | null>(null)

  useEffect(() => {
    const group = groupRef.current
    if (!group) return

    // InstancedMesh: 120 spheres (60 per strand)
    const sGeo = new THREE.SphereGeometry(0.08, 8, 8)
    const sMat = new THREE.MeshBasicMaterial({
      color:       new THREE.Color(palette[1]),
      transparent: true,
      opacity:     0.85,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    })
    const mesh = new THREE.InstancedMesh(sGeo, sMat, STEPS * 2)
    mesh.frustumCulled = false
    group.add(mesh)
    meshRef.current = mesh

    // Rung LineSegments
    const rGeo = new THREE.BufferGeometry()
    const attr  = new THREE.BufferAttribute(rungPositions, 3)
    attr.setUsage(THREE.DynamicDrawUsage)
    rGeo.setAttribute('position', attr)
    const rMat  = new THREE.LineBasicMaterial({
      color:       new THREE.Color(palette[2]),
      transparent: true,
      opacity:     0.6,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    })
    const rungs = new THREE.LineSegments(rGeo, rMat)
    group.add(rungs)
    rungsRef.current = rungs
    rungGeoRef.current = rGeo

    return () => {
      group.remove(mesh)
      group.remove(rungs)
      sGeo.dispose()
      sMat.dispose()
      rGeo.dispose()
      rMat.dispose()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    const group = groupRef.current
    const mesh  = meshRef.current
    const rungs = rungsRef.current
    const rGeo  = rungGeoRef.current
    if (!group || !mesh || !rungs || !rGeo) return

    const t        = clock.getElapsedTime()
    const pitch    = 0.12 + tension * 0.06   // height per step; tightens with tension
    const turns    = 0.22 + tension * 0.04   // radians per step
    const totalH   = STEPS * pitch
    const offset   = t * 0.3                 // slow scroll animation

    // Update instance matrices
    for (let i = 0; i < STEPS; i++) {
      const angle = i * turns + offset
      const y     = i * pitch - totalH * 0.5

      // Strand 1
      dummy.position.set(RADIUS * Math.cos(angle), y, RADIUS * Math.sin(angle))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)

      // Strand 2 (offset by π)
      dummy.position.set(RADIUS * Math.cos(angle + Math.PI), y, RADIUS * Math.sin(angle + Math.PI))
      dummy.updateMatrix()
      mesh.setMatrixAt(i + STEPS, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true

    // Beat pulse: scale the group
    const scale = 1.0 + beatImpulse * 0.28 + bands.bass * intensity * 0.08
    group.scale.setScalar(scale)
    group.rotation.y = t * 0.12

    // Update rung positions (every 10 steps)
    const pos = rungPositions
    for (let r = 0; r < RUNGS; r++) {
      const i     = r * 10
      const angle = i * turns + offset
      const y     = i * pitch - totalH * 0.5
      const base  = r * 6

      // Strand 1 endpoint
      pos[base + 0] = RADIUS * Math.cos(angle)
      pos[base + 1] = y
      pos[base + 2] = RADIUS * Math.sin(angle)

      // Strand 2 endpoint
      pos[base + 3] = RADIUS * Math.cos(angle + Math.PI)
      pos[base + 4] = y
      pos[base + 5] = RADIUS * Math.sin(angle + Math.PI)
    }
    const attr = rGeo.attributes.position as THREE.BufferAttribute
    attr.needsUpdate = true
  })

  return <group ref={groupRef} />
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1 | grep -E "dna|helix|error" | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/scenes/dna_helix/DnaHelixScene.tsx
git commit -m "feat(scene): dna_helix — InstancedMesh double helix with rung connections, tension-controlled pitch"
```

---

## Task 5: CellFormsScene

**Files:**
- Create: `src/shaders/cell_forms.frag.glsl`
- Create: `src/scenes/cell_forms/CellFormsScene.tsx`

6 SDF sphere metaballs on independent Lissajous paths, merged with polynomial `smin()`. Fullscreen raymarching in 64 steps. Bass increases blob radius. Normal estimated by finite differences. Diffuse + specular lighting.

- [ ] **Step 1: Create `src/shaders/cell_forms.frag.glsl`**

```glsl
varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

// Polynomial smooth min
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdSphere(vec3 p, float r) { return length(p) - r; }

// Each blob on a Lissajous path
vec3 blobCenter(float idx, float t) {
  float a = t * (0.29 + idx * 0.17) + idx * 1.1;
  float b = t * (0.41 + idx * 0.13) + idx * 2.3;
  float c = t * (0.23 + idx * 0.21) + idx * 0.7;
  return vec3(sin(a) * 0.9, cos(b) * 0.7, sin(c) * 0.8);
}

float scene(vec3 p, float t) {
  float r = 0.30 + u_bass * u_intensity * 0.09 + u_beatImpulse * 0.04;
  float d = sdSphere(p - blobCenter(0.0, t), r);
  d = smin(d, sdSphere(p - blobCenter(1.0, t), r * 0.88), 0.38);
  d = smin(d, sdSphere(p - blobCenter(2.0, t), r * 0.92), 0.38);
  d = smin(d, sdSphere(p - blobCenter(3.0, t), r * 0.78), 0.38);
  d = smin(d, sdSphere(p - blobCenter(4.0, t), r * 0.95), 0.38);
  d = smin(d, sdSphere(p - blobCenter(5.0, t), r * 0.82), 0.38);
  return d;
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  ndc.x *= 16.0 / 9.0;

  vec3 ro = vec3(0.0, 0.0, 3.5);
  vec3 rd = normalize(vec3(ndc, -1.8));

  float t = u_time * (0.8 + u_tension * 0.3);

  // Raymarching
  float dist = 0.0;
  float d    = 0.0;
  for (int i = 0; i < 64; i++) {
    d = scene(ro + rd * dist, t);
    if (abs(d) < 0.002 || dist > 9.0) break;
    dist += d * 0.75;
  }

  if (dist >= 9.0) {
    gl_FragColor = vec4(u_color0 * 0.04, 1.0);
    return;
  }

  vec3  p  = ro + rd * dist;
  vec2  e  = vec2(0.002, 0.0);
  vec3  n  = normalize(vec3(
    scene(p + e.xyy, t) - scene(p - e.xyy, t),
    scene(p + e.yxy, t) - scene(p - e.yxy, t),
    scene(p + e.yyx, t) - scene(p - e.yyx, t)
  ));

  vec3  lDir = normalize(vec3(0.6, 1.2, 0.8));
  float diff = max(0.0, dot(n, lDir));
  float spec = pow(max(0.0, dot(reflect(-lDir, n), -rd)), 28.0);

  vec3 col = u_color0 * 0.12 + u_color1 * diff * 0.8 + u_color2 * spec * (0.45 + u_intensity * 0.4);
  col += u_beatImpulse * u_color2 * 0.25;

  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
}
```

- [ ] **Step 2: Create `src/scenes/cell_forms/CellFormsScene.tsx`**

```tsx
import { useMemo, useRef } from 'react'
import { useFrame }        from '@react-three/fiber'
import * as THREE          from 'three'
import type { SceneProps } from '@/types/audio'
import tunnelVert    from '@/shaders/tunnel.vert.glsl'
import cellFormsFrag from '@/shaders/cell_forms.frag.glsl'

export function CellFormsScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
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
        fragmentShader={cellFormsFrag}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add src/shaders/cell_forms.frag.glsl src/scenes/cell_forms/CellFormsScene.tsx
git commit -m "feat(scene): cell_forms — 6 SDF metaballs with smin blending, 64-step raymarching"
```

---

## Task 6: GodRaysScene (mid layer)

**Files:**
- Create: `src/shaders/god_rays.frag.glsl`
- Create: `src/scenes/god_rays/GodRaysScene.tsx`

Volumetric light shafts radiate from a slowly drifting screen-space light source. 16 samples march from each pixel toward the light, checking `_fbm` noise for "cloud shadow". Additive blended — designed to overlay any back layer. Output has alpha so compositor can blend.

- [ ] **Step 1: Create `src/shaders/god_rays.frag.glsl`**

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform vec3  u_color2;

void main() {
  // Light source: drifts slowly around center-upper area
  vec2 lightPos = vec2(
    0.5 + sin(u_time * 0.09) * 0.14,
    0.72 + cos(u_time * 0.07) * 0.06
  );

  vec2  toLight = lightPos - vUv;
  float dist    = length(toLight);
  if (dist < 0.001) { gl_FragColor = vec4(0.0); return; }

  vec2  step_  = toLight / float(16);
  float accum  = 0.0;
  vec2  sample = vUv;

  for (int i = 0; i < 16; i++) {
    sample += step_;
    // Cloud shadow: above threshold = lit
    float noise = _fbm(sample * (3.0 + u_tension * 1.5) + vec2(u_time * 0.018));
    accum += step(0.42, noise);
  }
  accum /= 16.0;

  float falloff  = 1.0 - clamp(dist * 1.35, 0.0, 1.0);
  float rays     = accum * falloff;

  float bright = (0.18 + u_bass * u_intensity * 0.45) * (1.0 + u_beatImpulse * 1.3);
  vec3  col    = u_color2 * rays * bright;
  float alpha  = rays * bright * 0.75;

  gl_FragColor = vec4(clamp(col, 0.0, 2.0), clamp(alpha, 0.0, 1.0));
}
```

- [ ] **Step 2: Create `src/scenes/god_rays/GodRaysScene.tsx`**

```tsx
import { useMemo, useRef } from 'react'
import { useFrame }        from '@react-three/fiber'
import * as THREE          from 'three'
import type { SceneProps } from '@/types/audio'
import tunnelVert  from '@/shaders/tunnel.vert.glsl'
import godRaysFrag from '@/shaders/god_rays.frag.glsl'

export function GodRaysScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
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
    u.u_color2.value.set(palette[2])
  })

  return (
    <mesh scale={[2, 2, 1]}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={tunnelVert}
        fragmentShader={godRaysFrag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        depthTest={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add src/shaders/god_rays.frag.glsl src/scenes/god_rays/GodRaysScene.tsx
git commit -m "feat(scene): god_rays — volumetric light shafts via 16-sample radial march (mid layer)"
```

---

## Task 7: EnergyFieldScene (mid layer)

**Files:**
- Create: `src/shaders/energy_field.frag.glsl`
- Create: `src/scenes/energy_field/EnergyFieldScene.tsx`

Flowing electromagnetic field lines visualised using a domain-warped `_fbm` noise field. 8 steps of streamline marching produce streak-like field lines. Additive blending — mid layer overlay.

- [ ] **Step 1: Create `src/shaders/energy_field.frag.glsl`**

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform vec3  u_color1;
uniform vec3  u_color2;

void main() {
  vec2 p = vUv * 2.0 - 1.0;

  // Slow field rotation
  float rot = u_time * 0.05;
  float cr = cos(rot), sr = sin(rot);
  p = vec2(cr * p.x - sr * p.y, sr * p.x + cr * p.y);

  float turb = 1.3 + u_tension * 0.9;

  // 8-step streamline: follow local field direction
  vec2  sample = p;
  float lineVal = 0.0;
  for (int i = 0; i < 8; i++) {
    vec2 dir = vec2(
      _fbm(sample * turb + vec2(0.31)) - 0.5,
      _fbm(sample * turb + vec2(1.73)) - 0.5
    );
    float dlen = length(dir);
    if (dlen > 0.001) dir /= dlen;
    sample += dir * 0.045;
    float d = abs(_fbm(sample * turb) - 0.5);
    lineVal += 1.0 - smoothstep(0.0, 0.065, d);
  }
  lineVal /= 8.0;

  float bright = (0.22 + u_bass * u_intensity * 0.4) * (1.0 + u_beatImpulse);
  vec3  col    = mix(u_color1, u_color2, lineVal) * lineVal * bright;
  float alpha  = lineVal * bright * 0.82;

  gl_FragColor = vec4(clamp(col, 0.0, 2.0), clamp(alpha, 0.0, 1.0));
}
```

- [ ] **Step 2: Create `src/scenes/energy_field/EnergyFieldScene.tsx`**

```tsx
import { useMemo, useRef } from 'react'
import { useFrame }        from '@react-three/fiber'
import * as THREE          from 'three'
import type { SceneProps } from '@/types/audio'
import tunnelVert      from '@/shaders/tunnel.vert.glsl'
import energyFieldFrag from '@/shaders/energy_field.frag.glsl'

export function EnergyFieldScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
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
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])
  })

  return (
    <mesh scale={[2, 2, 1]}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={tunnelVert}
        fragmentShader={energyFieldFrag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        depthTest={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add src/shaders/energy_field.frag.glsl src/scenes/energy_field/EnergyFieldScene.tsx
git commit -m "feat(scene): energy_field — curl-noise streamline field, additive mid layer"
```

---

## Task 8: Conductor Phase 3 Update

**Files:**
- Modify: `src/engine/narrative/Conductor.ts`

Expand `BackScene` with 5 new scenes; expand `MidScene` with 2 new scenes; add Phase 3 scenes to appropriate phase pools; add new transition pairs.

- [ ] **Step 1: Read `src/engine/narrative/Conductor.ts`**

Read the full file before editing.

- [ ] **Step 2: Expand `BackScene` type**

Current last line of BackScene:
```ts
  | 'galaxy' | 'solar_system' | 'city_grid' | 'wireframe_city' | 'ocean'>
```

Replace with:
```ts
  | 'galaxy' | 'solar_system' | 'city_grid' | 'wireframe_city' | 'ocean'
  | 'murmuration' | 'sacred_geom' | 'gravity_well' | 'dna_helix' | 'cell_forms'>
```

- [ ] **Step 3: Expand `MidScene` type**

Current:
```ts
type MidScene = Extract<SceneName,
  | 'plasma' | 'kaleidoscope' | 'wormhole' | 'tunnel'
  | 'aurora' | 'ripple' | 'fractal' | 'lissajous'>
```

Replace with:
```ts
type MidScene = Extract<SceneName,
  | 'plasma' | 'kaleidoscope' | 'wormhole' | 'tunnel'
  | 'aurora' | 'ripple' | 'fractal' | 'lissajous'
  | 'god_rays' | 'energy_field'>
```

- [ ] **Step 4: Update `PHASE_TARGETS` pools**

**sparse** — add `god_rays` to midPool:
```ts
midPool: ['wormhole', 'aurora', 'ripple', 'god_rays'],
```

**building** — add `energy_field` to midPool:
```ts
midPool: ['aurora', 'kaleidoscope', 'tunnel', 'energy_field'],
```

**peak** — add `murmuration`, `sacred_geom`, `dna_helix` to backPool; add `god_rays` to midPool:
```ts
backPool: ['particle_universe', 'ribbon_flow', 'figure', 'cosmos_figure', 'murmuration', 'sacred_geom', 'dna_helix'],
midPool:  ['plasma', 'fractal', 'lissajous', 'god_rays'],
```

**drop** — add `gravity_well` to backPool:
```ts
backPool: ['particle_universe', 'ribbon_flow', 'black_hole', 'galaxy', 'gravity_well'],
```

**falling** — add `cell_forms` to backPool; add `energy_field` to midPool:
```ts
backPool: ['figure', 'morphing_entity', 'crystal_cave', 'cosmos_figure', 'approaching_entity', 'nebula', 'cell_forms'],
midPool:  ['ripple', 'wormhole', 'aurora', 'energy_field'],
```

- [ ] **Step 5: Add transition map entries**

After the last entry in `TRANSITION_MAP`, add:
```ts
  'cosmos_figure->sacred_geom':  'dissolve',
  'sacred_geom->gravity_well':   'zoom_in',
  'dna_helix->cell_forms':       'dissolve',
  'gravity_well->black_hole':    'zoom_in',
```

- [ ] **Step 6: Verify TypeScript — zero errors**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1
```

Expected: zero errors.

- [ ] **Step 7: Run tests — all pass**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm test 2>&1 | tail -8
```

Expected: all tests pass. (Existing tests use `toContain` which works when pools grow.)

- [ ] **Step 8: Commit**

```bash
git add src/engine/narrative/Conductor.ts
git commit -m "feat(conductor): Phase 3 pools — murmuration, sacred_geom, gravity_well, dna_helix, cell_forms, god_rays, energy_field"
```

---

## Task 9: LayerCompositor Phase 3 Registration

**Files:**
- Modify: `src/scenes/LayerCompositor.tsx`

Register all 7 new Phase 3 scenes in `SceneForName`.

- [ ] **Step 1: Add 7 imports to `src/scenes/LayerCompositor.tsx`**

Add these imports in alphabetical order among the existing scene imports:

```ts
import { CellFormsScene }   from './cell_forms/CellFormsScene'
import { DnaHelixScene }    from './dna_helix/DnaHelixScene'
import { EnergyFieldScene } from './energy_field/EnergyFieldScene'
import { GodRaysScene }     from './god_rays/GodRaysScene'
import { GravityWellScene } from './gravity_well/GravityWellScene'
import { MurmurationScene } from './murmuration/MurmurationScene'
import { SacredGeomScene }  from './sacred_geom/SacredGeomScene'
```

- [ ] **Step 2: Add 7 cases to `SceneForName` switch**

```tsx
case 'cell_forms':    return <CellFormsScene    {...props} />
case 'dna_helix':     return <DnaHelixScene     {...props} />
case 'energy_field':  return <EnergyFieldScene  {...props} />
case 'god_rays':      return <GodRaysScene       {...props} />
case 'gravity_well':  return <GravityWellScene  {...props} />
case 'murmuration':   return <MurmurationScene  {...props} />
case 'sacred_geom':   return <SacredGeomScene   {...props} />
```

- [ ] **Step 3: Verify TypeScript — zero errors**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1
```

Expected: zero errors.

- [ ] **Step 4: Run full test suite**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm test 2>&1 | tail -8
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/scenes/LayerCompositor.tsx
git commit -m "feat(compositor): register Phase 3 scenes — murmuration, sacred_geom, gravity_well, dna_helix, cell_forms, god_rays, energy_field"
```

---

## Self-Review Checklist

**Spec coverage:**
- ✅ murmuration: 10k GPGPU boids, ping-pong RTs, velocity compute + position integrate, priority 1 useFrame
- ✅ sacred_geom: IcosahedronGeometry(1,1) wireframe + inner at 0.618 (golden ratio), counter-rotation, beat scale pulse
- ✅ gravity_well: 120×120 subdivided plane, 3 mass points as uniforms, vertex deformation, wireframe overlay
- ✅ dna_helix: InstancedMesh 120 spheres (60 per strand), rung LineSegments updated per frame, tension tightens pitch
- ✅ cell_forms: 6 metaballs with smin(), 64-step raymarching, finite-difference normals, diffuse+specular
- ✅ god_rays: 16-sample radial march, _fbm shadow, additive mid layer, light drifts slowly
- ✅ energy_field: 8-step streamline via _fbm curl-like field, additive mid layer, tension increases turbulence
- ✅ Conductor: BackScene/MidScene types expanded, all 5 phases updated, transition map additions
- ✅ LayerCompositor: 7 new cases registered

**No placeholders:** All GLSL and TypeScript is complete.

**Uniform consistency:**
- murmuration compute: u_posTex, u_velTex, u_time, u_bass, u_high, u_intensity, u_beatImpulse, u_tension, u_delta — all set in useFrame
- murmuration render: u_posTex, u_velTex, u_intensity, u_beatImpulse, u_color1, u_color2 — all set in useFrame
- gravity_well.vert: u_mass0, u_mass1, u_mass2 are vec2 — component passes THREE.Vector2 — compatible
- god_rays: only u_color2 (accent color for ray tint) — matches shader
- energy_field: u_color1, u_color2 — matches shader
