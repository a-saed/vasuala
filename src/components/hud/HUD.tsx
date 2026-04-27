import { useRef, useState, useEffect, useCallback } from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";
import { Mic, Upload, Square } from "lucide-react";
import { BPMDisplay } from "./BPMDisplay";
import { PALETTES } from "@/lib/palettes";
import type { VisualConfig, SceneName, PaletteName } from "@/types/audio";

interface HUDProps {
  config: VisualConfig;
  onConfigChange: (config: VisualConfig) => void;
  isRunning: boolean;
  bpm: number;
  beatPhase: number;
  onMicStart: () => void;
  onFileUpload: (file: File) => void;
  onStop: () => void;
}

const PALETTE_ACCENT: Record<PaletteName, string> = {
  acid: "#00ff41",
  void: "#6b2fa0",
  neon: "#ff00ff",
  infrared: "#ff4500",
  mono: "#888888",
  sunset: "#ff6b35",
  ocean: "#0077b6",
  techno: "#00f5d4",
  fire: "#ff4800",
  ultraviolet: "#7b2fff",
};

const SCENES: { key: SceneName; label: string }[] = [
  { key: "tunnel", label: "Tunnel" },
  { key: "particles", label: "Particles" },
  { key: "glitch", label: "Glitch" },
];

const PALETTES_ORDER: PaletteName[] = [
  "acid",
  "void",
  "neon",
  "infrared",
  "mono",
];

function Divider() {
  return <div className="w-px self-stretch bg-white/10 mx-1 shrink-0" />;
}

