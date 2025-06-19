import React, { useEffect, useRef, useState } from 'react';
import { AudioEngine } from '@/lib/audio-engine/AudioEngine';
import { VisualizationEngine } from '@/lib/visual-engine/VisualizationEngine';
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { 
  BarChart3, 
  Circle, 
  Waves, 
  Sparkles,
  Volume2
} from 'lucide-react';

interface VisualizerProps {
  inputSource: 'microphone' | 'file';
  audioFile?: File;
  className?: string;
}

type VisualizationMode = 'bars' | 'circular' | 'wave' | 'particles';

const visualizationModes = [
  { id: 'bars' as const, icon: BarChart3, label: 'Bars' },
  { id: 'circular' as const, icon: Circle, label: 'Circular' },
  { id: 'wave' as const, icon: Waves, label: 'Wave' },
  { id: 'particles' as const, icon: Sparkles, label: 'Particles' }
];

export function Visualizer({ inputSource, audioFile, className }: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const visualEngineRef = useRef<VisualizationEngine | null>(null);
  const [currentMode, setCurrentMode] = useState<VisualizationMode>('bars');
  const [sensitivity, setSensitivity] = useState(1);
  const [reactivity, setReactivity] = useState(1);

  useEffect(() => {
    if (!canvasRef.current) return;

    audioEngineRef.current = new AudioEngine();
    visualEngineRef.current = new VisualizationEngine(canvasRef.current, {
      mode: currentMode,
      barWidth: 4,
      barSpacing: 2,
      backgroundColor: '#000000',
      sensitivity,
      reactivity,
      colorPalette: [
        '#ff0099',
        '#00ff00',
        '#0099ff',
        '#ff9900',
        '#9900ff'
      ]
    });

    return () => {
      visualEngineRef.current?.stopAnimation();
      audioEngineRef.current?.cleanup();
    };
  }, [currentMode, sensitivity, reactivity]);

  useEffect(() => {
    const audioEngine = audioEngineRef.current;
    const visualEngine = visualEngineRef.current;

    if (!audioEngine || !visualEngine) return;

    const startVisualization = async () => {
      let success = false;

      if (inputSource === 'microphone') {
        success = await audioEngine.startMicrophone();
      } else if (inputSource === 'file' && audioFile && audioRef.current) {
        const url = URL.createObjectURL(audioFile);
        audioRef.current.src = url;
        success = audioEngine.setupAudioFile(audioRef.current);
      }

      if (success) {
        visualEngine.startAnimation(() => audioEngine.getAudioData() ?? null);
      }
    };

    startVisualization();

    return () => {
      visualEngine.stopAnimation();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
    };
  }, [inputSource, audioFile]);

  const handleSliderChange = (type: 'sensitivity' | 'reactivity') => (value: number[]) => {
    if (type === 'sensitivity') {
      setSensitivity(value[0]);
    } else {
      setReactivity(value[0]);
    }
  };

  return (
    <div className={className}>
      <div className="relative w-full h-full">
        <canvas
          ref={canvasRef}
          className="w-full h-full rounded-lg bg-black"
        />
        
        {/* Visualization Controls Overlay */}
        <div className="absolute bottom-4 left-4 right-4 bg-background/80 backdrop-blur-sm rounded-lg p-4 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            {visualizationModes.map(({ id, icon: Icon, label }) => (
              <Button
                key={id}
                variant={currentMode === id ? "default" : "outline"}
                size="icon"
                className="h-8 w-8"
                onClick={() => setCurrentMode(id)}
                title={label}
              >
                <Icon className="h-4 w-4" />
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4" />
                <span className="text-sm">Sensitivity</span>
              </div>
              <Slider
                value={[sensitivity]}
                min={0.1}
                max={2}
                step={0.1}
                onValueChange={handleSliderChange('sensitivity')}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                <span className="text-sm">Reactivity</span>
              </div>
              <Slider
                value={[reactivity]}
                min={0.1}
                max={2}
                step={0.1}
                onValueChange={handleSliderChange('reactivity')}
              />
            </div>
          </div>
        </div>
      </div>

      {inputSource === 'file' && (
        <audio
          ref={audioRef}
          controls
          className="hidden"
          onPlay={() => audioRef.current?.play()}
          onPause={() => audioRef.current?.pause()}
        />
      )}
    </div>
  );
} 