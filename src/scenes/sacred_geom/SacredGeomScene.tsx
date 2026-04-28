import { useEffect, useMemo, useRef } from 'react'
import { useFrame }                   from '@react-three/fiber'
import * as THREE                     from 'three'
import type { SceneProps }            from '@/types/audio'

export function SacredGeomScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const outerRef = useRef<THREE.Group>(null!)
  const innerRef = useRef<THREE.Group>(null!)

  const { outerLines, innerLines, outerMat, innerMat } = useMemo(() => {
    const outerGeo  = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.0,  1))
    const innerGeo  = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.618, 1))

    const outerMat = new THREE.LineBasicMaterial({
      color:       new THREE.Color(palette[2]),
      transparent: true,
      opacity:     0.80,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    })
    const innerMat = new THREE.LineBasicMaterial({
      color:       new THREE.Color(palette[1]),
      transparent: true,
      opacity:     0.50,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    })

    return {
      outerLines: new THREE.LineSegments(outerGeo, outerMat),
      innerLines: new THREE.LineSegments(innerGeo, innerMat),
      outerMat,
      innerMat,
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const og = outerRef.current
    const ig = innerRef.current
    if (!og || !ig) return
    og.add(outerLines)
    ig.add(innerLines)
    return () => {
      og.remove(outerLines)
      ig.remove(innerLines)
      outerLines.geometry.dispose()
      innerLines.geometry.dispose()
      outerMat.dispose()
      innerMat.dispose()
    }
  }, [outerLines, innerLines, outerMat, innerMat])

  useFrame(({ clock }) => {
    const t     = clock.getElapsedTime()
    const outer = outerRef.current
    const inner = innerRef.current
    if (!outer || !inner) return

    const speedMult = 1.0 + tension * 0.5

    outer.rotation.y = t * 0.10 * speedMult
    outer.rotation.x = t * 0.07 * speedMult + Math.sin(t * 0.3) * 0.15
    outer.rotation.z = t * 0.04 * speedMult

    inner.rotation.y = -t * 0.15 * speedMult
    inner.rotation.x = outer.rotation.x
    inner.rotation.z = outer.rotation.z

    const scale = 1.0 + beatImpulse * 0.35 + bands.bass * intensity * 0.12
    outer.scale.setScalar(scale)
    inner.scale.setScalar(scale)

    outerMat.color.set(palette[2])
    innerMat.color.set(palette[1])
    outerMat.opacity = 0.55 + bands.bass * intensity * 0.3 + beatImpulse * 0.25
    innerMat.opacity = 0.35 + bands.bass * intensity * 0.2 + beatImpulse * 0.15
  })

  return (
    <>
      <group ref={outerRef} />
      <group ref={innerRef} />
    </>
  )
}
