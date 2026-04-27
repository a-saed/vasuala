import { useRef, useState, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { EffectComposer, Bloom, ChromaticAberration, Vignette } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { Vector2 } from 'three'
import type { SceneProps, VisualConfig } from '@/types/audio'
import { TunnelScene }       from './tunnel/TunnelScene'
import { ParticleScene }     from './particles/ParticleScene'
import { GlitchScene }       from './glitch/GlitchScene'
import { PlasmaScene }       from './plasma/PlasmaScene'
import { WormholeScene }     from './wormhole/WormholeScene'
import { KaleidoscopeScene } from './kaleidoscope/KaleidoscopeScene'
import { TerrainScene }      from './terrain/TerrainScene'

interface SceneRendererProps {
  sceneProps: SceneProps
  config: VisualConfig
}

function ActiveScene(props: SceneProps & { sceneName: string }) {
  const { sceneName, ...rest } = props
  switch (sceneName) {
    case 'tunnel':       return <TunnelScene       {...rest} />
    case 'particles':    return <ParticleScene     {...rest} />
    case 'glitch':       return <GlitchScene       {...rest} />
    case 'plasma':       return <PlasmaScene       {...rest} />
    case 'wormhole':     return <WormholeScene     {...rest} />
    case 'kaleidoscope': return <KaleidoscopeScene {...rest} />
    case 'terrain':      return <TerrainScene      {...rest} />
    default:             return <PlasmaScene       {...rest} />
  }
}

function Effects({ sceneProps, config }: { sceneProps: SceneProps; config: VisualConfig }) {
  const aberration = sceneProps.bands.bass > 0.3
    ? sceneProps.bands.bass * config.intensity * 0.004 + sceneProps.beatImpulse * 0.006
    : 0

  return (
    <EffectComposer>
      <Bloom
        intensity={config.bloom * 3}
        luminanceThreshold={0.15}
        luminanceSmoothing={0.85}
      />
      <ChromaticAberration
        blendFunction={BlendFunction.NORMAL}
        offset={new Vector2(aberration, 0)}
        radialModulation={false}
        modulationOffset={0}
      />
      <Vignette eskil={false} offset={0.3} darkness={0.8} />
    </EffectComposer>
  )
}

const FADE_MS = 250

export function SceneRenderer({ sceneProps, config }: SceneRendererProps) {
  // Fade-to-black overlay for scene transitions
  const [displayScene, setDisplayScene] = useState(config.scene)
  const [fading, setFading] = useState(false)
  const pendingScene = useRef(config.scene)

  useEffect(() => {
    if (config.scene === displayScene) return
    pendingScene.current = config.scene
    setFading(true)
    const t = setTimeout(() => {
      setDisplayScene(pendingScene.current)
      setFading(false)
    }, FADE_MS)
    return () => clearTimeout(t)
  }, [config.scene])  // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="w-full h-full relative">
      <Canvas
        className="w-full h-full"
        camera={{ position: [0, 0, 1], fov: 75 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#000000']} />
        <ActiveScene {...sceneProps} sceneName={displayScene} />
        <Effects sceneProps={sceneProps} config={config} />
      </Canvas>

      {/* Crossfade overlay */}
      <div
        className="absolute inset-0 bg-black pointer-events-none"
        style={{
          opacity: fading ? 1 : 0,
          transition: fading ? 'none' : `opacity ${FADE_MS}ms ease`,
        }}
      />
    </div>
  )
}
