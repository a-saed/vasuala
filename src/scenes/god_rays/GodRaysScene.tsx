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
