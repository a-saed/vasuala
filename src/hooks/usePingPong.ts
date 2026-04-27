import { useMemo, useRef } from 'react'
import { useThree }        from '@react-three/fiber'
import * as THREE          from 'three'

export function usePingPong() {
  const { size } = useThree()

  const targets = useMemo(() => {
    const opts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
    }
    return [
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
    ]
  }, [size.width, size.height])  // eslint-disable-line react-hooks/exhaustive-deps

  const idxRef = useRef(0)

  return {
    get read()  { return targets[idxRef.current] },
    get write() { return targets[1 - idxRef.current] },
    swap()      { idxRef.current = 1 - idxRef.current },
  }
}
