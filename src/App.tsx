import { useState, useCallback, useMemo } from 'react'
import { useAudioEngine }  from '@/hooks/useAudioEngine'
import { useAutoScene }    from '@/hooks/useAutoScene'
import { SceneRenderer }   from '@/scenes/SceneRenderer'
import { HUD }             from '@/components/hud/HUD'
import { getPaletteColors } from '@/lib/palettes'
import type { CompositionConfig } from '@/types/composition'

const DEFAULT_COMPOSITION: CompositionConfig = {
  back:              { scene: 'particle_universe', targetOpacity: 0.25, transitionMs: 1000 },
  mid:               { scene: 'wormhole',          targetOpacity: 0.18, transitionMs: 1000 },
  palette:           'midnight',
  backTransition:    'warp',
  transitionDuration: 1500,
}

export default function App() {
  const [composition, setComposition] = useState<CompositionConfig>(DEFAULT_COMPOSITION)

  const {
    bands, bpm, beatPhase, beatImpulse, energy, drop,
    narrative, isRunning, error, start, stop,
  } = useAudioEngine()

  const onCompositionChange = useCallback(setComposition, [])
  useAutoScene(narrative, onCompositionChange)

  const onMicStart   = useCallback(() => start('microphone'), [start])
  const onFileUpload = useCallback((file: File) => start('file', file), [start])

  const sceneProps = useMemo(() => ({
    bands,
    bpm,
    beatPhase,
    beatImpulse,
    energy,
    drop,
    intensity:          0.85,
    palette:            getPaletteColors(composition.palette),
    tension:            narrative.tension,
    release:            narrative.release,
    spectralBrightness: narrative.spectralBrightness,
    phase:              narrative.phase,
  }), [bands, bpm, beatPhase, beatImpulse, energy, drop, composition.palette,
       narrative.tension, narrative.release, narrative.spectralBrightness, narrative.phase])

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      <div className="absolute inset-0">
        <SceneRenderer
          sceneProps={sceneProps}
          composition={composition}
        />
      </div>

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
        isRunning={isRunning}
        bpm={bpm}
        phase={narrative.phase}
        activeScene={composition.back.scene}
        onMicStart={onMicStart}
        onFileUpload={onFileUpload}
        onStop={stop}
      />
    </div>
  )
}
