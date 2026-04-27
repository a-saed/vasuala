import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

interface Props {
  tension: number
  release: number
  activeScene: string
}

export function useCameraChoreography({ tension, release, activeScene }: Props) {
  const { camera } = useThree()
  const zRef    = useRef(1.0)
  const timeRef = useRef(0)

  useFrame((_, delta) => {
    // MorphingEntity manages its own camera — skip
    if (activeScene === 'morphing_entity') return

    timeRef.current += delta

    // Zoom in on buildup (tension → z decreases), snap far on drop (release → z increases)
    const targetZ = release > 0.15
      ? 1.0 + release * 1.3
      : 1.0 - tension * 0.38

    // Fast snap on release, slow drift otherwise
    const tau = release > 0.2 ? 0.05 : 0.04
    zRef.current += (targetZ - zRef.current) * (1 - Math.exp(-delta / tau))

    // Gentle side oscillation — adds sense of presence
    const driftAmp = 0.03 + tension * 0.05
    camera.position.x = Math.sin(timeRef.current * 0.05) * driftAmp
    camera.position.y = Math.sin(timeRef.current * 0.037) * driftAmp * 0.6
    camera.position.z = zRef.current
    camera.lookAt(0, 0, 0)
  })
}
