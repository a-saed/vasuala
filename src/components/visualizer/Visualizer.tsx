import React, { useEffect, useRef, useState } from 'react';
import { AudioEngine } from '@/lib/audio-engine/AudioEngine';
import { VisualizationEngine } from '@/lib/visual-engine/VisualizationEngine';

interface VisualizerProps {
  inputSource: 'microphone' | 'file';
  audioFile?: File;
  className?: string;
}

export function Visualizer({ inputSource, audioFile, className }: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const visualEngineRef = useRef<VisualizationEngine | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!canvasRef.current) return;

    // Initialize engines
    audioEngineRef.current = new AudioEngine();
    visualEngineRef.current = new VisualizationEngine(canvasRef.current, {
      barWidth: 4,
      barSpacing: 2,
      backgroundColor: '#000000',
    });

    return () => {
      visualEngineRef.current?.stopAnimation();
      audioEngineRef.current?.cleanup();
    };
  }, []);

  useEffect(() => {
    if (!audioEngineRef.current || !visualEngineRef.current) return;

    const startVisualization = async () => {
      let success = false;

      if (inputSource === 'microphone') {
        success = await audioEngineRef.current!.startMicrophone();
      } else if (inputSource === 'file' && audioFile && audioRef.current) {
        const url = URL.createObjectURL(audioFile);
        audioRef.current.src = url;
        success = audioEngineRef.current!.setupAudioFile(audioRef.current);
      }

      if (success) {
        visualEngineRef.current!.startAnimation(() => audioEngineRef.current?.getAudioData() ?? null);
        setIsPlaying(true);
      }
    };

    startVisualization();

    return () => {
      visualEngineRef.current?.stopAnimation();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      setIsPlaying(false);
    };
  }, [inputSource, audioFile]);

  return (
    <div className={className}>
      <canvas
        ref={canvasRef}
        className="w-full h-full rounded-lg bg-black"
      />
      {inputSource === 'file' && (
        <audio
          ref={audioRef}
          controls
          className="hidden"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />
      )}
    </div>
  );
} 