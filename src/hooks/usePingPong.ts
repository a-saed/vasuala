import { useEffect, useRef } from 'react'
import { useThree }          from '@react-three/fiber'
import * as THREE            from 'three'

export function usePingPong() {
  const { size } = useThree()

  const targetsRef = useRef<[THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] | null>(null)
  const idxRef     = useRef(0)

  useEffect(() => {
    const opts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
    }
    const next: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
    ]
    const old = targetsRef.current
    targetsRef.current = next
    return () => {
      old?.[0].dispose()
      old?.[1].dispose()
    }
  }, [size.width, size.height])

  return {
    get read()  { return targetsRef.current![idxRef.current] },
    get write() { return targetsRef.current![1 - idxRef.current] },
    swap()      { idxRef.current = 1 - idxRef.current },
  }
}
