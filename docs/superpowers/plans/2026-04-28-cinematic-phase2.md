# Cinematic Engine — Phase 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 5 cinematic world scenes — galaxy (150k GPU particle spiral), solar_system (3D orbiting geometry), city_grid (procedural night city shader), wireframe_city (Tron wireframe buildings), ocean (Gerstner wave shader) — plus Conductor and LayerCompositor registration.

**Architecture:** galaxy uses Three.js Points with a vertex shader that computes rotational position from attributes (no CPU updates). solar_system uses Three.js geometry with MeshBasicMaterial. city_grid and ocean are fullscreen shader quads. wireframe_city uses a single pre-baked THREE.LineSegments with all edges combined. Conductor gains 5 new scenes across phase pools.

**Tech Stack:** React 18 + TypeScript strict, Three.js 0.170, react-three-fiber v8, GLSL via vite-plugin-glsl, Vitest.

---

## File Map

**New files:**
- `src/shaders/galaxy.vert.glsl`
- `src/shaders/galaxy.frag.glsl`
- `src/scenes/galaxy/GalaxyScene.tsx`
- `src/scenes/solar_system/SolarSystemScene.tsx`
- `src/shaders/city_grid.frag.glsl`
- `src/scenes/city_grid/CityGridScene.tsx`
- `src/scenes/wireframe_city/WireframeCityScene.tsx`
- `src/shaders/ocean.frag.glsl`
- `src/scenes/ocean/OceanScene.tsx`

**Modified files:**
- `src/engine/narrative/Conductor.ts` — add Phase 2 scenes to BackScene type + phase pools
- `src/scenes/LayerCompositor.tsx` — register 5 new scenes in SceneForName

---

## Task 1: GalaxyScene

**Files:**
- Create: `src/shaders/galaxy.vert.glsl`
- Create: `src/shaders/galaxy.frag.glsl`
- Create: `src/scenes/galaxy/GalaxyScene.tsx`

150k particles forming a spiral galaxy with two arms. Position computed entirely in the vertex shader from `(aAngle, aRadius, aHeight, aSpeed)` attributes — no CPU updates. Inner particles rotate faster than outer (differential rotation). Geometry is built once in `setTimeout(0)` to avoid blocking.

- [ ] **Step 1: Create `src/shaders/galaxy.vert.glsl`**

```glsl
attribute float aAngle;
attribute float aRadius;
attribute float aHeight;
attribute float aSpeed;
attribute float aBrightness;

uniform float u_time;
uniform float u_tension;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;

varying float vBrightness;
varying float vIsCore;

void main() {
  float speed  = aSpeed * (1.0 + u_tension * 0.7);
  float angle  = aAngle + u_time * speed;

  vec3 pos = vec3(
    aRadius * cos(angle),
    aHeight,
    aRadius * sin(angle)
  );

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);

  float depthFade = 1.0 - clamp(aRadius / 2.8, 0.0, 1.0);
  float bassBoost = u_bass * u_intensity * 1.5;
  gl_PointSize = clamp(1.2 + depthFade * 3.0 + bassBoost * depthFade, 0.5, 7.0);

  vBrightness = aBrightness * (0.35 + depthFade * 0.65) + u_beatImpulse * aBrightness * 0.3;
  vIsCore     = step(aRadius, 0.28);
}
```

- [ ] **Step 2: Create `src/shaders/galaxy.frag.glsl`**

```glsl
varying float vBrightness;
varying float vIsCore;

uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;
uniform float u_bass;
uniform float u_intensity;

void main() {
  vec2  coord = gl_PointCoord - 0.5;
  float r     = length(coord);
  if (r > 0.5) discard;

  float alpha = (1.0 - r * 2.0) * vBrightness;

  // Core: bright palette accent; arms: mid color
  vec3 col = mix(u_color1, u_color2 * (1.5 + u_bass * u_intensity * 0.6), vIsCore);

  gl_FragColor = vec4(col * alpha, alpha);
}
```

- [ ] **Step 3: Create `src/scenes/galaxy/GalaxyScene.tsx`**

