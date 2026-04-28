import { useEffect, useRef } from 'react'
import { useFrame }          from '@react-three/fiber'
import * as THREE            from 'three'
import type { SceneProps }   from '@/types/audio'

const GRID   = 20
const PITCH  = 2.4
const WRAP_Z = GRID * PITCH

function buildCityEdges(palette: [string, string, string]): THREE.BufferGeometry {
  const BUILDINGS = GRID * GRID
  const EDGES_PER = 12
  const VERTS     = BUILDINGS * EDGES_PER * 2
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
      const h    = 0.5 + seed * 4.5
      const w    = 0.6 + seed * 0.5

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
  geo.setAttribute('position',    new THREE.BufferAttribute(positions,  3))
  geo.setAttribute('aBrightness', new THREE.BufferAttribute(brightness, 1))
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

    group.position.z += (0.5 + tension * 0.3 + bands.bass * intensity * 0.4) * delta
    if (group.position.z > WRAP_Z * 0.5) group.position.z -= WRAP_Z

    mat.uniforms.u_beatImpulse.value = beatImpulse
    mat.uniforms.u_color.value.set(palette[2])
  })

  return (
    <group ref={groupRef} position={[0, -0.5, 0]}>
    </group>
  )
}
