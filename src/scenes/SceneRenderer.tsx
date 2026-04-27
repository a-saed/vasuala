import { useRef, useState, useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useCameraChoreography } from "@/hooks/useCameraChoreography";
import {
  EffectComposer,
  Bloom,
  ChromaticAberration,
  Vignette,
  Noise,
} from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { Vector2 } from "three";
import type { SceneProps, VisualConfig } from "@/types/audio";
import { TunnelScene } from "./tunnel/TunnelScene";
import { ParticleScene } from "./particles/ParticleScene";
import { GlitchScene } from "./glitch/GlitchScene";
import { PlasmaScene } from "./plasma/PlasmaScene";
import { WormholeScene } from "./wormhole/WormholeScene";
import { KaleidoscopeScene } from "./kaleidoscope/KaleidoscopeScene";
import { TerrainScene } from "./terrain/TerrainScene";
import { ParticleUniverse } from "./particles3d/ParticleUniverse";
import { MorphingEntity } from "./entity/MorphingEntity";
import { BackgroundParticles } from "./BackgroundParticles";

interface SceneRendererProps {
  sceneProps: SceneProps;
  config: VisualConfig;
}

function ActiveScene(props: SceneProps & { sceneName: string }) {
  const { sceneName, ...rest } = props;
  switch (sceneName) {
    case "tunnel":
      return <TunnelScene {...rest} />;
    case "particles":
      return <ParticleScene {...rest} />;
    case "glitch":
      return <GlitchScene {...rest} />;
    case "plasma":
      return <PlasmaScene {...rest} />;
    case "wormhole":
      return <WormholeScene {...rest} />;
    case "kaleidoscope":
      return <KaleidoscopeScene {...rest} />;
    case "terrain":
      return <TerrainScene {...rest} />;
    case "particle_universe":
      return <ParticleUniverse {...rest} />;
    case "morphing_entity":
      return <MorphingEntity {...rest} />;
    default:
      return <PlasmaScene {...rest} />;
  }
}

function Effects({
  sceneProps,
  config,
}: {
  sceneProps: SceneProps;
  config: VisualConfig;
}) {
  const { beatImpulse, tension, release } = sceneProps;

  const bloomIntensity = config.bloom * 2.5 + release * 1.8 + beatImpulse * 0.8;

  const aberrationOffset = beatImpulse * 0.007 + release * 0.003;
  const aberrationVec = useRef(new Vector2(0, 0));
  aberrationVec.current.set(aberrationOffset, 0);

  return (
    <EffectComposer>
      <Bloom
        intensity={bloomIntensity}
        luminanceThreshold={0.45}
        luminanceSmoothing={0.85}
      />
      <ChromaticAberration
        blendFunction={BlendFunction.NORMAL}
        offset={aberrationVec.current}
        radialModulation={false}
        modulationOffset={0}
      />
      <Noise premultiply opacity={0.035} />
      <Vignette eskil={false} offset={0.3} darkness={0.5 + tension * 0.25} />
    </EffectComposer>
  );
}

function CameraReset({ scene }: { scene: string }) {
  const { camera } = useThree();

  useEffect(() => {
    if (scene !== "morphing_entity") {
      camera.position.set(0, 0, 1);
      camera.lookAt(0, 0, 0);
    }
  }, [scene, camera]);

  return null;
}

function CameraChoreography({ tension, release, activeScene }: {
  tension: number
  release: number
  activeScene: string
}) {
  useCameraChoreography({ tension, release, activeScene })
  return null
}

const FADE_MS = 250;

export function SceneRenderer({ sceneProps, config }: SceneRendererProps) {
  // Fade-to-black overlay for scene transitions
  const [displayScene, setDisplayScene] = useState(config.scene);
  const [fading, setFading] = useState(false);
  const pendingScene = useRef(config.scene);

  useEffect(() => {
    if (config.scene === displayScene) return;
    pendingScene.current = config.scene;
    setFading(true);
    const t = setTimeout(() => {
      setDisplayScene(pendingScene.current);
      setFading(false);
    }, FADE_MS);
    return () => clearTimeout(t);
  }, [config.scene]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="w-full h-full relative">
      <Canvas
        className="w-full h-full"
        camera={{ position: [0, 0, 1], fov: 75 }}
        gl={{ antialias: false, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#000000"]} />
        <CameraReset scene={config.scene} />
        <CameraChoreography
          tension={sceneProps.tension}
          release={sceneProps.release}
          activeScene={displayScene}
        />
        <BackgroundParticles
          bass={sceneProps.bands.bass}
          mid={sceneProps.bands.mid}
          high={sceneProps.bands.high}
          beatImpulse={sceneProps.beatImpulse}
          intensity={sceneProps.intensity}
          tension={sceneProps.tension}
          release={sceneProps.release}
          phase={sceneProps.phase}
          palette={sceneProps.palette}
        />
        <ActiveScene {...sceneProps} sceneName={displayScene} />
        <Effects sceneProps={sceneProps} config={config} />
      </Canvas>

      {/* Crossfade overlay */}
      <div
        className="absolute inset-0 bg-black pointer-events-none"
        style={{
          opacity: fading ? 1 : 0,
          transition: fading ? "none" : `opacity ${FADE_MS}ms ease`,
        }}
      />
    </div>
  );
}