```tsx
import { useEffect, useRef, useState } from 'react'
import { useFrame }                    from '@react-three/fiber'
import * as THREE                      from 'three'
import type { Points }                 from 'three'
import type { SceneProps }             from '@/types/audio'
import galaxyVert                      from '@/shaders/galaxy.vert.glsl'
import galaxyFrag                      from '@/shaders/galaxy.frag.glsl'

const COUNT = 150_000

function buildGalaxyGeometry(): THREE.BufferGeometry {
  const aAngle      = new Float32Array(COUNT)
  const aRadius     = new Float32Array(COUNT)
  const aHeight     = new Float32Array(COUNT)
  const aSpeed      = new Float32Array(COUNT)
  const aBrightness = new Float32Array(COUNT)

  for (let i = 0; i < COUNT; i++) {
    const isCore = Math.random() < 0.18

    if (isCore) {
      aRadius[i]     = Math.random() * 0.28
      aAngle[i]      = Math.random() * Math.PI * 2
      aHeight[i]     = (Math.random() - 0.5) * 0.18
      aSpeed[i]      = 0.7 + Math.random() * 0.5
      aBrightness[i] = 0.6 + Math.random() * 0.4
    } else {
      const arm = i % 2
      const r   = 0.3 + Math.pow(Math.random(), 0.6) * 2.4
      const armAngle = Math.log(r + 0.1) * 1.5 + arm * Math.PI + (Math.random() - 0.5) * 0.7
      aRadius[i]     = r
      aAngle[i]      = armAngle
      aHeight[i]     = (Math.random() - 0.5) * 0.06 * r
      aSpeed[i]      = 0.28 / Math.sqrt(r + 0.08)  // differential rotation
      aBrightness[i] = 0.18 + Math.random() * 0.45
    }
  }

  const geo = new THREE.BufferGeometry()
  // Dummy position attribute (position computed from angle/radius in vertex shader)
  geo.setAttribute('position',   new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3))
  geo.setAttribute('aAngle',     new THREE.BufferAttribute(aAngle,      1))
  geo.setAttribute('aRadius',    new THREE.BufferAttribute(aRadius,     1))
  geo.setAttribute('aHeight',    new THREE.BufferAttribute(aHeight,     1))
  geo.setAttribute('aSpeed',     new THREE.BufferAttribute(aSpeed,      1))
  geo.setAttribute('aBrightness',new THREE.BufferAttribute(aBrightness, 1))
  // Set bounding sphere manually (vertex shader computes real positions, not the dummy zeros)
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 3.5)
  return geo
}

export function GalaxyScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const meshRef = useRef<Points>(null!)
  const matRef  = useRef<THREE.ShaderMaterial>(null!)
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null)

  useEffect(() => {
    const id = setTimeout(() => setGeometry(buildGalaxyGeometry()), 0)
    return () => {
      clearTimeout(id)
      geometry?.dispose()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const uniforms = useRef({
    u_time:        { value: 0 },
    u_tension:     { value: 0 },
    u_bass:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_color0:      { value: new THREE.Color(palette[0]) },
    u_color1:      { value: new THREE.Color(palette[1]) },
    u_color2:      { value: new THREE.Color(palette[2]) },
  }).current

  useFrame(({ clock }) => {
    const mat  = matRef.current
    const mesh = meshRef.current
    if (!mat || !mesh) return
    const u = mat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_tension.value     = tension
    u.u_bass.value        = bands.bass
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])
    // Slow camera drift to show the galaxy from different angles
    mesh.rotation.y += 0.0002
    mesh.rotation.x = 0.35  // tilted to see the disk
  })

  if (!geometry) return null

  return (
    <points ref={meshRef} frustumCulled={false}>
      <primitive object={geometry} attach="geometry" />
      <shaderMaterial
        ref={matRef}
        vertexShader={galaxyVert}
        fragmentShader={galaxyFrag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
```

