import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { Points } from "three";
import particlesVert from "../../shaders/particles.vert.glsl";
import particlesFrag from "../../shaders/particles.frag.glsl";
import type { AudioBands } from "../../types/audio";

interface ParticleSceneProps {
  bands: AudioBands;
  bpm: number;
  beatPhase: number;
  intensity: number;
  palette: [string, string, string];
}

const PARTICLE_COUNT = 5000;

export function ParticleScene({
  bands,
  beatPhase,
  intensity,
  palette,
}: ParticleSceneProps) {
  const meshRef = useRef<Points>(null!);
  const materialRef = useRef<THREE.ShaderMaterial>(null!);

  // Build BufferGeometry once
  const { geometry, uniforms } = useMemo(() => {
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const aOffset = new Float32Array(PARTICLE_COUNT * 3);
    const aSpeed = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // Random point on sphere of radius 2
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 2.0;

      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.sin(phi) * Math.sin(theta);
      const z = r * Math.cos(phi);

      positions[i * 3 + 0] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      aOffset[i * 3 + 0] = x;
      aOffset[i * 3 + 1] = y;
      aOffset[i * 3 + 2] = z;

      // Speed: 0.3 – 1.5
      aSpeed[i] = 0.3 + Math.random() * 1.2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aOffset", new THREE.BufferAttribute(aOffset, 3));
    geo.setAttribute("aSpeed", new THREE.BufferAttribute(aSpeed, 1));

    const uni = {
      u_time: { value: 0 },
      u_bass: { value: 0 },
      u_mid: { value: 0 },
      u_high: { value: 0 },
      u_intensity: { value: 1 },
      u_beatPhase: { value: 0 },
      u_presence: { value: 0 },
      u_color0: { value: new THREE.Color(0x000000) },
      u_color1: { value: new THREE.Color(0xff00ff) },
      u_color2: { value: new THREE.Color(0x00ffff) },
    };

    return { geometry: geo, uniforms: uni };
  }, []);

  useFrame(({ clock }) => {
    const mat = materialRef.current;
    const mesh = meshRef.current;
    if (!mat || !mesh) return;

    mat.uniforms.u_time.value = clock.getElapsedTime();
    mat.uniforms.u_bass.value = bands.bass;
    mat.uniforms.u_mid.value = bands.mid;
    mat.uniforms.u_high.value = bands.high;
    mat.uniforms.u_presence.value = bands.presence;
    mat.uniforms.u_intensity.value = intensity;
    mat.uniforms.u_beatPhase.value = beatPhase;

    mat.uniforms.u_color0.value.set(palette[0]);
    mat.uniforms.u_color1.value.set(palette[1]);
    mat.uniforms.u_color2.value.set(palette[2]);

    // Slow Y-axis rotation, faster when mid is active
    mesh.rotation.y += 0.001 + bands.mid * 0.01;
  });

  return (
    <points ref={meshRef}>
      <primitive object={geometry} attach="geometry" />
      <shaderMaterial
        ref={materialRef}
        vertexShader={particlesVert}
        fragmentShader={particlesFrag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
