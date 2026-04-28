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
      const arm   = i % 2
      const r     = 0.3 + Math.pow(Math.random(), 0.6) * 2.4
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