- [ ] **Step 4: Verify TypeScript**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1 | grep galaxy
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/shaders/galaxy.vert.glsl src/shaders/galaxy.frag.glsl src/scenes/galaxy/GalaxyScene.tsx
git commit -m "feat(scene): galaxy — 150k GPU particle spiral with differential rotation"
```

---

## Task 2: SolarSystemScene

**Files:**
- Create: `src/scenes/solar_system/SolarSystemScene.tsx`

6 planets orbiting a central glowing star. Pure Three.js geometry — no custom shaders needed. MeshBasicMaterial for all bodies. Camera slowly orbits above the ecliptic plane.

- [ ] **Step 1: Create `src/scenes/solar_system/SolarSystemScene.tsx`**

```tsx
import { useEffect, useRef } from 'react'
import { useFrame }          from '@react-three/fiber'
import * as THREE            from 'three'
import type { SceneProps }   from '@/types/audio'

const PLANETS = [
  { r: 0.055, orbit: 0.55, speed: 1.20, colorIdx: 0 as 0|1|2, phase: 0.0 },
  { r: 0.075, orbit: 0.85, speed: 0.82, colorIdx: 1 as 0|1|2, phase: 1.1 },
  { r: 0.082, orbit: 1.15, speed: 0.62, colorIdx: 1 as 0|1|2, phase: 2.3 },
  { r: 0.060, orbit: 1.55, speed: 0.42, colorIdx: 0 as 0|1|2, phase: 0.8 },
  { r: 0.165, orbit: 2.00, speed: 0.20, colorIdx: 2 as 0|1|2, phase: 3.5, rings: true },
  { r: 0.135, orbit: 2.55, speed: 0.14, colorIdx: 2 as 0|1|2, phase: 1.9, rings: true },
] as const

export function SolarSystemScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const groupRef   = useRef<THREE.Group>(null!)
  const planetsRef = useRef<THREE.Mesh[]>([])
  const starRef    = useRef<THREE.Mesh | null>(null)

  useEffect(() => {
    const group = groupRef.current
    if (!group) return

    const meshes: THREE.Mesh[] = []
    const starColor = new THREE.Color(palette[2]).multiplyScalar(2.0)

    // Star
    const starGeo  = new THREE.SphereGeometry(0.22, 16, 16)
    const starMat  = new THREE.MeshBasicMaterial({ color: starColor })
    const starMesh = new THREE.Mesh(starGeo, starMat)
    group.add(starMesh)
    starRef.current = starMesh

    // Planets
    for (const p of PLANETS) {
      const color = new THREE.Color(palette[p.colorIdx])
      const geo   = new THREE.SphereGeometry(p.r, 12, 12)
      const mat   = new THREE.MeshBasicMaterial({ color })
      const mesh  = new THREE.Mesh(geo, mat)
      group.add(mesh)
      meshes.push(mesh)

      // Rings for outer planets
      if ((p as { rings?: boolean }).rings) {
        const ringGeo = new THREE.RingGeometry(p.r * 1.4, p.r * 2.2, 32)
        const ringMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(palette[1]).multiplyScalar(0.6),
          side:  THREE.DoubleSide,
          transparent: true,
          opacity: 0.5,
        })
        const ring = new THREE.Mesh(ringGeo, ringMat)
        ring.rotation.x = Math.PI / 2.2
        mesh.add(ring)
      }
    }

    planetsRef.current = meshes

    return () => {
      meshes.forEach(m => {
        m.geometry.dispose()
        ;(m.material as THREE.Material).dispose()
        m.children.forEach(c => {
          ;(c as THREE.Mesh).geometry.dispose()
          ;((c as THREE.Mesh).material as THREE.Material).dispose()
        })
        group.remove(m)
      })
      starRef.current?.geometry.dispose()
      ;(starRef.current?.material as THREE.Material | undefined)?.dispose()
      if (starMesh) group.remove(starMesh)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock, camera }) => {
    const t      = clock.getElapsedTime()
    const meshes = planetsRef.current
    const star   = starRef.current

    if (!meshes.length || !star) return

    const speedMult = 1.0 + tension * 0.6

    // Animate planet orbits
    PLANETS.forEach((p, i) => {
      const angle    = p.phase + t * p.speed * speedMult
      meshes[i].position.set(
        p.orbit * Math.cos(angle),
        0,
        p.orbit * Math.sin(angle)
      )
      meshes[i].rotation.y += 0.01  // self-rotation
    })

    // Star pulses on beat
    const starScale = 1.0 + beatImpulse * 0.25 + bands.bass * intensity * 0.1
    star.scale.setScalar(starScale)

    // Camera orbits above ecliptic
    const camAngle = t * 0.06
    camera.position.set(
      Math.sin(camAngle) * 4.0,
      2.0,
      Math.cos(camAngle) * 4.0
    )
    camera.lookAt(0, 0, 0)
  })

  return <group ref={groupRef} />
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1 | grep solar
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/scenes/solar_system/SolarSystemScene.tsx
git commit -m "feat(scene): solar_system — 6 planets orbiting star with rings, Three.js geometry"
```

---

## Task 3: CityGridScene

**Files:**
- Create: `src/shaders/city_grid.frag.glsl`
- Create: `src/scenes/city_grid/CityGridScene.tsx`

Procedural night city from above. Camera altitude decreases over time (descends toward street level). Tension increases building density. Beat causes a district-wide window flash.

- [ ] **Step 1: Create `src/shaders/city_grid.frag.glsl`**

```glsl
#include "./utils.glsl"

varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

void main() {
  // Camera descends over time — fract wraps it so it resets to high altitude
  float altitude = fract(u_time * 0.012);  // 0 = high, 1 = near street
  float zoom     = 1.0 + altitude * 9.0;   // zoom in as we descend

  // Tension = denser city
  float gridScale = (4.5 + u_tension * 3.5) * zoom;

  // Zoom toward center
  vec2 uv     = (vUv - 0.5) / zoom + 0.5;
  vec2 scaled = uv * gridScale;
  vec2 blockId = floor(scaled);
  vec2 blockUV = fract(scaled);

  // Street seams: 11% of block width
  float sw       = 0.11;
  bool  onStreet = (blockUV.x < sw || blockUV.y < sw);

  // Building UV — normalized (0,0) to (1,1) within non-street area
  vec2 bUV = clamp((blockUV - sw) / (1.0 - sw), 0.0, 1.0);

  // Per-block randomness
  float buildSeed = _hash(blockId);

  // Windows: 7×7 grid within building face
  vec2  winId  = floor(bUV * 7.0);
  vec2  winUV  = fract(bUV * 7.0);
  float winFrame = step(0.12, winUV.x) * step(winUV.x, 0.88)
                 * step(0.12, winUV.y) * step(winUV.y, 0.88);
  float winOn   = step(0.38, _hash(winId + blockId * 7.0 + vec2(0.5)));
  // Windows blink slowly — each has a random cycle
  float blinkRate = _hash(winId + blockId * 100.0) * 1.5 + 0.3;
  float winBlink  = step(0.0, sin(_hash(winId + blockId * 77.0) * 31.4 + u_time * blinkRate));
  float winLit    = winFrame * winOn * winBlink;

  // Building brightness from seed
  float bBright = 0.12 + buildSeed * 0.20;

  // Beat: random district lights up
  float districtSeed = _hash(floor(blockId / 4.0) + vec2(3.1, 1.7));
  float beatFlash    = u_beatImpulse * step(0.55, districtSeed) * 1.8;

  // Compose
  vec3 buildCol  = u_color1 * bBright + u_color2 * (winLit * 0.75 + beatFlash);
  buildCol      += u_bass * u_intensity * u_color2 * winLit * 0.3;
  vec3 streetCol = u_color0 * 0.015;

  vec3 col = mix(buildCol, streetCol, float(onStreet));
  gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
}
```

- [ ] **Step 2: Create `src/scenes/city_grid/CityGridScene.tsx`**

```tsx
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'
import tunnelVert    from '@/shaders/tunnel.vert.glsl'
import cityGridFrag  from '@/shaders/city_grid.frag.glsl'

