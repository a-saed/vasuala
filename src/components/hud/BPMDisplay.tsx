import { useEffect, useRef, useState } from "react";

interface BPMDisplayProps {
  bpm: number;
  beatPhase: number;
}

export function BPMDisplay({ bpm, beatPhase }: BPMDisplayProps) {
  const [pulse, setPulse] = useState(false);
  const prevPhaseRef = useRef<number>(beatPhase);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const prev = prevPhaseRef.current;
    const curr = beatPhase;

    // Detect beat: phase wraps from high (>0.8) back to low (<0.2)
    if (prev > 0.8 && curr < 0.2) {
      setPulse(true);
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = setTimeout(() => setPulse(false), 120);
    }

    prevPhaseRef.current = curr;
  }, [beatPhase]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-0.5 select-none">
      <span className="text-[9px] font-mono font-semibold tracking-[0.2em] text-white/40 uppercase">
        BPM
      </span>
      <div
        className="relative flex items-center justify-center"
        style={{
          transform: pulse ? "scale(1.15)" : "scale(1.0)",
          transition: pulse
            ? "transform 0.05s ease-out"
            : "transform 0.15s ease-in",
        }}
      >
        {/* Glow halo */}
        <div
          className="absolute inset-0 rounded-sm pointer-events-none"
          style={{
            boxShadow: pulse
              ? "0 0 12px 3px rgba(0,255,65,0.7), 0 0 24px 6px rgba(0,255,65,0.3)"
              : "0 0 4px 1px rgba(0,255,65,0.2)",
            transition: "box-shadow 0.1s ease",
          }}
        />
        <span
          className="relative font-mono font-bold tabular-nums leading-none"
          style={{
            fontSize: "1.6rem",
            letterSpacing: "-0.02em",
            color: pulse ? "#00ff41" : "#a0ffc0",
            textShadow: pulse
              ? "0 0 8px #00ff41, 0 0 16px rgba(0,255,65,0.5)"
              : "0 0 6px rgba(0,255,65,0.3)",
            transition: "color 0.1s ease, text-shadow 0.1s ease",
          }}
        >
          {/* figure space (\u2007) used as padding to keep width stable */}
          {String(Math.round(bpm)).padStart(3, "\u2007")}
        </span>
      </div>
    </div>
  );
}
