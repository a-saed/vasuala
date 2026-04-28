import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'
import type { CompositionConfig } from '@/types/composition'
import tunnelVert    from '@/shaders/tunnel.vert.glsl'
import compositeFrag from '@/shaders/composite.frag.glsl'
import { AuroraScene }       from './aurora/AuroraScene'
import { CrystalCaveScene }  from './crystal_cave/CrystalCaveScene'
import { FigureScene }       from './figure/FigureScene'
import { FractalScene }      from './fractal/FractalScene'
import { GlitchScene }       from './glitch/GlitchScene'
import { KaleidoscopeScene } from './kaleidoscope/KaleidoscopeScene'
import { LissajousScene }    from './lissajous/LissajousScene'
import { MorphingEntity }    from './entity/MorphingEntity'
import { ParticleScene }     from './particles/ParticleScene'
import { ParticleUniverse }  from './particles3d/ParticleUniverse'
import { PlasmaScene }       from './plasma/PlasmaScene'
import { RibbonFlowScene }   from './ribbon_flow/RibbonFlowScene'
import { RippleScene }       from './ripple/RippleScene'
import { StarFieldScene }    from './star_field/StarFieldScene'
import { TerrainScene }      from './terrain/TerrainScene'
import { TunnelScene }       from './tunnel/TunnelScene'
import { WormholeScene }     from './wormhole/WormholeScene'

function SceneForName({ name, props }: { name: string; props: SceneProps }) {
  switch (name) {
    case 'aurora':           return <AuroraScene        {...props} />
    case 'crystal_cave':     return <CrystalCaveScene   {...props} />
    case 'figure':           return <FigureScene         {...props} />
    case 'fractal':          return <FractalScene        {...props} />
    case 'glitch':           return <GlitchScene         {...props} />
    case 'kaleidoscope':     return <KaleidoscopeScene  {...props} />
    case 'lissajous':        return <LissajousScene      {...props} />
    case 'morphing_entity':  return <MorphingEntity      {...props} />
    case 'particles':        return <ParticleScene       {...props} />
    case 'particle_universe':return <ParticleUniverse    {...props} />
    case 'plasma':           return <PlasmaScene         {...props} />
    case 'ribbon_flow':      return <RibbonFlowScene     {...props} />
    case 'ripple':           return <RippleScene         {...props} />
    case 'star_field':       return <StarFieldScene      {...props} />
    case 'terrain':          return <TerrainScene        {...props} />
    case 'tunnel':           return <TunnelScene         {...props} />
    case 'wormhole':         return <WormholeScene       {...props} />
    default:                 return <PlasmaScene         {...props} />
  }
}

interface Props {
  composition: CompositionConfig
  sceneProps:  SceneProps
}

export function LayerCompositor({ composition, sceneProps }: Props) {
  const { size } = useThree()

  // Two FBOs — one per layer
  const [backFBO, midFBO] = useMemo(() => {
    const opts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type:      THREE.HalfFloatType as THREE.TextureDataType,
    }
    return [
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
    ]
  }, [size.width, size.height])  // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { backFBO.dispose(); midFBO.dispose() }, [backFBO, midFBO])

  // Two offline THREE.Scene instances for portal targets
  const [backScene] = useState(() => new THREE.Scene())
  const [midScene]  = useState(() => new THREE.Scene())

  // Compositor shader material (stable ref — uniforms mutated each frame)
  const compositorMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader:   tunnelVert,
    fragmentShader: compositeFrag,
    uniforms: {
      u_back:         { value: backFBO.texture },
      u_mid:          { value: midFBO.texture },
      u_back_opacity: { value: 0 },
      u_mid_opacity:  { value: 0 },
    },
    depthWrite: false,
    depthTest:  false,
  }), [backFBO, midFBO])

  // Current rendered opacities (refs — no re-render on change)
  const backOpRef = useRef(0)
  const midOpRef  = useRef(0)

  // priority 2: runs after ping-pong FBO scenes (priority 1)
  useFrame(({ gl, camera }, delta) => {
    const lerpTo = (cur: number, target: number, tMs: number) =>
      tMs <= 0 ? target : cur + (target - cur) * (1 - Math.exp(-delta / Math.max(tMs / 3000, 0.001)))

    backOpRef.current = lerpTo(backOpRef.current, composition.back.targetOpacity, composition.back.transitionMs)
    midOpRef.current  = lerpTo(midOpRef.current,  composition.mid.targetOpacity,  composition.mid.transitionMs)

    // Render back layer → backFBO
    gl.setRenderTarget(backFBO)
    gl.clear()
    gl.render(backScene, camera)

    // Render mid layer → midFBO
    gl.setRenderTarget(midFBO)
    gl.clear()
    gl.render(midScene, camera)

    // Reset so r3f default render goes to screen
    gl.setRenderTarget(null)

    // Update compositor uniforms
    const u = compositorMat.uniforms
    u.u_back_opacity.value = backOpRef.current
    u.u_mid_opacity.value  = midOpRef.current
  }, 2)

  return (
    <>
      {createPortal(<SceneForName name={composition.back.scene} props={sceneProps} />, backScene)}
      {createPortal(<SceneForName name={composition.mid.scene}  props={sceneProps} />, midScene)}
      {/* Compositor quad lives in the main scene — rendered by r3f default loop */}
      <mesh scale={[2, 2, 1]}>
        <planeGeometry args={[2, 2]} />
        <primitive object={compositorMat} attach="material" />
      </mesh>
    </>
  )
}