export function CityGridScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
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
        fragmentShader={cityGridFrag}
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
git add src/shaders/city_grid.frag.glsl src/scenes/city_grid/CityGridScene.tsx
git commit -m "feat(scene): city_grid — procedural night city from above, descending camera"
```

---

## Task 4: WireframeCityScene

**Files:**
- Create: `src/scenes/wireframe_city/WireframeCityScene.tsx`

20×20 grid of wireframe skyscrapers. One draw call — all edges pre-baked into a single `THREE.LineSegments` geometry. Camera at street level looking through the buildings. A `THREE.Group` slides forward in Z each frame to simulate walking.

- [ ] **Step 1: Create `src/scenes/wireframe_city/WireframeCityScene.tsx`**

```tsx
import { useEffect, useRef } from 'react'
import { useFrame }          from '@react-three/fiber'
import * as THREE            from 'three'
import type { SceneProps }   from '@/types/audio'

const GRID  = 20   // buildings per side
const PITCH = 2.4  // spacing between building centers
const WRAP_Z = GRID * PITCH  // when to wrap the city forward

function buildCityEdges(palette: [string, string, string]): THREE.BufferGeometry {
  // Pre-bake all 12 edges × 400 buildings into one buffer
  const BUILDINGS = GRID * GRID
  const EDGES_PER = 12
  const VERTS     = BUILDINGS * EDGES_PER * 2  // 2 vertices per edge
  const positions  = new Float32Array(VERTS * 3)
  const brightness = new Float32Array(VERTS)

  let vi = 0

  const pushVert = (x: number, y: number, z: number, b: number) => {
    positions[vi * 3]     = x
    positions[vi * 3 + 1] = y
    positions[vi * 3 + 2] = z
    brightness[vi]         = b
    vi++
  }

  const pushEdge = (
    x1: number, y1: number, z1: number,
    x2: number, y2: number, z2: number,
    b: number
  ) => {
    pushVert(x1, y1, z1, b)
    pushVert(x2, y2, z2, b)
  }

  for (let ix = 0; ix < GRID; ix++) {
    for (let iz = 0; iz < GRID; iz++) {
      const seed = Math.sin(ix * 127.1 + iz * 311.7) * 0.5 + 0.5
      const h    = 0.5 + seed * 4.5  // height 0.5 to 5 units
      const w    = 0.6 + seed * 0.5  // width 0.6 to 1.1 units

      const cx = (ix - GRID / 2) * PITCH
      const cz = (iz - GRID / 2) * PITCH
      const x0 = cx - w * 0.5, x1 = cx + w * 0.5
      const z0 = cz - w * 0.5, z1 = cz + w * 0.5
      const y0 = 0, y1 = h

      const b = 0.25 + seed * 0.5

      // Bottom face
      pushEdge(x0, y0, z0, x1, y0, z0, b * 0.4)
      pushEdge(x1, y0, z0, x1, y0, z1, b * 0.4)
      pushEdge(x1, y0, z1, x0, y0, z1, b * 0.4)
      pushEdge(x0, y0, z1, x0, y0, z0, b * 0.4)
      // Top face
      pushEdge(x0, y1, z0, x1, y1, z0, b)
      pushEdge(x1, y1, z0, x1, y1, z1, b)
      pushEdge(x1, y1, z1, x0, y1, z1, b)
      pushEdge(x0, y1, z1, x0, y1, z0, b)
      // Vertical edges
      pushEdge(x0, y0, z0, x0, y1, z0, b * 0.7)
      pushEdge(x1, y0, z0, x1, y1, z0, b * 0.7)
      pushEdge(x1, y0, z1, x1, y1, z1, b * 0.7)
      pushEdge(x0, y0, z1, x0, y1, z1, b * 0.7)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position',   new THREE.BufferAttribute(positions,  3))
  geo.setAttribute('aBrightness',new THREE.BufferAttribute(brightness, 1))
  return geo
}

export function WireframeCityScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const groupRef = useRef<THREE.Group>(null!)
  const matRef   = useRef<THREE.ShaderMaterial | null>(null)

  useEffect(() => {
    const group = groupRef.current
    if (!group) return

    const geo = buildCityEdges(palette)
    const mat = new THREE.ShaderMaterial({
      vertexShader: `
        attribute float aBrightness;
        uniform float u_beatImpulse;
        varying float vB;
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          vB = aBrightness + u_beatImpulse * aBrightness * 0.8;
        }
      `,
      fragmentShader: `
        uniform vec3  u_color;
        uniform float u_beatImpulse;
        varying float vB;
        void main() {
          gl_FragColor = vec4(u_color * vB, vB);
        }
      `,
      uniforms: {
        u_color:       { value: new THREE.Color(palette[2]) },
        u_beatImpulse: { value: 0 },
      },
      transparent:  true,
      depthWrite:   false,
      blending:     THREE.AdditiveBlending,
    })
    const lines = new THREE.LineSegments(geo, mat)
    group.add(lines)
    matRef.current = mat

    return () => {
      group.remove(lines)
      geo.dispose()
      mat.dispose()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, delta) => {
    const group = groupRef.current
    const mat   = matRef.current
    if (!group || !mat) return

    // Walk forward — wrap when we've passed through the whole grid
    group.position.z += (0.5 + tension * 0.3 + bands.bass * intensity * 0.4) * delta
    if (group.position.z > WRAP_Z * 0.5) group.position.z -= WRAP_Z

    // Beat pulse: momentary brightness via uniform
    mat.uniforms.u_beatImpulse.value = beatImpulse
    mat.uniforms.u_color.value.set(palette[2])
  })

  return (
    <group ref={groupRef} position={[0, -0.5, 0]}>
      {/* Camera sits at y=0, buildings start at y=-0.5, looking up through them */}
    </group>
  )
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1 | grep wireframe
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/scenes/wireframe_city/WireframeCityScene.tsx
git commit -m "feat(scene): wireframe_city — 400 wireframe buildings, single draw call, Tron aesthetic"
```

---

## Task 5: OceanScene

**Files:**
- Create: `src/shaders/ocean.frag.glsl`
- Create: `src/scenes/ocean/OceanScene.tsx`

Gerstner wave ocean viewed from wave height. 4 waves with different directions and frequencies, analytically computed normals for specular. Moonlight reflection streak on the water. Sky above horizon.

- [ ] **Step 1: Create `src/shaders/ocean.frag.glsl`**

```glsl
varying vec2 vUv;

uniform float u_time;
uniform float u_bass;
uniform float u_high;
uniform float u_intensity;
uniform float u_beatImpulse;
uniform float u_tension;
uniform vec3  u_color0;
uniform vec3  u_color1;
uniform vec3  u_color2;

// Returns vec3(dY/dx, height, dY/dz) for one Gerstner wave
vec3 gerstner(vec2 p, vec2 dir, float amp, float wl, float spd, float t) {
  float k   = 6.28318 / wl;
  float w   = sqrt(9.81 * k);
  float phi = k * dot(dir, p) - w * t * spd;
  float c   = cos(phi), s = sin(phi);
  return vec3(k * amp * dir.x * c, amp * s, k * amp * dir.y * c);
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  ndc.x   *= 16.0 / 9.0;

  // Camera at eye level, looking toward horizon
  vec3 ro = vec3(0.0, 0.5 + u_bass * u_intensity * 0.25, 0.0);
  vec3 rd = normalize(vec3(ndc.x * 0.65, ndc.y - 0.12, -1.0));

  // Sky for upward rays
  if (rd.y >= -0.01) {
    float skyT = clamp((ndc.y + 0.12) / 1.0, 0.0, 1.0);
    vec3  sky  = mix(u_color1 * 0.12, u_color0 * 0.04, pow(skyT, 0.6));
    // Moon
    float moonD = length(vec2(ndc.x - 0.25, ndc.y - 0.55));
    sky += exp(-moonD * moonD * 180.0) * u_color2 * 1.8;
    // Stars
    float starVal = step(0.965, sin(ndc.x * 137.3 + 7.1) * sin(ndc.y * 179.4 + 3.3));
    sky += starVal * u_color2 * 0.4 * (1.0 - skyT);
    gl_FragColor = vec4(clamp(sky, 0.0, 2.0), 1.0);
    return;
  }

  // Intersect ray with y=0 plane
  float t0 = clamp(-ro.y / rd.y, 0.1, 80.0);
  vec2 wXZ = ro.xz + rd.xz * t0;

  // 4 Gerstner waves at different directions/scales
  float wt = u_time * (0.9 + u_tension * 0.25);
  float bass = u_bass * u_intensity;
  vec3 w1 = gerstner(wXZ, normalize(vec2(1.0,  0.2)),  0.11 * (1.0 + bass), 5.5, 1.0, wt);
  vec3 w2 = gerstner(wXZ, normalize(vec2(-0.7, 0.7)),  0.08,                 3.8, 1.1, wt);
  vec3 w3 = gerstner(wXZ, normalize(vec2(0.4, -0.9)),  0.055 * (1.0 + u_high * u_intensity * 0.6), 2.2, 1.25, wt);
  vec3 w4 = gerstner(wXZ, normalize(vec2(0.2,  1.0)),  0.04,                 7.5, 0.75, wt);

  float height = w1.y + w2.y + w3.y + w4.y;
  float dX     = w1.x + w2.x + w3.x + w4.x;
  float dZ     = w1.z + w2.z + w3.z + w4.z;
  vec3  normal = normalize(vec3(-dX * 0.5, 1.0, -dZ * 0.5));

  // Depth fog based on distance
  float fog    = exp(-t0 * 0.035);
  float depth  = clamp(height * 0.6 + 0.5, 0.0, 1.0);

  // Water base color
  vec3 waterCol = mix(u_color0, u_color1 * 0.35, depth) * fog;

  // Specular (moon/sun)
  vec3  lDir    = normalize(vec3(0.4, 1.8, -0.3));
  float spec    = pow(max(0.0, dot(reflect(-lDir, normal), -rd)), 35.0);
  waterCol     += u_color2 * spec * (0.9 + u_high * u_intensity * 0.5) * fog;

  // Moonlight streak along reflection axis
  float streak = exp(-abs(wXZ.x) * abs(wXZ.x) * 0.04) * exp(-t0 * 0.02) * 0.25;
  waterCol     += u_color2 * streak;

  // Wave crests: whitecaps
  float crest   = smoothstep(0.18, 0.28, height);
  waterCol      = mix(waterCol, u_color2 * 0.7 * fog, crest * 0.35);

  // Beat: brief flash
  waterCol += u_beatImpulse * u_color2 * 0.18 * fog;

  gl_FragColor = vec4(clamp(waterCol, 0.0, 2.0), 1.0);
}
```

- [ ] **Step 2: Create `src/scenes/ocean/OceanScene.tsx`**

```tsx
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'
import tunnelVert from '@/shaders/tunnel.vert.glsl'
import oceanFrag  from '@/shaders/ocean.frag.glsl'

export function OceanScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_high:        { value: 0 },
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
    u.u_high.value        = bands.high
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
        fragmentShader={oceanFrag}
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
git add src/shaders/ocean.frag.glsl src/scenes/ocean/OceanScene.tsx
git commit -m "feat(scene): ocean — Gerstner waves with analytic normals, moonlight, specular"
```

---

## Task 6: Conductor Phase 2 Update

**Files:**
- Modify: `src/engine/narrative/Conductor.ts`

Expand `BackScene` type and add Phase 2 scenes to appropriate phase pools. No test changes required — existing tests use `toContain` which still passes when pools grow.

- [ ] **Step 1: Update `src/engine/narrative/Conductor.ts`**

Expand the `BackScene` type Extract to include Phase 2 scenes:

```ts
type BackScene = Extract<SceneName,
  | 'particle_universe' | 'morphing_entity' | 'terrain'
  | 'star_field' | 'figure' | 'crystal_cave' | 'ribbon_flow'
  | 'cosmos_figure' | 'planet' | 'black_hole' | 'nebula' | 'approaching_entity'
  | 'galaxy' | 'solar_system' | 'city_grid' | 'wireframe_city' | 'ocean'>
```

Update `PHASE_TARGETS` to include Phase 2 scenes in the appropriate pools:

```ts
sparse: {
  backPool: ['star_field', 'particle_universe', 'terrain', 'nebula', 'planet', 'black_hole', 'galaxy', 'solar_system'],
  // everything else unchanged
},
building: {
  backPool: ['crystal_cave', 'particle_universe', 'star_field', 'approaching_entity', 'city_grid', 'ocean', 'wireframe_city'],
  // everything else unchanged
},
drop: {
  backPool: ['particle_universe', 'ribbon_flow', 'black_hole', 'galaxy'],
  // everything else unchanged
},
```

sparse/falling/peak/mid pools stay the same.

Also update `TRANSITION_MAP` to add Phase 2 pairs:

```ts
'galaxy->planet':       'zoom_in',
'solar_system->planet': 'zoom_in',
'ocean->city_grid':     'zoom_out',
'ocean->cosmos_figure': 'zoom_out',
'city_grid->wireframe_city': 'zoom_in',
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1
```

Expected: zero errors.

- [ ] **Step 3: Run tests — all should still pass**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm test 2>&1 | tail -8
```

Expected: 18/18 pass (pool expansion doesn't break existing `toContain` checks).

- [ ] **Step 4: Commit**

```bash
git add src/engine/narrative/Conductor.ts
git commit -m "feat(conductor): Phase 2 pools — galaxy, solar_system, city_grid, wireframe_city, ocean"
```

---

## Task 7: LayerCompositor Phase 2 Registration

**Files:**
- Modify: `src/scenes/LayerCompositor.tsx`

Add imports and switch cases for all 5 new scenes.

- [ ] **Step 1: Add imports to `src/scenes/LayerCompositor.tsx`**

Add these 5 imports alongside the existing ones (alphabetical position):

```ts
import { CityGridScene }      from './city_grid/CityGridScene'
import { GalaxyScene }        from './galaxy/GalaxyScene'
import { OceanScene }         from './ocean/OceanScene'
import { SolarSystemScene }   from './solar_system/SolarSystemScene'
import { WireframeCityScene } from './wireframe_city/WireframeCityScene'
```

Add 5 new cases to the `SceneForName` switch (alphabetical order):

```tsx
case 'city_grid':       return <CityGridScene       {...props} />
case 'galaxy':          return <GalaxyScene          {...props} />
case 'ocean':           return <OceanScene           {...props} />
case 'solar_system':    return <SolarSystemScene     {...props} />
case 'wireframe_city':  return <WireframeCityScene   {...props} />
```

- [ ] **Step 2: Verify TypeScript — zero errors**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm tsc --noEmit 2>&1
```

Expected: zero errors.

- [ ] **Step 3: Run full test suite**

```bash
cd /home/asaed/apdo/projects/vasuala && pnpm test 2>&1 | tail -8
```

Expected: 18/18 pass.

- [ ] **Step 4: Commit**

```bash
git add src/scenes/LayerCompositor.tsx
git commit -m "feat(compositor): register Phase 2 scenes — galaxy, solar_system, city_grid, wireframe_city, ocean"
```

---

## Self-Review Checklist

**Spec coverage:**
- ✅ galaxy: 150k particles, two spiral arms, differential rotation, deferred geometry
- ✅ solar_system: 6 planets + star, Two planets have rings, camera orbits ecliptic
- ✅ city_grid: altitude descent, tension increases density, beat causes district flash
- ✅ wireframe_city: single draw call pre-baked geometry, walk-forward animation
- ✅ ocean: 4 Gerstner waves, analytic normals, specular, moonlight streak, sky above horizon
- ✅ Conductor: BackScene type expanded, sparse/building/drop pools updated, new TRANSITION_MAP pairs
- ✅ LayerCompositor: 5 new scene cases registered

**Uniform consistency:**
- galaxy: vert has u_time, u_tension, u_bass, u_intensity, u_beatImpulse — component sets all
- ocean: shader has u_high — component sets it (note: OceanScene needs `bands.high` in destructure)
- wireframe_city: uses inline shader strings, uniforms are u_color + u_beatImpulse

**No placeholders:** All GLSL and TypeScript is complete.
