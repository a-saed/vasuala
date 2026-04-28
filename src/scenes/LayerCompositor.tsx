import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { SceneProps } from '@/types/audio'
import type { CompositionConfig, TransitionType } from '@/types/composition'
import tunnelVert       from '@/shaders/tunnel.vert.glsl'
import compositeFrag    from '@/shaders/composite.frag.glsl'
import transZoomInFrag  from '@/shaders/trans_zoom_in.frag.glsl'
import transZoomOutFrag from '@/shaders/trans_zoom_out.frag.glsl'
import transShatterFrag from '@/shaders/trans_shatter.frag.glsl'
import transDissFrag    from '@/shaders/trans_dissolve.frag.glsl'
import transWarpFrag    from '@/shaders/trans_warp.frag.glsl'
import { AuroraScene }            from './aurora/AuroraScene'
import { CrystalCaveScene }       from './crystal_cave/CrystalCaveScene'
import { FigureScene }            from './figure/FigureScene'
import { FractalScene }           from './fractal/FractalScene'
import { GlitchScene }            from './glitch/GlitchScene'
import { KaleidoscopeScene }      from './kaleidoscope/KaleidoscopeScene'
import { LissajousScene }         from './lissajous/LissajousScene'
import { MorphingEntity }         from './entity/MorphingEntity'
import { ParticleScene }          from './particles/ParticleScene'
import { ParticleUniverse }       from './particles3d/ParticleUniverse'
import { PlasmaScene }            from './plasma/PlasmaScene'
import { RibbonFlowScene }        from './ribbon_flow/RibbonFlowScene'
import { RippleScene }            from './ripple/RippleScene'
import { StarFieldScene }         from './star_field/StarFieldScene'
import { TerrainScene }           from './terrain/TerrainScene'
import { TunnelScene }            from './tunnel/TunnelScene'
import { WormholeScene }          from './wormhole/WormholeScene'

import { ApproachingEntityScene } from './approaching_entity/ApproachingEntityScene'
import { BlackHoleScene }         from './black_hole/BlackHoleScene'
import { CellFormsScene }         from './cell_forms/CellFormsScene'
import { CityGridScene }          from './city_grid/CityGridScene'
import { CosmosFigureScene }      from './cosmos_figure/CosmosFigureScene'
import { DnaHelixScene }          from './dna_helix/DnaHelixScene'
import { EnergyFieldScene }       from './energy_field/EnergyFieldScene'
import { GalaxyScene }            from './galaxy/GalaxyScene'
import { GodRaysScene }           from './god_rays/GodRaysScene'
import { GravityWellScene }       from './gravity_well/GravityWellScene'
import { MurmurationScene }       from './murmuration/MurmurationScene'
import { NebulaScene }            from './nebula/NebulaScene'
import { OceanScene }             from './ocean/OceanScene'
import { PlanetScene }            from './planet/PlanetScene'
import { SacredGeomScene }        from './sacred_geom/SacredGeomScene'
import { SolarSystemScene }       from './solar_system/SolarSystemScene'
import { WireframeCityScene }     from './wireframe_city/WireframeCityScene'

