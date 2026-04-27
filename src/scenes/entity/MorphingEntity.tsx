import { useMemo, useRef } from 'react'
import { useFrame }        from '@react-three/fiber'
import * as THREE          from 'three'
import type { Mesh }       from 'three'
import type { SceneProps } from '@/types/audio'
import vert                from '@/shaders/entity.vert.glsl'
import frag                from '@/shaders/entity.frag.glsl'

export function MorphingEntity({
  bands, beatImpulse, intensity, palette, tension, release,
}: SceneProps) {
  const meshRef  = useRef<Mesh>(null!)
  const matRef   = useRef<THREE.ShaderMaterial>(null!)
  const distRef  = useRef(4.0)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_mid:         { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_color0: { value: new THREE.Color(palette[0]) },
    u_color1: { value: new THREE.Color(palette[1]) },
    u_color2: { value: new THREE.Color(palette[2]) },
  }), [])  // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock, camera }) => {
    const mat = matRef.current
    if (!mat) return

    const t = clock.getElapsedTime()
    const u = mat.uniforms
    u.u_time.value        = t
    u.u_bass.value        = bands.bass
    u.u_mid.value         = bands.mid
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_tension.value     = tension
    u.u_release.value     = release
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])

    const orbitSpeed = 0.08 + bands.mid * 0.12
    const orbitR     = distRef.current
    camera.position.x = Math.sin(t * orbitSpeed) * orbitR
    camera.position.z = Math.cos(t * orbitSpeed) * orbitR
    camera.position.y = Math.sin(t * orbitSpeed * 0.4) * orbitR * 0.3
    camera.lookAt(0, 0, 0)

    const targetDist = 2.5 + tension * 2.0 + release * 1.5
    distRef.current  = distRef.current + (targetDist - distRef.current) * 0.02
  })

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[1, 128, 128]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={vert}
        fragmentShader={frag}
        uniforms={uniforms}
        side={THREE.FrontSide}
      />
    </mesh>
  )
}
