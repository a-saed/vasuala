import { useState, useCallback } from "react";
import { useAudioEngine } from "@/hooks/useAudioEngine";
import { SceneRenderer } from "@/scenes/SceneRenderer";
import { HUD } from "@/components/hud/HUD";
import { getPaletteColors } from "@/lib/palettes";
import type { VisualConfig } from "@/types/audio";

const DEFAULT_CONFIG: VisualConfig = {
  scene: "tunnel",
  palette: "void",
  intensity: 0.7,
  bloom: 0.6,
  autopilot: false,
};

export default function App() {
  const [config, setConfig] = useState<VisualConfig>(DEFAULT_CONFIG);

  const { bands, bpm, beatPhase, beatImpulse, energy, drop, isRunning, error, start, stop } =
    useAudioEngine();

  const palette = getPaletteColors(config.palette);

  const onMicStart = useCallback(() => {
    start("microphone");
  }, [start]);

  const onFileUpload = useCallback(
    (file: File) => {
      start("file", file);
    },
    [start],
  );

  const onStop = useCallback(() => {
    stop();
  }, [stop]);

  const onConfigChange = useCallback((next: VisualConfig) => {
    setConfig(next);
  }, []);

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      {/* Scene fills the entire viewport */}
      <div className="absolute inset-0">
        <SceneRenderer
          bands={bands}
          bpm={bpm}
          beatPhase={beatPhase}
          beatImpulse={beatImpulse}
          config={config}
          palette={palette}
        />
      </div>

      {/* Wordmark — top left */}
      <div className="absolute top-4 left-4 z-40 pointer-events-none select-none">
        <span
          className="font-mono text-xs font-semibold tracking-[0.25em] uppercase"
          style={{ color: "rgba(255,255,255,0.28)", letterSpacing: "0.3em" }}
        >
          VASUALA
        </span>
      </div>

      {/* Error badge — top right */}
      {error && (
        <div className="absolute top-4 right-4 z-40 pointer-events-none">
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono"
            style={{
              background: "rgba(220,38,38,0.18)",
              border: "1px solid rgba(220,38,38,0.4)",
              color: "#fca5a5",
              backdropFilter: "blur(8px)",
              WebkitBackdropFilter: "blur(8px)",
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
            {error}
          </div>
        </div>
      )}

      {/* HUD overlay */}
      <HUD
        config={config}
        onConfigChange={onConfigChange}
        isRunning={isRunning}
        bpm={bpm}
        beatPhase={beatPhase}
        energy={energy}
        drop={drop}
        onMicStart={onMicStart}
        onFileUpload={onFileUpload}
        onStop={onStop}
      />
    </div>
  );
}