export function HUD({
  config,
  onConfigChange,
  isRunning,
  bpm,
  beatPhase,
  onMicStart,
  onFileUpload,
  onStop,
}: HUDProps) {
  const [visible, setVisible] = useState(true);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetHideTimer = useCallback(() => {
    setVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setVisible(false), 3000);
  }, []);

  useEffect(() => {
    resetHideTimer();
    const onMove = () => resetHideTimer();
    window.addEventListener("mousemove", onMove);
    window.addEventListener("touchstart", onMove);
    window.addEventListener("touchmove", onMove);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("touchstart", onMove);
      window.removeEventListener("touchmove", onMove);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [resetHideTimer]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileUpload(file);
      // reset so same file can be re-selected
      e.target.value = "";
    }
  };

  const patch = (partial: Partial<VisualConfig>) =>
    onConfigChange({ ...config, ...partial });

  // Determine active input source for ring highlight
  // We can't know which source is active from props alone, so we show mic/upload
  // rings based on isRunning — parent must track which source is active.
  // We expose onMicStart / onFileUpload so the parent knows.

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-50 flex justify-center pb-5 pointer-events-none"
      style={{
        opacity: visible ? 1 : 0,
        transition: "opacity 500ms ease",
      }}
    >
      {/* pill bar */}
      <div
        className="pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-2xl"
        style={{
          background: "rgba(0,0,0,0.65)",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
        }}
        onMouseEnter={resetHideTimer}
        onMouseMove={resetHideTimer}
      >
        {/* ── INPUT ── */}
        <div className="flex items-center gap-2">
          {/* Mic */}
          <button
            onClick={onMicStart}
            className="relative w-9 h-9 rounded-full flex items-center justify-center transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
            title="Microphone input"
            style={
              isRunning
                ? {
                    boxShadow:
                      "0 0 0 2px #22c55e, 0 0 8px 2px rgba(34,197,94,0.4)",
                    animation: "hud-ring-pulse 2s ease-in-out infinite",
                  }
                : {}
            }
          >
            <Mic className="w-4 h-4 text-white/70" />
          </button>

          {/* Upload */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="relative w-9 h-9 rounded-full flex items-center justify-center transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
            title="Upload audio file"
          >
            <Upload className="w-4 h-4 text-white/70" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        <Divider />

        {/* ── SCENE PICKER ── */}
        <div className="flex items-center gap-1">
          {SCENES.map(({ key, label }) => {
            const active = config.scene === key;
            return (
              <button
                key={key}
                onClick={() => patch({ scene: key })}
                className={[
                  "px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-all focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40",
                  active
                    ? "bg-white text-black"
                    : "text-white/50 hover:text-white/80 hover:bg-white/10",
                ].join(" ")}
              >
                {label}
              </button>
            );
          })}
        </div>

        <Divider />

        {/* ── PALETTE PICKER ── */}
        <div className="flex items-center gap-2">
          {PALETTES_ORDER.map((name) => {
            const color = PALETTES[name][0];
            const active = config.palette === name;
            return (
              <button
                key={name}
                onClick={() => patch({ palette: name })}
                title={name}
                className="w-5 h-5 rounded-full transition-all focus:outline-none shrink-0"
                style={{
                  background: color,
                  boxShadow: active
                    ? `0 0 0 2px #000, 0 0 0 3.5px ${PALETTE_ACCENT[name]}, 0 0 8px 2px ${PALETTE_ACCENT[name]}55`
                    : "0 0 0 1px rgba(255,255,255,0.12)",
                  transform: active ? "scale(1.2)" : "scale(1)",
                }}
              />
            );
          })}
        </div>

        <Divider />

        {/* ── INTENSITY SLIDER ── */}
        <SliderControl
          label="INT"
          value={config.intensity}
          onChange={(v) => patch({ intensity: v })}
        />

        {/* ── BLOOM SLIDER ── */}
        <SliderControl
          label="BLOOM"
          value={config.bloom}
          onChange={(v) => patch({ bloom: v })}
        />

        <Divider />

        {/* ── BPM DISPLAY ── */}
        <BPMDisplay bpm={bpm} beatPhase={beatPhase} />

        {/* ── STOP (only when running) ── */}
        {isRunning && (
          <>
            <Divider />
            <button
              onClick={onStop}
              className="w-9 h-9 rounded-full flex items-center justify-center transition-colors hover:bg-red-500/20 focus:outline-none focus-visible:ring-1 focus-visible:ring-red-400/60"
              title="Stop"
            >
              <Square className="w-4 h-4 text-red-400 fill-red-400" />
            </button>
          </>
        )}
      </div>

      {/* keyframe for mic ring pulse — injected once via a style tag */}
      <style>{`
        @keyframes hud-ring-pulse {
          0%, 100% { box-shadow: 0 0 0 2px #22c55e, 0 0 6px 2px rgba(34,197,94,0.35); }
          50%       { box-shadow: 0 0 0 2px #22c55e, 0 0 14px 4px rgba(34,197,94,0.6); }
        }
      `}</style>
    </div>
  );
}

// ── Inline slider sub-component ───────────────────────────────────────────────

interface SliderControlProps {
  label: string;
  value: number; // 0–1
  onChange: (v: number) => void;
}

function SliderControl({ label, value, onChange }: SliderControlProps) {
  return (
    <div className="flex flex-col items-center gap-1" style={{ width: 76 }}>
      <span className="text-[9px] font-mono font-semibold tracking-[0.18em] text-white/40 uppercase">
        {label}
      </span>
      <SliderPrimitive.Root
        min={0}
        max={100}
        step={1}
        value={[Math.round(value * 100)]}
        onValueChange={([v]) => onChange(v / 100)}
        className="relative flex w-full touch-none select-none items-center"
      >
        <SliderPrimitive.Track className="relative h-0.75 w-full grow overflow-hidden rounded-full bg-white/15">
          <SliderPrimitive.Range className="absolute h-full rounded-full bg-white/70" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb className="block h-3.5 w-3.5 rounded-full border border-white/30 bg-white shadow-md transition-transform hover:scale-110 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/50 disabled:pointer-events-none disabled:opacity-50" />
      </SliderPrimitive.Root>
    </div>
  );
}
