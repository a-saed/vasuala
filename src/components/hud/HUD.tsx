import { useRef, useState, useEffect, useCallback } from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'
import { Mic, Upload, Square, Zap } from 'lucide-react'
import { BPMDisplay } from './BPMDisplay'
import { PALETTES, PALETTE_NAMES } from '@/lib/palettes'
import type { VisualConfig, SceneName, PaletteName } from '@/types/audio'

interface HUDProps {
  config: VisualConfig
  onConfigChange: (config: VisualConfig) => void
  isRunning: boolean
  bpm: number
  beatPhase: number
  energy: number
  drop: boolean
  onMicStart: () => void
  onFileUpload: (file: File) => void
  onStop: () => void
}

const SCENES: { key: SceneName; label: string; shortcut: string }[] = [
  { key: 'plasma',       label: 'Plasma',    shortcut: '1' },
  { key: 'wormhole',     label: 'Wormhole',  shortcut: '2' },
  { key: 'kaleidoscope', label: 'Kaleido',   shortcut: '3' },
  { key: 'terrain',      label: 'Terrain',   shortcut: '4' },
  { key: 'tunnel',       label: 'Tunnel',    shortcut: '5' },
  { key: 'particles',    label: 'Particles', shortcut: '6' },
  { key: 'glitch',       label: 'Glitch',    shortcut: '7' },
]

function Divider() {
  return <div className="w-px self-stretch bg-white/10 mx-1 shrink-0" />
}

