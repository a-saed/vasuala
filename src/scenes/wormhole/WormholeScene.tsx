import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'
import tunnelVert from '@/shaders/tunnel.vert.glsl'
import wormholeFrag from '@/shaders/wormhole.frag.glsl'

export function WormholeScene({ bands, beatPhase, beatImpulse, intensity, palette, tension, release }: SceneProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_mid:         { value: 0 },
    u_high:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_beatPhase:   { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_color0:      { value: new THREE.Color(palette[0]) },
    u_color1:      { value: new THREE.Color(palette[1]) },
    u_color2:      { value: new THREE.Color(palette[2]) },
    u_drift_fast:  { value: 0 },
  }), [])  // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    const mat = matRef.current
    if (!mat) return
    const u = mat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_bass.value        = bands.bass
    u.u_mid.value         = bands.mid
    u.u_high.value        = bands.high
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse
    u.u_beatPhase.value   = beatPhase
    u.u_tension.value     = tension
    u.u_release.value     = release
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])

    const t = clock.getElapsedTime()
    const driftSpeed = 0.6 + tension * 0.9
    u.u_drift_fast.value = Math.sin(t * driftSpeed * Math.PI * 2 / 12) * 0.5 + 0.5
  })

  return (
    <mesh scale={[2, 2, 1]}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={tunnelVert}
        fragmentShader={wormholeFrag}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  )
}
