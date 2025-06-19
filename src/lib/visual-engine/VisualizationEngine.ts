interface VisualizationOptions {
  barWidth?: number;
  barSpacing?: number;
  barColor?: string;
  backgroundColor?: string;
  smoothingTimeConstant?: number;
  minDecibels?: number;
  maxDecibels?: number;
}

export class VisualizationEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private options: Required<VisualizationOptions>;
  private animationFrameId: number | null = null;

  constructor(canvas: HTMLCanvasElement, options: VisualizationOptions = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;

    // Default options
    this.options = {
      barWidth: options.barWidth ?? 2,
      barSpacing: options.barSpacing ?? 1,
      barColor: options.barColor ?? '#ff00ff',
      backgroundColor: options.backgroundColor ?? '#000000',
      smoothingTimeConstant: options.smoothingTimeConstant ?? 0.8,
      minDecibels: options.minDecibels ?? -90,
      maxDecibels: options.maxDecibels ?? -10,
    };

    this.setupCanvas();
  }

  private setupCanvas() {
    // Make canvas full size
    const resize = () => {
      this.canvas.width = this.canvas.offsetWidth;
      this.canvas.height = this.canvas.offsetHeight;
    };

    resize();
    window.addEventListener('resize', resize);
  }

  draw(audioData: Uint8Array) {
    if (!this.ctx) return;

    // Clear the canvas
    this.ctx.fillStyle = this.options.backgroundColor;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    const barCount = audioData.length;
    const totalWidth = (this.options.barWidth + this.options.barSpacing) * barCount;
    const startX = (this.canvas.width - totalWidth) / 2;

    for (let i = 0; i < barCount; i++) {
      const x = startX + i * (this.options.barWidth + this.options.barSpacing);
      const barHeight = (audioData[i] / 255) * this.canvas.height;
      
      // Create gradient effect based on frequency
      const hue = (i / barCount) * 360;
      this.ctx.fillStyle = `hsl(${hue}, 100%, 50%)`;
      
      // Draw bar
      this.ctx.fillRect(
        x,
        this.canvas.height - barHeight,
        this.options.barWidth,
        barHeight
      );
    }
  }

  startAnimation(getAudioData: () => Uint8Array | null) {
    const animate = () => {
      const audioData = getAudioData();
      if (audioData) {
        this.draw(audioData);
      }
      this.animationFrameId = requestAnimationFrame(animate);
    };

    animate();
  }

  stopAnimation() {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  updateOptions(newOptions: Partial<VisualizationOptions>) {
    this.options = {
      ...this.options,
      ...newOptions,
    };
  }
} 