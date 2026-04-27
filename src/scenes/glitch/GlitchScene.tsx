import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ShaderMaterial } from "three";
import type { AudioBands } from "@/types/audio";

import glitchVert from "../../shaders/tunnel.vert.glsl";
import glitchFrag from "../../shaders/glitch.frag.glsl";

interface GlitchSceneProps {
  bands: AudioBands;
  bpm: number;
  beatPhase: number;
  intensity: number;
  palette: [string, string, string];
}

export function GlitchScene({ bands, intensity, palette }: GlitchSceneProps) {
  const materialRef = useRef<ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      u_time: { value: 0 },
      u_bass: { value: 0 },
      u_mid: { value: 0 },
      u_high: { value: 0 },
      u_intensity: { value: intensity },
      u_color0: { value: new THREE.Color(palette[0]) },
      u_color1: { value: new THREE.Color(palette[1]) },
      u_color2: { value: new THREE.Color(palette[2]) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useFrame(({ clock }) => {
    const mat = materialRef.current;
    if (!mat) return;

    mat.uniforms.u_time.value = clock.getElapsedTime();
    mat.uniforms.u_bass.value = bands.bass;
    mat.uniforms.u_mid.value = bands.mid;
    mat.uniforms.u_high.value = bands.high;
    mat.uniforms.u_intensity.value = intensity;

    mat.uniforms.u_color0.value.set(palette[0]);
    mat.uniforms.u_color1.value.set(palette[1]);
    mat.uniforms.u_color2.value.set(palette[2]);
  });

  return (
    <mesh>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={materialRef}
        vertexShader={glitchVert}
        fragmentShader={glitchFrag}
        uniforms={uniforms}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}
