import { useRef, useState, useEffect, useCallback } from 'react'
import { Mic, Upload, Square } from 'lucide-react'
import type { AudioPhase } from '@/types/narrative'

interface HUDProps {
  isRunning: boolean
  bpm: number
  phase: AudioPhase
  activeScene: string
  onMicStart: () => void
  onFileUpload: (file: File) => void
  onStop: () => void
}

export function HUD({ isRunning, bpm, phase, activeScene, onMicStart, onFileUpload, onStop }: HUDProps) {
  const fileInputRef  = useRef<HTMLInputElement>(null)
  const [hovering, setHovering]   = useState(false)
  const [debug, setDebug]         = useState(false)
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // D key toggles debug overlay; Escape stops
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (e.key === 'd' || e.key === 'D') setDebug(v => !v)
      if (e.key === 'Escape' && isRunning) onStop()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isRunning, onStop])

  const handleMouseEnter = useCallback(() => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
    setHovering(true)
  }, [])

  const handleMouseLeave = useCallback(() => {
    hoverTimerRef.current = setTimeout(() => setHovering(false), 1200)
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) { onFileUpload(file); e.target.value = '' }
  }

  // ── Start screen ──────────────────────────────────────────────────────────
  if (!isRunning) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 pointer-events-none">
        <div className="pointer-events-auto flex flex-col items-center gap-6">
          <span
            className="font-mono text-sm font-semibold tracking-[0.35em] uppercase select-none"
            style={{ color: 'rgba(255,255,255,0.18)' }}
          >
            VASUALA
          </span>

          <div className="flex items-center gap-5">
            <button
              onClick={onMicStart}
              className="group flex flex-col items-center gap-2.5 focus:outline-none"
            >
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 group-hover:scale-110"
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                }}
              >
                <Mic className="w-6 h-6 text-white/60 group-hover:text-white/90 transition-colors" />
              </div>
              <span className="text-[10px] font-mono tracking-widest text-white/25 uppercase group-hover:text-white/50 transition-colors">
                Microphone
              </span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="group flex flex-col items-center gap-2.5 focus:outline-none"
            >
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 group-hover:scale-110"
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                }}
              >
                <Upload className="w-6 h-6 text-white/60 group-hover:text-white/90 transition-colors" />
              </div>
              <span className="text-[10px] font-mono tracking-widest text-white/25 uppercase group-hover:text-white/50 transition-colors">
                Audio File
              </span>
            </button>
          </div>
        </div>
        <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleFileChange} />
      </div>
    )
  }

  // ── Running state ─────────────────────────────────────────────────────────
  const pulseDuration = `${Math.round(60000 / Math.max(bpm, 60))}ms`

  return (
    <>
      {/* Pulsing live dot — bottom left */}
      <div
        className="fixed bottom-5 left-5 z-50"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div className="relative flex items-center justify-center">
          {/* Outer ping ring */}
          <div
            className="absolute w-5 h-5 rounded-full opacity-30 animate-ping"
            style={{
              background: 'rgba(255,255,255,0.4)',
              animationDuration: pulseDuration,
            }}
          />
          {/* Core dot */}
          <div
            className="w-2 h-2 rounded-full"
            style={{
              background: 'rgba(255,255,255,0.7)',
              boxShadow: '0 0 6px 2px rgba(255,255,255,0.3)',
            }}
          />
        </div>

        {/* Stop button — fades in on hover */}
        <button
          onClick={onStop}
          className="absolute -top-10 left-1/2 focus:outline-none transition-all duration-500"
          style={{
            opacity: hovering ? 1 : 0,
            pointerEvents: hovering ? 'auto' : 'none',
            transform: `translateX(-50%) translateY(${hovering ? 0 : 4}px)`,
          }}
          title="Stop (Escape)"
        >
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center"
            style={{
              background: 'rgba(0,0,0,0.7)',
              border: '1px solid rgba(255,255,255,0.12)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <Square className="w-3 h-3 text-white/60 fill-white/60" />
          </div>
        </button>
      </div>

      {/* Debug overlay — D key */}
      {debug && (
        <div
          className="fixed top-4 left-4 z-50 pointer-events-none font-mono text-[10px] tracking-wider"
          style={{ color: 'rgba(255,255,255,0.35)' }}
        >
          <div>{activeScene.toUpperCase()}</div>
          <div>{phase.toUpperCase()}</div>
          <div>{bpm} BPM</div>
        </div>
      )}

      <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleFileChange} />
    </>
  )
}
