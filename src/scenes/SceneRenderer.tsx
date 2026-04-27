import { Canvas } from "@react-three/fiber";
import {
  EffectComposer,
  Bloom,
  ChromaticAberration,
} from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { Vector2 } from "three";
import type { AudioBands, VisualConfig } from "@/types/audio";
import { TunnelScene } from "./tunnel/TunnelScene";
import { ParticleScene } from "./particles/ParticleScene";
import { GlitchScene } from "./glitch/GlitchScene";
import { PlasmaScene } from "./plasma/PlasmaScene";
import { WormholeScene } from "./wormhole/WormholeScene";
import { KaleidoscopeScene } from "./kaleidoscope/KaleidoscopeScene";
import { TerrainScene } from "./terrain/TerrainScene";

interface SceneRendererProps {
  bands: AudioBands;
  bpm: number;
  beatPhase: number;
  beatImpulse: number;
  config: VisualConfig;
  palette: [string, string, string];
}

function ActiveScene({
  bands,
  bpm,
  beatPhase,
  beatImpulse,
  config,
  palette,
}: SceneRendererProps) {
  const sharedProps = {
    bands,
    bpm,
    beatPhase,
    beatImpulse,
    energy: 0,
    drop: false,
    intensity: config.intensity,
    palette,
  };

  switch (config.scene) {
    case "tunnel":
      return <TunnelScene {...sharedProps} />;
    case "particles":
      return <ParticleScene {...sharedProps} />;
    case "glitch":
      return <GlitchScene {...sharedProps} />;
    case "plasma":
      return <PlasmaScene {...sharedProps} />;
    case "wormhole":
      return <WormholeScene {...sharedProps} />;
    case "kaleidoscope":
      return <KaleidoscopeScene {...sharedProps} />;
    case "terrain":
      return <TerrainScene {...sharedProps} />;
    default:
      return <TunnelScene {...sharedProps} />;
  }
}

// Separate inner component so we can always render a consistent EffectComposer
// tree — conditional effects inside EffectComposer cause R3F reconciler issues.
function Effects({
  bands,
  config,
}: {
  bands: AudioBands;
  config: VisualConfig;
}) {
  // Always provide a valid Vector2; zero offset when bass is low.
  const aberrationAmount =
    bands.bass > 0.3 ? bands.bass * config.intensity * 0.003 : 0;

  const chromaticOffset = new Vector2(aberrationAmount, 0);

  return (
    <EffectComposer>
      <Bloom
        intensity={config.bloom * 2}
        luminanceThreshold={0.2}
        luminanceSmoothing={0.9}
      />
      <ChromaticAberration
        blendFunction={BlendFunction.NORMAL}
        offset={chromaticOffset}
        radialModulation={false}
        modulationOffset={0}
      />
    </EffectComposer>
  );
}

export function SceneRenderer({
  bands,
  bpm,
  beatPhase,
  beatImpulse,
  config,
  palette,
}: SceneRendererProps) {
  return (
    <Canvas
      className="w-full h-full"
      camera={{ position: [0, 0, 1], fov: 75 }}
      gl={{ antialias: false, powerPreference: "high-performance" }}
    >
      <color attach="background" args={["#000000"]} />

      <ActiveScene
        bands={bands}
        bpm={bpm}
        beatPhase={beatPhase}
        beatImpulse={beatImpulse}
        config={config}
        palette={palette}
      />

      <Effects bands={bands} config={config} />
    </Canvas>
  );
}
