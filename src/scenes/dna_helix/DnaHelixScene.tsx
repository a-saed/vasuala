import { useEffect, useMemo, useRef } from 'react'
import { useFrame }                   from '@react-three/fiber'
import * as THREE                     from 'three'
import type { SceneProps }            from '@/types/audio'

const STEPS   = 60
const RUNGS   = 6
const RADIUS  = 0.55

export function DnaHelixScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const groupRef = useRef<THREE.Group>(null!)
  const meshRef  = useRef<THREE.InstancedMesh | null>(null)
  const rungsRef = useRef<THREE.LineSegments | null>(null)
  const dummy    = useMemo(() => new THREE.Object3D(), [])

  const rungPositions = useMemo(() => new Float32Array(RUNGS * 2 * 3), [])
  const rungGeoRef    = useRef<THREE.BufferGeometry | null>(null)

  useEffect(() => {
    const group = groupRef.current
    if (!group) return

    const sGeo = new THREE.SphereGeometry(0.08, 8, 8)
    const sMat = new THREE.MeshBasicMaterial({
      color:       new THREE.Color(palette[1]),
      transparent: true,
      opacity:     0.85,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    })
    const mesh = new THREE.InstancedMesh(sGeo, sMat, STEPS * 2)
    mesh.frustumCulled = false
    group.add(mesh)
    meshRef.current = mesh

    const rGeo = new THREE.BufferGeometry()
    const attr  = new THREE.BufferAttribute(rungPositions, 3)
    attr.setUsage(THREE.DynamicDrawUsage)
    rGeo.setAttribute('position', attr)
    const rMat  = new THREE.LineBasicMaterial({
      color:       new THREE.Color(palette[2]),
      transparent: true,
      opacity:     0.6,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    })
    const rungs = new THREE.LineSegments(rGeo, rMat)
    group.add(rungs)
    rungsRef.current = rungs
    rungGeoRef.current = rGeo

    return () => {
      group.remove(mesh)
      group.remove(rungs)
      sGeo.dispose()
      sMat.dispose()
      rGeo.dispose()
      rMat.dispose()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    const group = groupRef.current
    const mesh  = meshRef.current
    const rungs = rungsRef.current
    const rGeo  = rungGeoRef.current
    if (!group || !mesh || !rungs || !rGeo) return

    const t        = clock.getElapsedTime()
    const pitch    = 0.12 + tension * 0.06
    const turns    = 0.22 + tension * 0.04
    const totalH   = STEPS * pitch
    const offset   = t * 0.3

    for (let i = 0; i < STEPS; i++) {
      const angle = i * turns + offset
      const y     = i * pitch - totalH * 0.5

      dummy.position.set(RADIUS * Math.cos(angle), y, RADIUS * Math.sin(angle))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)

      dummy.position.set(RADIUS * Math.cos(angle + Math.PI), y, RADIUS * Math.sin(angle + Math.PI))
      dummy.updateMatrix()
      mesh.setMatrixAt(i + STEPS, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true

    const scale = 1.0 + beatImpulse * 0.28 + bands.bass * intensity * 0.08
    group.scale.setScalar(scale)
    group.rotation.y = t * 0.12

    const pos = rungPositions
    for (let r = 0; r < RUNGS; r++) {
      const i     = r * 10
      const angle = i * turns + offset
      const y     = i * pitch - totalH * 0.5
      const base  = r * 6

      pos[base + 0] = RADIUS * Math.cos(angle)
      pos[base + 1] = y
      pos[base + 2] = RADIUS * Math.sin(angle)

      pos[base + 3] = RADIUS * Math.cos(angle + Math.PI)
      pos[base + 4] = y
      pos[base + 5] = RADIUS * Math.sin(angle + Math.PI)
    }
    const attr = rGeo.attributes.position as THREE.BufferAttribute
    attr.needsUpdate = true
  })

  return <group ref={groupRef} />
}
