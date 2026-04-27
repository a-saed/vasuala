import { useEffect, useRef, useState } from 'react'
import { useFrame }                    from '@react-three/fiber'
import * as THREE                      from 'three'
import type { Points }                 from 'three'
import type { AudioPhase }             from '@/types/narrative'
import vert                            from '@/shaders/particles3d.vert.glsl'
import frag                            from '@/shaders/particles3d.frag.glsl'

const BG_COUNT = 15_000

interface Props {
  bass: number
  mid: number
  high: number
  beatImpulse: number
  intensity: number
  tension: number
  release: number
  phase: AudioPhase
  palette: [string, string, string]
}

function buildBgGeometry(): THREE.BufferGeometry {
  const position = new Float32Array(BG_COUNT * 3)
  const aId      = new Float32Array(BG_COUNT)
  const aPhase   = new Float32Array(BG_COUNT)
  for (let i = 0; i < BG_COUNT; i++) {
    const theta = Math.random() * Math.PI * 2
    const phi   = Math.acos(2 * Math.random() - 1)
    const r     = 0.8 + Math.random() * 3.5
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

export function BackgroundParticles({
  bass, mid, high, beatImpulse, intensity, tension, release, phase, palette,
}: Props) {
  const meshRef    = useRef<Points>(null!)
  const matRef     = useRef<THREE.ShaderMaterial>(null!)
  const opacityRef = useRef(0.0)

  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null)

  useEffect(() => {
    const id = setTimeout(() => setGeometry(buildBgGeometry()), 150)
    return () => clearTimeout(id)
  }, [])

  useEffect(() => {
    return () => { geometry?.dispose() }
  }, [geometry])

  const uniforms = useRef({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_mid:         { value: 0 },
    u_high:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_opacity:     { value: 0 },
    u_color0: { value: new THREE.Color() },
    u_color1: { value: new THREE.Color() },
    u_color2: { value: new THREE.Color() },
  }).current

  useFrame(({ clock }, delta) => {
    const mat  = matRef.current
    const mesh = meshRef.current
    if (!mat || !mesh) return

    // Target opacity driven by phase
    const target = phase === 'sparse' ? 0.08
      : phase === 'drop'              ? 0.55
      : release > 0.25               ? 0.50
      : 0.20
    opacityRef.current += (target - opacityRef.current) * (1 - Math.exp(-delta / 0.6))

    const u = mat.uniforms
    u.u_time.value        = clock.getElapsedTime()
    u.u_bass.value        = bass * 0.5
    u.u_mid.value         = mid  * 0.5
    u.u_high.value        = high * 0.4
    u.u_intensity.value   = intensity
    u.u_beatImpulse.value = beatImpulse * 0.4
    u.u_tension.value     = tension * 0.4
    u.u_release.value     = release * 0.6
    u.u_opacity.value     = opacityRef.current
    u.u_color0.value.set(palette[0])
    u.u_color1.value.set(palette[1])
    u.u_color2.value.set(palette[2])

    // Slow counter-rotation vs active scene
    mesh.rotation.y -= 0.0003
    mesh.rotation.x += 0.0001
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
