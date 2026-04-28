import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

interface Props {
  tension:   number
  release:   number
  backScene: string
}

export function useCameraChoreography({ tension, release, backScene }: Props) {
  const { camera } = useThree()
  const zRef = useRef(1.0)

  useFrame((_, delta) => {
    // MorphingEntity controls its own camera — skip
    if (backScene === 'morphing_entity') return

    const targetZ = release > 0.15
      ? 1.0 + release * 1.3
      : 1.0 - tension * 0.38

    const tau = release > 0.2 ? 0.05 : 0.04
    zRef.current += (targetZ - zRef.current) * (1 - Math.exp(-delta / tau))

    camera.position.x = 0
    camera.position.y = 0
    camera.position.z = zRef.current
    camera.lookAt(0, 0, 0)
  })
}
