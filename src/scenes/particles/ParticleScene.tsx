import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import type { Points } from 'three'
import type { SceneProps } from '@/types/audio'
import particlesVert from '@/shaders/particles.vert.glsl'
import particlesFrag from '@/shaders/particles.frag.glsl'

const PARTICLE_COUNT = 8000

export function ParticleScene({ bands, beatPhase, beatImpulse, intensity, palette }: SceneProps) {
  const meshRef = useRef<Points>(null!)
  const matRef  = useRef<THREE.ShaderMaterial>(null!)

  const { geometry, uniforms } = useMemo(() => {
    const positions = new Float32Array(PARTICLE_COUNT * 3)
    const aOffset   = new Float32Array(PARTICLE_COUNT * 3)
    const aSpeed    = new Float32Array(PARTICLE_COUNT)

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const theta = Math.random() * Math.PI * 2
      const phi   = Math.acos(2 * Math.random() - 1)
      const r     = 1.5 + Math.random() * 1.0

      const x = r * Math.sin(phi) * Math.cos(theta)
      const y = r * Math.sin(phi) * Math.sin(theta)
      const z = r * Math.cos(phi)

      positions[i*3]   = x; positions[i*3+1] = y; positions[i*3+2] = z
      aOffset[i*3]     = x; aOffset[i*3+1]   = y; aOffset[i*3+2]   = z
      aSpeed[i] = 0.3 + Math.random() * 1.5
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aOffset',  new THREE.BufferAttribute(aOffset,   3))
    geo.setAttribute('aSpeed',   new THREE.BufferAttribute(aSpeed,    1))

    const uni = {
      u_time:        { value: 0 },
      u_bass:        { value: 0 },
      u_mid:         { value: 0 },
      u_high:        { value: 0 },
      u_intensity:   { value: 1 },
      u_beatPhase:   { value: 0 },
      u_beatImpulse: { value: 0 },
      u_color0: { value: new THREE.Color(palette[0]) },
      u_color1: { value: new THREE.Color(palette[1]) },
      u_color2: { value: new THREE.Color(palette[2]) },
    }

    return { geometry: geo, uniforms: uni }
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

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
    u.u_beatPhase.value   = beatPhase
    u.u_beatImpulse.value = beatImpulse
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])

    mesh.rotation.y += 0.0008 + bands.mid * 0.008
    mesh.rotation.x += 0.0003 + bands.high * 0.003
  })

  return (
    <points ref={meshRef}>
      <primitive object={geometry} attach="geometry" />
      <shaderMaterial
        ref={matRef}
        vertexShader={particlesVert}
        fragmentShader={particlesFrag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
