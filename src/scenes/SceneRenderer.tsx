import { useEffect, useRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import {
  EffectComposer, Bloom, ChromaticAberration, Vignette, Noise,
} from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { Vector2 } from 'three'
import type { SceneProps } from '@/types/audio'
import type { CompositionConfig } from '@/types/composition'
import { useCameraChoreography } from '@/hooks/useCameraChoreography'
import { LayerCompositor } from './LayerCompositor'

interface SceneRendererProps {
  sceneProps:  SceneProps
  composition: CompositionConfig
}

function CameraReset({ backScene }: { backScene: string }) {
  const { camera } = useThree()
  useEffect(() => {
    if (backScene !== 'morphing_entity') {
      camera.position.set(0, 0, 1)
      camera.lookAt(0, 0, 0)
    }
  }, [backScene, camera])
  return null
}

function CameraChoreography({ tension, release, backScene }: {
  tension: number; release: number; backScene: string
}) {
  useCameraChoreography({ tension, release, backScene })
  return null
}

function Effects({ sceneProps }: { sceneProps: SceneProps }) {
  const { beatImpulse, tension, release } = sceneProps
  const bloomIntensity   = 0.65 * 2.5 + release * 1.8 + beatImpulse * 0.8
  const aberrationOffset = beatImpulse * 0.007 + release * 0.003
  const aberrationVec    = useRef(new Vector2(0, 0))
  aberrationVec.current.set(aberrationOffset, 0)

  return (
    <EffectComposer>
      <Bloom intensity={bloomIntensity} luminanceThreshold={0.45} luminanceSmoothing={0.85} />
      <ChromaticAberration
        blendFunction={BlendFunction.NORMAL}
        offset={aberrationVec.current}
        radialModulation={false}
        modulationOffset={0}
      />
      <Noise premultiply opacity={0.035} />
      <Vignette eskil={false} offset={0.3} darkness={0.5 + tension * 0.25} />
    </EffectComposer>
  )
}

export function SceneRenderer({ sceneProps, composition }: SceneRendererProps) {
  return (
    <div className="w-full h-full">
      <Canvas
        className="w-full h-full"
        camera={{ position: [0, 0, 1], fov: 75 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#000000']} />
        <CameraReset     backScene={composition.back.scene} />
        <CameraChoreography
          tension={sceneProps.tension}
          release={sceneProps.release}
          backScene={composition.back.scene}
        />
        <LayerCompositor composition={composition} sceneProps={sceneProps} />
        <Effects sceneProps={sceneProps} />
      </Canvas>
    </div>
  )
}