function SceneForName({ name, props }: { name: string; props: SceneProps }) {
  switch (name) {
    case 'approaching_entity': return <ApproachingEntityScene {...props} />
    case 'aurora':             return <AuroraScene            {...props} />
    case 'black_hole':         return <BlackHoleScene         {...props} />
    case 'cell_forms':         return <CellFormsScene         {...props} />
    case 'city_grid':          return <CityGridScene          {...props} />
    case 'cosmos_figure':      return <CosmosFigureScene      {...props} />
    case 'crystal_cave':       return <CrystalCaveScene       {...props} />
    case 'dna_helix':          return <DnaHelixScene          {...props} />
    case 'energy_field':       return <EnergyFieldScene       {...props} />
    case 'figure':             return <FigureScene             {...props} />
    case 'fractal':            return <FractalScene            {...props} />
    case 'galaxy':             return <GalaxyScene             {...props} />
    case 'glitch':             return <GlitchScene             {...props} />
    case 'god_rays':           return <GodRaysScene            {...props} />
    case 'gravity_well':       return <GravityWellScene       {...props} />
    case 'kaleidoscope':       return <KaleidoscopeScene      {...props} />
    case 'lissajous':          return <LissajousScene          {...props} />
    case 'morphing_entity':    return <MorphingEntity          {...props} />
    case 'murmuration':        return <MurmurationScene       {...props} />
    case 'nebula':             return <NebulaScene             {...props} />
    case 'ocean':              return <OceanScene              {...props} />
    case 'particles':          return <ParticleScene           {...props} />
    case 'particle_universe':  return <ParticleUniverse        {...props} />
    case 'planet':             return <PlanetScene             {...props} />
    case 'plasma':             return <PlasmaScene             {...props} />
    case 'ribbon_flow':        return <RibbonFlowScene         {...props} />
    case 'ripple':             return <RippleScene             {...props} />
    case 'sacred_geom':        return <SacredGeomScene        {...props} />
    case 'solar_system':       return <SolarSystemScene        {...props} />
    case 'star_field':         return <StarFieldScene          {...props} />
    case 'terrain':            return <TerrainScene            {...props} />
    case 'tunnel':             return <TunnelScene             {...props} />
    case 'wireframe_city':     return <WireframeCityScene      {...props} />
    case 'wormhole':           return <WormholeScene           {...props} />
    default:                   return <PlasmaScene             {...props} />
  }
}

type TransState =
  | { active: false }
  | { active: true; progress: number; duration: number; type: TransitionType }

interface Props {
  composition: CompositionConfig
  sceneProps:  SceneProps
}