export function HUD({
  config, onConfigChange, isRunning, bpm, beatPhase,
  // energy and drop are surfaced for parent hooks (e.g. useAutoScene); unused internally
  energy: _energy, drop: _drop,
  onMicStart, onFileUpload, onStop,
}: HUDProps) {
  const [visible, setVisible]   = useState(true)
  const hideTimerRef            = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fileInputRef            = useRef<HTMLInputElement>(null)

  const resetHideTimer = useCallback(() => {
    setVisible(true)
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
    hideTimerRef.current = setTimeout(() => setVisible(false), 4000)
  }, [])

  useEffect(() => {
    resetHideTimer()
    const events = ['mousemove', 'touchstart', 'touchmove', 'keydown'] as const
    events.forEach(e => window.addEventListener(e, resetHideTimer))
    return () => {
      events.forEach(e => window.removeEventListener(e, resetHideTimer))
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
    }
  }, [resetHideTimer])

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      const n = parseInt(e.key)
      if (n >= 1 && n <= 7) {
        onConfigChange({ ...config, scene: SCENES[n - 1].key })
        return
      }
      if (e.key === 'p' || e.key === 'P') {
        const idx = PALETTE_NAMES.indexOf(config.palette)
        const next = PALETTE_NAMES[(idx + 1) % PALETTE_NAMES.length]
        onConfigChange({ ...config, palette: next })
        return
      }
      if (e.key === 'a' || e.key === 'A') {
        onConfigChange({ ...config, autopilot: !config.autopilot })
        return
      }
      if (e.key === 'Escape' && isRunning) {
        onStop()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [config, onConfigChange, isRunning, onStop])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) { onFileUpload(file); e.target.value = '' }
  }

  const patch = (partial: Partial<VisualConfig>) => onConfigChange({ ...config, ...partial })

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-50 flex justify-center pb-5 pointer-events-none"
      style={{ opacity: visible ? 1 : 0, transition: 'opacity 600ms ease' }}
    >
      <div
        className="pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-2xl"
        style={{
          background: 'rgba(0,0,0,0.7)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: '0 8px 40px rgba(0,0,0,0.7)',
        }}
        onMouseEnter={resetHideTimer}
        onMouseMove={resetHideTimer}
      >
        {/* ── INPUT ── */}
        <div className="flex items-center gap-2">
          <button
            onClick={onMicStart}
            className="w-9 h-9 rounded-full flex items-center justify-center transition-colors hover:bg-white/10 focus:outline-none"
            title="Mic (microphone input)"
            style={isRunning ? { boxShadow: '0 0 0 2px #22c55e, 0 0 10px 2px rgba(34,197,94,0.4)' } : {}}
          >
            <Mic className="w-4 h-4 text-white/70" />
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-9 h-9 rounded-full flex items-center justify-center transition-colors hover:bg-white/10 focus:outline-none"
            title="Upload audio file"
          >
            <Upload className="w-4 h-4 text-white/70" />
          </button>
          <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleFileChange} />
        </div>

        <Divider />

        {/* ── SCENE PICKER ── */}
        <div className="flex items-center gap-1">
          {SCENES.map(({ key, label, shortcut }) => {
            const active = config.scene === key
            return (
              <button
                key={key}
                onClick={() => patch({ scene: key })}
                className={[
                  'relative px-2.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-all focus:outline-none',
                  active ? 'bg-white text-black' : 'text-white/45 hover:text-white/80 hover:bg-white/10',
                ].join(' ')}
                title={`${label} (${shortcut})`}
              >
                {label}
                <span className="absolute top-0.5 right-0.5 text-[7px] font-mono opacity-40">{shortcut}</span>
              </button>
            )
          })}
        </div>

        <Divider />

        {/* ── PALETTE PICKER ── */}
        <div className="flex items-center gap-1.5">
          {PALETTE_NAMES.map((name) => {
            const [c0, c1] = PALETTES[name]
            const active   = config.palette === name
            return (
              <button
                key={name}
                onClick={() => patch({ palette: name as PaletteName })}
                title={name}
                className="rounded-full transition-all focus:outline-none shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${c0}, ${c1})`,
                  boxShadow: active
                    ? `0 0 0 1.5px #000, 0 0 0 3px ${c1}, 0 0 8px 2px ${c1}88`
                    : '0 0 0 1px rgba(255,255,255,0.1)',
                  transform: active ? 'scale(1.3)' : 'scale(1)',
                  width: '18px', height: '18px',
                }}
              />
            )
          })}
        </div>

        <Divider />

        {/* ── SLIDERS ── */}
        <SliderControl label="INT"   value={config.intensity} onChange={v => patch({ intensity: v })} />
        <SliderControl label="BLOOM" value={config.bloom}     onChange={v => patch({ bloom: v })} />

        <Divider />

        {/* ── BPM ── */}
        <BPMDisplay bpm={bpm} beatPhase={beatPhase} />

        <Divider />

        {/* ── AUTO-PILOT ── */}
        <button
          onClick={() => patch({ autopilot: !config.autopilot })}
          className={[
            'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all focus:outline-none',
            config.autopilot
              ? 'bg-purple-500/30 text-purple-300 border border-purple-500/40'
              : 'text-white/40 hover:text-white/70 hover:bg-white/10',
          ].join(' ')}
          title="Auto-pilot (A)"
        >
          <Zap className="w-3 h-3" />
          AUTO
        </button>

        {/* ── STOP ── */}
        {isRunning && (
          <>
            <Divider />
            <button
              onClick={onStop}
              className="w-9 h-9 rounded-full flex items-center justify-center transition-colors hover:bg-red-500/20 focus:outline-none"
              title="Stop (Escape)"
            >
              <Square className="w-4 h-4 text-red-400 fill-red-400" />
            </button>
          </>
        )}
      </div>
    </div>
  )
}

// ── Slider ──────────────────────────────────────────────────────────────────
interface SliderControlProps {
  label: string
  value: number
  onChange: (v: number) => void
}

function SliderControl({ label, value, onChange }: SliderControlProps) {
  return (
    <div className="flex flex-col items-center gap-1" style={{ width: 72 }}>
      <span className="text-[9px] font-mono font-semibold tracking-[0.18em] text-white/35 uppercase">
        {label}
      </span>
      <SliderPrimitive.Root
        min={0} max={100} step={1}
        value={[Math.round(value * 100)]}
        onValueChange={([v]) => onChange(v / 100)}
        className="relative flex w-full touch-none select-none items-center"
      >
        <SliderPrimitive.Track className="relative h-0.5 w-full grow overflow-hidden rounded-full bg-white/15">
          <SliderPrimitive.Range className="absolute h-full rounded-full bg-white/60" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb className="block h-3 w-3 rounded-full border border-white/30 bg-white shadow-md transition-transform hover:scale-110 focus:outline-none" />
      </SliderPrimitive.Root>
    </div>
  )
}
