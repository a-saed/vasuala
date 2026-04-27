import { useEffect, useRef, useState } from 'react'
import { useFrame }                    from '@react-three/fiber'
import * as THREE                      from 'three'
import type { Points }                 from 'three'
import type { SceneProps }             from '@/types/audio'
import vert                            from '@/shaders/particles3d.vert.glsl'
import frag                            from '@/shaders/particles3d.frag.glsl'

const COUNT = 30_000

function buildGeometry(): THREE.BufferGeometry {
  const position = new Float32Array(COUNT * 3)
  const aId      = new Float32Array(COUNT)
  const aPhase   = new Float32Array(COUNT)

  for (let i = 0; i < COUNT; i++) {
    const theta = Math.random() * Math.PI * 2
    const phi   = Math.acos(2 * Math.random() - 1)
    const r     = 0.3 + Math.random() * 2.8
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

export function ParticleUniverse({
  bands, beatImpulse, intensity, palette, tension, release,
}: SceneProps) {
  const meshRef = useRef<Points>(null!)
  const matRef  = useRef<THREE.ShaderMaterial>(null!)

  // Build geometry asynchronously so it doesn't block the render cycle
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null)

  useEffect(() => {
    const id = setTimeout(() => setGeometry(buildGeometry()), 0)
    return () => {
      clearTimeout(id)
      geometry?.dispose()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const uniforms = useRef({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_mid:         { value: 0 },
    u_high:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_opacity:     { value: 1.0 },
    u_color0: { value: new THREE.Color(palette[0]) },
    u_color1: { value: new THREE.Color(palette[1]) },
    u_color2: { value: new THREE.Color(palette[2]) },
  }).current

  useFrame(({ clock }) => {
    const mat  = matRef.current
    const mesh = meshRef.current
    if (!mat || !mesh) return

    const u = mat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_bass.value        = bands.bass
    u.u_mid.value         = bands.mid
    u.u_high.value        = bands.high
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_tension.value     = tension
    u.u_release.value     = release
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])

    mesh.rotation.y += 0.0005 + bands.mid * 0.004
    mesh.rotation.x += 0.0002 + bands.high * 0.002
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
