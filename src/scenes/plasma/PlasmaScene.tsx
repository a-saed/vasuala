import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame }                              from '@react-three/fiber'
import * as THREE                               from 'three'
import type { SceneProps }                      from '@/types/audio'
import { usePingPong }                          from '@/hooks/usePingPong'
import tunnelVert                               from '@/shaders/tunnel.vert.glsl'
import plasmaFrag                               from '@/shaders/plasma.frag.glsl'

export function PlasmaScene({ bands, beatImpulse, intensity, palette, tension, release }: SceneProps) {
  const pp = usePingPong()

  // Offscreen scene + camera (never changes)
  const [offscreenScene]  = useState(() => new THREE.Scene())
  const [offscreenCamera] = useState(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))

  // Plasma shader material (lives in offscreen scene)
  const plasmaMatRef = useRef<THREE.ShaderMaterial | null>(null)

  // Display quad material (shows write FBO)
  const displayMatRef = useRef<THREE.MeshBasicMaterial | null>(null)

  const uniforms = useMemo(() => ({
    u_time:        { value: 0 },
    u_bass:        { value: 0 },
    u_mid:         { value: 0 },
    u_high:        { value: 0 },
    u_intensity:   { value: 1 },
    u_beatImpulse: { value: 0 },
    u_tension:     { value: 0 },
    u_release:     { value: 0 },
    u_color0:      { value: new THREE.Color(palette[0]) },
    u_color1:      { value: new THREE.Color(palette[1]) },
    u_color2:      { value: new THREE.Color(palette[2]) },
    u_prevFrame:   { value: null as THREE.Texture | null },
    u_feedback:    { value: 0.88 },
    u_drift_mid:   { value: 0 },
  }), [])  // eslint-disable-line react-hooks/exhaustive-deps

  // Populate offscreen scene once
  useEffect(() => {
    const mat = new THREE.ShaderMaterial({
      vertexShader:   tunnelVert,
      fragmentShader: plasmaFrag,
      uniforms,
      depthWrite: false,
      depthTest:  false,
    })
    const geo  = new THREE.PlaneGeometry(2, 2)
    const mesh = new THREE.Mesh(geo, mat)
    offscreenScene.add(mesh)
    plasmaMatRef.current = mat
    return () => {
      offscreenScene.remove(mesh)
      mat.dispose()
      geo.dispose()
    }
  }, [offscreenScene, uniforms])

  useFrame(({ gl, clock }) => {
    const pMat = plasmaMatRef.current
    const dMat = displayMatRef.current
    if (!pMat || !dMat) return
    if (!pp.read || !pp.write) return

    const u = pMat.uniforms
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
    u.u_prevFrame.value   = pp.read.texture

    const t = clock.getElapsedTime()
    const driftSpeed = 0.6 + tension * 0.9
    u.u_drift_mid.value = Math.sin(t * driftSpeed * Math.PI * 2 / 25) * 0.5 + 0.5

    // Render plasma → write FBO
    gl.setRenderTarget(pp.write)
    gl.clear()
    gl.render(offscreenScene, offscreenCamera)
    gl.setRenderTarget(null)

    // Show result
    dMat.map          = pp.write.texture
    dMat.needsUpdate  = true

    pp.swap()
  }, 1)

  return (
    <mesh scale={[2, 2, 1]}>
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial ref={displayMatRef} depthWrite={false} depthTest={false} />
    </mesh>
  )
}
