import { useEffect, useMemo, useRef } from 'react'
import { useFrame }                   from '@react-three/fiber'
import * as THREE                     from 'three'
import type { SceneProps }            from '@/types/audio'
import gravityVert from '@/shaders/gravity_well.vert.glsl'
import gravityFrag from '@/shaders/gravity_well.frag.glsl'

export function GravityWellScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const solidRef = useRef<THREE.Mesh>(null!)
  const wireRef  = useRef<THREE.Mesh>(null!)

  const m0 = useRef(new THREE.Vector2())
  const m1 = useRef(new THREE.Vector2())
  const m2 = useRef(new THREE.Vector2())

  const wireColorRef = useRef(new THREE.Color())

  const planeGeo = useMemo(() => new THREE.PlaneGeometry(8, 8, 120, 120), [])
  useEffect(() => () => planeGeo.dispose(), [planeGeo])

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

    wireMat.color.copy(wireColorRef.current.set(palette[2]).multiplyScalar(0.35))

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
        <primitive object={planeGeo} attach="geometry" />
        <primitive object={solidMat} attach="material" />
      </mesh>
      <mesh ref={wireRef} rotation={[-Math.PI / 2, 0, 0]}>
        <primitive object={planeGeo} attach="geometry" />
        <primitive object={wireMat} attach="material" />
      </mesh>
    </>
  )
}
