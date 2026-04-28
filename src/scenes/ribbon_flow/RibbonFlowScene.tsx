import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'

const RIBBON_COUNT     = 20
const CTRL_PTS         = 10
const TUBE_SEGS        = 24
const TUBE_RADIUS      = 0.028
const TUBE_SIDES       = 5
const RIBBON_LIFE      = 8.0
const UPDATE_PER_FRAME = 2

// Module-level scratch objects — reused every frame to avoid GC pressure
const _scratchPts: THREE.Vector3[]   = Array.from({ length: CTRL_PTS }, () => new THREE.Vector3())
const _scratchCurve                  = new THREE.CatmullRomCurve3(_scratchPts)
const _scratchCurl                   = new THREE.Vector3()
const _c0                            = new THREE.Color()
const _c1                            = new THREE.Color()

function curlVec(p: THREE.Vector3, t: number, out: THREE.Vector3): void {
  out.set(
    Math.sin(p.y * 2.1 + t * 0.32) * 0.5 + Math.cos(p.z * 1.7 + t * 0.21) * 0.5,
    Math.cos(p.x * 1.9 + t * 0.41) * 0.5 + Math.sin(p.z * 2.3 + t * 0.17) * 0.5,
    Math.sin(p.x * 1.5 + t * 0.27) * 0.5 + Math.cos(p.y * 1.8 + t * 0.38) * 0.5,
  )
}

// Writes path into _scratchPts in-place and returns _scratchCurve (reused)
function buildPath(seed: number, t: number, energy: number): THREE.CatmullRomCurve3 {
  const step = 0.12 + energy * 0.06
  _scratchPts[0].set(
    Math.sin(seed * 1.7) * 0.7,
    Math.cos(seed * 2.3) * 0.7,
    Math.sin(seed * 3.1) * 0.7,
  )
  for (let i = 1; i < CTRL_PTS; i++) {
    curlVec(_scratchPts[i - 1], t + seed * 0.5, _scratchCurl)
    _scratchPts[i].copy(_scratchPts[i - 1]).addScaledVector(_scratchCurl, step)
    if (_scratchPts[i].length() > 2.2) _scratchPts[i].multiplyScalar(0.9)
  }
  // CatmullRomCurve3 reads points by reference — mutation above is visible
  return _scratchCurve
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

  useEffect(() => {
    const group = groupRef.current
    if (!group) return

    const ribbons: RibbonData[] = []
    for (let i = 0; i < RIBBON_COUNT; i++) {
      const curve = buildPath(i, 0, 0.5)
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
  }, []) // palette intentionally excluded — useFrame handles live color updates

  useFrame(({ clock }) => {
    const t       = clock.getElapsedTime()
    const ribbons = ribbonsRef.current
    if (!ribbons.length) return

    for (let k = 0; k < UPDATE_PER_FRAME; k++) {
      const idx = (updateIdx.current + k) % RIBBON_COUNT
      const r   = ribbons[idx]
      let   age = t - r.birth

      const mat = r.mesh.material as THREE.MeshBasicMaterial

      if (age < 0) {
        mat.opacity = 0
        continue
      }
      if (age > RIBBON_LIFE) {
        r.seed  = Math.floor(t * 10 + idx * 7.3) % 200
        r.birth = t
        age     = 0 // recalculate so fade-in starts correctly this frame
      }

      const lifeT   = Math.min(age / RIBBON_LIFE, 1.0)
      const fadeIn  = Math.min(lifeT * 4.0, 1.0)
      const fadeOut = 1.0 - Math.max((lifeT - 0.8) * 5.0, 0.0)
      mat.opacity   = Math.min(1.0, fadeIn * fadeOut * (0.55 + bands.mid * intensity * 0.35) + beatImpulse * 0.3)

      // Color cycles through palette using pre-allocated scratch objects
      const colorT = Math.sin(t * 0.4 + r.seed) * 0.5 + 0.5
      _c0.set(palette[1])
      _c1.set(palette[2])
      mat.color.lerpColors(_c0, _c1, colorT)

      // Rebuild geometry (unavoidable — tube shape changes each frame)
      const curve  = buildPath(r.seed, t, bands.mid * intensity)
      const oldGeo = r.mesh.geometry
      r.mesh.geometry = new THREE.TubeGeometry(curve, TUBE_SEGS, TUBE_RADIUS + bands.bass * intensity * 0.02, TUBE_SIDES, false)
      oldGeo.dispose()
    }
    updateIdx.current = (updateIdx.current + UPDATE_PER_FRAME) % RIBBON_COUNT
  })

  return <group ref={groupRef} />
}
