import { useState, useCallback } from 'react'
import { useAudioEngine } from '@/hooks/useAudioEngine'
import { useAutoScene }   from '@/hooks/useAutoScene'
import { SceneRenderer }  from '@/scenes/SceneRenderer'
import { HUD }            from '@/components/hud/HUD'
import { getPaletteColors } from '@/lib/palettes'
import type { VisualConfig } from '@/types/audio'

const DEFAULT_CONFIG: VisualConfig = {
  scene:     'plasma',
  palette:   'void',
  intensity: 0.85,
  bloom:     0.65,
  autopilot: true,
}

export default function App() {
  const [config, setConfig] = useState<VisualConfig>(DEFAULT_CONFIG)

  const {
    bands, bpm, beatPhase, beatImpulse, energy, drop,
    narrative, isRunning, error, start, stop,
  } = useAudioEngine()

  useAutoScene(drop, energy, narrative, config, setConfig)

  const onMicStart = useCallback(() => {
    setConfig(c => ({ ...c, autopilot: true }))
    start('microphone')
  }, [start])

  const onFileUpload = useCallback((file: File) => {
    setConfig(c => ({ ...c, autopilot: true }))
    start('file', file)
  }, [start])

  const sceneProps = {
    bands,
    bpm,
    beatPhase,
    beatImpulse,
    energy,
    drop,
    intensity: config.intensity,
    palette:   getPaletteColors(config.palette),
    tension:   narrative.tension,
    release:   narrative.release,
    spectralBrightness: narrative.spectralBrightness,
    phase:     narrative.phase,
  }

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      <div className="absolute inset-0">
        <SceneRenderer sceneProps={sceneProps} config={config} />
      </div>

      {/* Wordmark */}
      <div className="absolute top-4 left-4 z-40 pointer-events-none select-none">
        <span
          className="font-mono text-xs font-semibold tracking-[0.3em] uppercase"
          style={{ color: 'rgba(255,255,255,0.2)' }}
        >
          VASUALA
        </span>
      </div>

      {/* Error */}
      {error && (
        <div className="absolute top-4 right-4 z-40 pointer-events-none">
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono"
            style={{
              background: 'rgba(220,38,38,0.18)',
              border: '1px solid rgba(220,38,38,0.4)',
              color: '#fca5a5',
              backdropFilter: 'blur(8px)',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
            {error}
          </div>
        </div>
      )}

      <HUD
        config={config}
        onConfigChange={setConfig}
        isRunning={isRunning}
        bpm={bpm}
        beatPhase={beatPhase}
        onMicStart={onMicStart}
        onFileUpload={onFileUpload}
        onStop={stop}
      />
    </div>
  )
}
