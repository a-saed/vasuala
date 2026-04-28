import { useEffect, useRef } from 'react'
import { useFrame }          from '@react-three/fiber'
import * as THREE            from 'three'
import type { SceneProps }   from '@/types/audio'

const PLANETS = [
  { r: 0.055, orbit: 0.55, speed: 1.20, colorIdx: 0 as 0|1|2, phase: 0.0 },
  { r: 0.075, orbit: 0.85, speed: 0.82, colorIdx: 1 as 0|1|2, phase: 1.1 },
  { r: 0.082, orbit: 1.15, speed: 0.62, colorIdx: 1 as 0|1|2, phase: 2.3 },
  { r: 0.060, orbit: 1.55, speed: 0.42, colorIdx: 0 as 0|1|2, phase: 0.8 },
  { r: 0.165, orbit: 2.00, speed: 0.20, colorIdx: 2 as 0|1|2, phase: 3.5, rings: true },
  { r: 0.135, orbit: 2.55, speed: 0.14, colorIdx: 2 as 0|1|2, phase: 1.9, rings: true },
] as const

export function SolarSystemScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const groupRef   = useRef<THREE.Group>(null!)
  const planetsRef = useRef<THREE.Mesh[]>([])
  const starRef    = useRef<THREE.Mesh | null>(null)

  useEffect(() => {
    const group = groupRef.current
    if (!group) return

    const meshes: THREE.Mesh[] = []
    const starColor = new THREE.Color(palette[2]).multiplyScalar(2.0)

    // Star
    const starGeo  = new THREE.SphereGeometry(0.22, 16, 16)
    const starMat  = new THREE.MeshBasicMaterial({ color: starColor })
    const starMesh = new THREE.Mesh(starGeo, starMat)
    group.add(starMesh)
    starRef.current = starMesh

    // Planets
    for (const p of PLANETS) {
      const color = new THREE.Color(palette[p.colorIdx])
      const geo   = new THREE.SphereGeometry(p.r, 12, 12)
      const mat   = new THREE.MeshBasicMaterial({ color })
      const mesh  = new THREE.Mesh(geo, mat)
      group.add(mesh)
      meshes.push(mesh)

      // Rings for outer planets
      if ((p as { rings?: boolean }).rings) {
        const ringGeo = new THREE.RingGeometry(p.r * 1.4, p.r * 2.2, 32)
        const ringMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(palette[1]).multiplyScalar(0.6),
          side:  THREE.DoubleSide,
          transparent: true,
          opacity: 0.5,
        })
        const ring = new THREE.Mesh(ringGeo, ringMat)
        ring.rotation.x = Math.PI / 2.2
        mesh.add(ring)
      }
    }

    planetsRef.current = meshes

    return () => {
      meshes.forEach(m => {
        m.geometry.dispose()
        ;(m.material as THREE.Material).dispose()
        m.children.forEach(c => {
          ;(c as THREE.Mesh).geometry.dispose()
          ;((c as THREE.Mesh).material as THREE.Material).dispose()
        })
        group.remove(m)
      })
      starRef.current?.geometry.dispose()
      ;(starRef.current?.material as THREE.Material | undefined)?.dispose()
      if (starMesh) group.remove(starMesh)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock, camera }) => {
    const t      = clock.getElapsedTime()
    const meshes = planetsRef.current
    const star   = starRef.current

    if (!meshes.length || !star) return

    const speedMult = 1.0 + tension * 0.6

    // Animate planet orbits
    PLANETS.forEach((p, i) => {
      const angle    = p.phase + t * p.speed * speedMult
      meshes[i].position.set(
        p.orbit * Math.cos(angle),
        0,
        p.orbit * Math.sin(angle)
      )
      meshes[i].rotation.y += 0.01  // self-rotation
    })

    // Star pulses on beat
    const starScale = 1.0 + beatImpulse * 0.25 + bands.bass * intensity * 0.1
    star.scale.setScalar(starScale)

    // Camera orbits above ecliptic
    const camAngle = t * 0.06
    camera.position.set(
      Math.sin(camAngle) * 4.0,
      2.0,
      Math.cos(camAngle) * 4.0
    )
    camera.lookAt(0, 0, 0)
  })

  return <group ref={groupRef} />
}