export function LayerCompositor({ composition, sceneProps }: Props) {
  const { size } = useThree()

  // Four FBOs — back, mid, snapshot (old scene), tempBack (new scene during transition)
  const [backFBO, midFBO, snapshotFBO, tempBackFBO] = useMemo(() => {
    const opts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type:      THREE.HalfFloatType as THREE.TextureDataType,
    }
    return [
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
      new THREE.WebGLRenderTarget(size.width, size.height, opts),
    ]
  }, [size.width, size.height]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(
    () => () => { backFBO.dispose(); midFBO.dispose(); snapshotFBO.dispose(); tempBackFBO.dispose() },
    [backFBO, midFBO, snapshotFBO, tempBackFBO]
  )

  // Offline scenes for portal targets
  const [backScene] = useState(() => new THREE.Scene())
  const [midScene]  = useState(() => new THREE.Scene())

  // Copy scene: blits one FBO to another via a BasicMaterial fullscreen quad
  const [copyScene]  = useState(() => new THREE.Scene())
  const [copyCamera] = useState(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))
  const copyMatRef   = useRef<THREE.MeshBasicMaterial | null>(null)

  useEffect(() => {
    const mat  = new THREE.MeshBasicMaterial({ depthWrite: false, depthTest: false })
    const geo  = new THREE.PlaneGeometry(2, 2)
    const mesh = new THREE.Mesh(geo, mat)
    copyScene.add(mesh)
    copyMatRef.current = mat
    return () => { copyScene.remove(mesh); geo.dispose(); mat.dispose() }
  }, [copyScene])

  // Five transition shader materials — one per TransitionType
  const transitionMats = useMemo(() => {
    const u = () => ({
      u_from:     { value: null as THREE.Texture | null },
      u_to:       { value: null as THREE.Texture | null },
      u_progress: { value: 0 },
    })
    const mk = (frag: string) => new THREE.ShaderMaterial({
      vertexShader:   tunnelVert,
      fragmentShader: frag,
      uniforms:       u(),
      depthWrite:     false,
      depthTest:      false,
    })
    return {
      zoom_in:  mk(transZoomInFrag),
      zoom_out: mk(transZoomOutFrag),
      shatter:  mk(transShatterFrag),
      dissolve: mk(transDissFrag),
      warp:     mk(transWarpFrag),
    }
  }, [])

  useEffect(
    () => () => { Object.values(transitionMats).forEach(m => m.dispose()) },
    [transitionMats]
  )

  // Transition scene: one mesh whose material is swapped per transition type
  const [transScene]  = useState(() => new THREE.Scene())
  const [transCamera] = useState(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))
  const transMeshRef  = useRef<THREE.Mesh | null>(null)

  useEffect(() => {
    const geo  = new THREE.PlaneGeometry(2, 2)
    const mesh = new THREE.Mesh(geo, transitionMats.warp)
    transScene.add(mesh)
    transMeshRef.current = mesh
    return () => { transScene.remove(mesh); geo.dispose() }
  }, [transScene, transitionMats])

  // Compositor quad material — reads from backFBO + midFBO (unchanged)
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

  const backOpRef = useRef(0)
  const midOpRef  = useRef(0)

  // Transition state machine
  const transStateRef    = useRef<TransState>({ active: false })
  const prevBackSceneRef = useRef<string>('')

  useFrame(({ gl, camera }, delta) => {
    const lerpTo = (cur: number, target: number, tMs: number) =>
      tMs <= 0 ? target : cur + (target - cur) * (1 - Math.exp(-delta / Math.max(tMs / 3000, 0.001)))

    backOpRef.current = lerpTo(backOpRef.current, composition.back.targetOpacity, composition.back.transitionMs)
    midOpRef.current  = lerpTo(midOpRef.current,  composition.mid.targetOpacity,  composition.mid.transitionMs)

    const copyMat_   = copyMatRef.current
    const transMesh_ = transMeshRef.current

    // Detect back scene change — backFBO still holds the PREVIOUS frame (old scene)
    if (
      composition.back.scene !== prevBackSceneRef.current &&
      prevBackSceneRef.current !== '' &&
      copyMat_ !== null
    ) {
      // Snapshot old scene from backFBO → snapshotFBO
      copyMat_.map = backFBO.texture
      gl.setRenderTarget(snapshotFBO)
      gl.clear()
      gl.render(copyScene, copyCamera)

      // Wire transition material
      const type = composition.backTransition
      const mat  = transitionMats[type]
      mat.uniforms.u_from.value     = snapshotFBO.texture
      mat.uniforms.u_progress.value = 0

      if (transMesh_) transMesh_.material = mat

      transStateRef.current = {
        active:   true,
        progress: 0,
        duration: composition.transitionDuration,
        type,
      }
    }
    prevBackSceneRef.current = composition.back.scene

    const transState = transStateRef.current

    if (transState.active && transMesh_) {
      const ts = transState as { active: true; progress: number; duration: number; type: TransitionType }

      // 1. Render incoming scene → tempBackFBO
      gl.setRenderTarget(tempBackFBO)
      gl.clear()
      gl.render(backScene, camera)

      // 2. Advance progress
      ts.progress = Math.min(ts.progress + delta * 1000 / Math.max(ts.duration, 1), 1.0)

      // 3. Update transition material uniforms
      const mat = transitionMats[ts.type]
      mat.uniforms.u_to.value       = tempBackFBO.texture
      mat.uniforms.u_progress.value = ts.progress

      // 4. Render transition output → backFBO (compositor reads this)
      gl.setRenderTarget(backFBO)
      gl.clear()
      gl.render(transScene, transCamera)

      if (ts.progress >= 1.0) transStateRef.current = { active: false }

    } else {
      // Normal path: back scene renders directly into backFBO
      gl.setRenderTarget(backFBO)
      gl.clear()
      gl.render(backScene, camera)
    }

    // Mid layer always renders normally
    gl.setRenderTarget(midFBO)
    gl.clear()
    gl.render(midScene, camera)

    gl.setRenderTarget(null)

    const u = compositorMat.uniforms
    u.u_back_opacity.value = backOpRef.current
    u.u_mid_opacity.value  = midOpRef.current
  }, 2)

  return (
    <>
      {createPortal(<SceneForName name={composition.back.scene} props={sceneProps} />, backScene)}
      {createPortal(<SceneForName name={composition.mid.scene}  props={sceneProps} />, midScene)}
      <mesh scale={[2, 2, 1]}>
        <planeGeometry args={[2, 2]} />
        <primitive object={compositorMat} attach="material" />
      </mesh>
    </>
  )
}
