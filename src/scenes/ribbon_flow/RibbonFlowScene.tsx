import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'

const RIBBON_COUNT = 20
const CTRL_PTS     = 10
const TUBE_SEGS    = 24
const TUBE_RADIUS  = 0.028
const TUBE_SIDES   = 5
const RIBBON_LIFE  = 8.0   // seconds before a ribbon fades and respawns

// Approximate curl noise from trig — divergence-free enough to look organic
function curlVec(p: THREE.Vector3, t: number): THREE.Vector3 {
  const dx = Math.sin(p.y * 2.1 + t * 0.32) * 0.5 + Math.cos(p.z * 1.7 + t * 0.21) * 0.5
  const dy = Math.cos(p.x * 1.9 + t * 0.41) * 0.5 + Math.sin(p.z * 2.3 + t * 0.17) * 0.5
  const dz = Math.sin(p.x * 1.5 + t * 0.27) * 0.5 + Math.cos(p.y * 1.8 + t * 0.38) * 0.5
  return new THREE.Vector3(dx, dy, dz)
}

function buildPath(seed: number, t: number, energy: number): THREE.Vector3[] {
  const pts: THREE.Vector3[] = []
  const start = new THREE.Vector3(
    (Math.sin(seed * 1.7) * 0.5) * 1.4,
    (Math.cos(seed * 2.3) * 0.5) * 1.4,
    (Math.sin(seed * 3.1) * 0.5) * 1.4,
  )
  let p = start.clone()
  const step = 0.12 + energy * 0.06

  pts.push(p.clone())
  for (let i = 1; i < CTRL_PTS; i++) {
    const curl = curlVec(p, t + seed * 0.5)
    p.addScaledVector(curl, step)
    // Keep ribbons within a sphere of radius ~2
    if (p.length() > 2.2) p.multiplyScalar(0.9)
    pts.push(p.clone())
  }
  return pts
}

type RibbonData = {
  mesh:  THREE.Mesh
  seed:  number
  birth: number
}

export function RibbonFlowScene({ bands, beatImpulse, intensity, palette }: SceneProps) {
  const groupRef   = useRef<THREE.Group>(null!)
  const ribbonsRef = useRef<RibbonData[]>([])
  const updateIdx  = useRef(0)

  // Build initial ribbons on mount
  useEffect(() => {
    const group = groupRef.current
    if (!group) return

    const ribbons: RibbonData[] = []
    for (let i = 0; i < RIBBON_COUNT; i++) {
      const pts   = buildPath(i, 0, 0.5)
      const curve = new THREE.CatmullRomCurve3(pts)
      const geo   = new THREE.TubeGeometry(curve, TUBE_SEGS, TUBE_RADIUS, TUBE_SIDES, false)
      const mat   = new THREE.MeshBasicMaterial({
        color:       new THREE.Color(palette[2]),
        transparent: true,
        opacity:     0.7,
        blending:    THREE.AdditiveBlending,
        depthWrite:  false,
      })
      const mesh = new THREE.Mesh(geo, mat)
      group.add(mesh)
      ribbons.push({ mesh, seed: i, birth: -(i / RIBBON_COUNT) * RIBBON_LIFE })
    }
    ribbonsRef.current = ribbons

    return () => {
      ribbons.forEach(({ mesh }) => {
        mesh.geometry.dispose()
        ;(mesh.material as THREE.Material).dispose()
        group.remove(mesh)
      })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    const t       = clock.getElapsedTime()
    const ribbons = ribbonsRef.current
    if (!ribbons.length) return

    // Update 2 ribbons per frame (staggered to avoid main-thread spikes)
    const UPDATE_PER_FRAME = 2
    for (let k = 0; k < UPDATE_PER_FRAME; k++) {
      const idx = (updateIdx.current + k) % RIBBON_COUNT
      const r   = ribbons[idx]
      const age = t - r.birth

      const mat = r.mesh.material as THREE.MeshBasicMaterial

      if (age < 0) {
        mat.opacity = 0
        continue
      }
      if (age > RIBBON_LIFE) {
        // Respawn with new seed
        r.seed  = Math.floor(t * 10 + idx * 7.3) % 200
        r.birth = t
      }

      const lifeT   = Math.min(age / RIBBON_LIFE, 1.0)
      const fadeIn  = Math.min(lifeT * 4.0, 1.0)
      const fadeOut = 1.0 - Math.max((lifeT - 0.8) * 5.0, 0.0)
      mat.opacity   = fadeIn * fadeOut * (0.55 + bands.mid * intensity * 0.35)

      // Pulse on beat
      mat.opacity = Math.min(1.0, mat.opacity + beatImpulse * 0.3)

      // Color cycles through palette
      const colorT = Math.sin(t * 0.4 + r.seed) * 0.5 + 0.5
      const c0 = new THREE.Color(palette[1])
      const c1 = new THREE.Color(palette[2])
      mat.color.lerpColors(c0, c1, colorT)

      // Rebuild geometry for this ribbon
      const pts    = buildPath(r.seed, t, bands.mid * intensity)
      const curve  = new THREE.CatmullRomCurve3(pts)
      const oldGeo = r.mesh.geometry
      r.mesh.geometry = new THREE.TubeGeometry(curve, TUBE_SEGS, TUBE_RADIUS + bands.bass * intensity * 0.02, TUBE_SIDES, false)
      oldGeo.dispose()
    }
    updateIdx.current = (updateIdx.current + UPDATE_PER_FRAME) % RIBBON_COUNT
  })

  return <group ref={groupRef} />
}
