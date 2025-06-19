interface VisualizationOptions {
  mode: 'bars' | 'circular' | 'wave' | 'particles';
  barWidth?: number;
  barSpacing?: number;
  backgroundColor?: string;
  smoothingTimeConstant?: number;
  minDecibels?: number;
  maxDecibels?: number;
  sensitivity?: number;
  colorPalette?: string[];
  rotationSpeed?: number;
  particleCount?: number;
  reactivity?: number;
}

export class VisualizationEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private options: Required<VisualizationOptions>;
  private animationFrameId: number | null = null;
  private particles: Particle[] = [];
  private angle = 0;
  private lastAudioData: Uint8Array | null = null;
  private time = 0;

  constructor(canvas: HTMLCanvasElement, options: Partial<VisualizationOptions> & Pick<VisualizationOptions, 'mode'>) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;

    // Default options
    this.options = {
      mode: options.mode,
      barWidth: options.barWidth ?? 2,
      barSpacing: options.barSpacing ?? 1,
      backgroundColor: options.backgroundColor ?? '#000000',
      smoothingTimeConstant: options.smoothingTimeConstant ?? 0.8,
      minDecibels: options.minDecibels ?? -90,
      maxDecibels: options.maxDecibels ?? -10,
      sensitivity: options.sensitivity ?? 1,
      colorPalette: options.colorPalette ?? [
        '#ff0099',
        '#00ff00',
        '#0099ff',
        '#ff9900',
        '#9900ff'
      ],
      rotationSpeed: options.rotationSpeed ?? 0.02,
      particleCount: options.particleCount ?? 100,
      reactivity: options.reactivity ?? 1
    };

    this.setupCanvas();
    if (this.options.mode === 'particles') {
      this.initializeParticles();
    }
  }

  private setupCanvas() {
    const resize = () => {
      this.canvas.width = this.canvas.offsetWidth;
      this.canvas.height = this.canvas.offsetHeight;
      if (this.options.mode === 'particles') {
        this.initializeParticles();
      }
    };

    resize();
    window.addEventListener('resize', resize);
  }

  private initializeParticles() {
    this.particles = [];
    for (let i = 0; i < this.options.particleCount; i++) {
      this.particles.push(new Particle(
        Math.random() * this.canvas.width,
        Math.random() * this.canvas.height,
        Math.random() * 2 + 1,
        this.options.colorPalette[Math.floor(Math.random() * this.options.colorPalette.length)]
      ));
    }
  }

  private drawBars(audioData: Uint8Array) {
    const barCount = audioData.length;
    const totalWidth = (this.options.barWidth + this.options.barSpacing) * barCount;
    const startX = (this.canvas.width - totalWidth) / 2;

    for (let i = 0; i < barCount; i++) {
      const x = startX + i * (this.options.barWidth + this.options.barSpacing);
      const barHeight = (audioData[i] / 255) * this.canvas.height * this.options.sensitivity;

      // Create gradient effect based on frequency
      const hue = (i / barCount) * 360;
      this.ctx.fillStyle = `hsl(${hue}, 100%, 50%)`;

      this.ctx.fillRect(
        x,
        this.canvas.height - barHeight,
        this.options.barWidth,
        barHeight
      );
    }
  }

  private drawCircular(audioData: Uint8Array) {
    const centerX = this.canvas.width / 2;
    const centerY = this.canvas.height / 2;
    const radius = Math.min(centerX, centerY) * 0.8;
    const segments = audioData.length;

    this.angle += this.options.rotationSpeed;

    this.ctx.save();
    this.ctx.translate(centerX, centerY);
    this.ctx.rotate(this.angle);

    for (let i = 0; i < segments; i++) {
      const amplitude = (audioData[i] / 255) * radius * 0.5 * this.options.sensitivity;
      const angle = (i / segments) * Math.PI * 2;

      // Create spiral effect
      const x1 = Math.cos(angle) * (radius - amplitude);
      const y1 = Math.sin(angle) * (radius - amplitude);
      const x2 = Math.cos(angle) * (radius + amplitude);
      const y2 = Math.sin(angle) * (radius + amplitude);

      const hue = (i / segments) * 360;
      this.ctx.strokeStyle = `hsl(${hue}, 100%, 50%)`;
      this.ctx.lineWidth = 2;

      this.ctx.beginPath();
      this.ctx.moveTo(x1, y1);
      this.ctx.lineTo(x2, y2);
      this.ctx.stroke();
    }

    this.ctx.restore();
  }

  private drawWave(audioData: Uint8Array) {
    const points: [number, number][] = [];
    const segments = audioData.length;

    // Create wave points
    for (let i = 0; i < segments; i++) {
      const x = (i / segments) * this.canvas.width;
      const amplitude = (audioData[i] / 255) * (this.canvas.height * 0.5) * this.options.sensitivity;
      const y = (this.canvas.height / 2) + Math.sin(i * 0.1 + this.time) * amplitude;
      points.push([x, y]);
    }

    // Draw the wave
    this.ctx.beginPath();
    this.ctx.moveTo(points[0][0], points[0][1]);

    // Create smooth curve through points
    for (let i = 1; i < points.length - 2; i++) {
      const xc = (points[i][0] + points[i + 1][0]) / 2;
      const yc = (points[i][1] + points[i + 1][1]) / 2;
      this.ctx.quadraticCurveTo(points[i][0], points[i][1], xc, yc);
    }

    // Create gradient
    const gradient = this.ctx.createLinearGradient(0, 0, this.canvas.width, 0);
    this.options.colorPalette.forEach((color, i) => {
      gradient.addColorStop(i / (this.options.colorPalette.length - 1), color);
    });

    this.ctx.strokeStyle = gradient;
    this.ctx.lineWidth = 3;
    this.ctx.stroke();

    this.time += 0.05;
  }

  private drawParticles(audioData: Uint8Array) {
    const averageAmplitude = audioData.reduce((acc, val) => acc + val, 0) / audioData.length;
    const normalizedAmplitude = (averageAmplitude / 255) * this.options.reactivity;

    this.particles.forEach((particle, i) => {
      const frequencyBand = Math.floor((i / this.particles.length) * audioData.length);
      // Use the frequency data to modulate particle properties
      const frequencyAmplitude = (audioData[frequencyBand] / 255) * this.options.reactivity;
      particle.update(
        normalizedAmplitude + frequencyAmplitude * 0.5,
        this.canvas.width,
        this.canvas.height
      );
      particle.draw(this.ctx);
    });
  }

  draw(audioData: Uint8Array) {
    if (!this.ctx) return;

    // Clear the canvas
    this.ctx.fillStyle = this.options.backgroundColor;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Add motion blur effect
    this.ctx.fillStyle = `rgba(0, 0, 0, 0.1)`;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    this.lastAudioData = audioData;

    switch (this.options.mode) {
      case 'bars':
        this.drawBars(audioData);
        break;
      case 'circular':
        this.drawCircular(audioData);
        break;
      case 'wave':
        this.drawWave(audioData);
        break;
      case 'particles':
        this.drawParticles(audioData);
        break;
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

    if (newOptions.mode === 'particles') {
      this.initializeParticles();
    }
  }
}

class Particle {
  private x: number;
  private y: number;
  private size: number;
  private color: string;
  private speedX: number = (Math.random() - 0.5) * 2;
  private speedY: number = (Math.random() - 0.5) * 2;
  private initialSize: number;

  constructor(x: number, y: number, size: number, color: string) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.initialSize = size;
    this.color = color;
  }

  update(amplitude: number, width: number, height: number) {
    // Update position
    this.x += this.speedX * (1 + amplitude * 2);
    this.y += this.speedY * (1 + amplitude * 2);

    // Bounce off edges
    if (this.x < 0 || this.x > width) this.speedX *= -1;
    if (this.y < 0 || this.y > height) this.speedY *= -1;

    // Keep particles within bounds
    this.x = Math.max(0, Math.min(this.x, width));
    this.y = Math.max(0, Math.min(this.y, height));

    // Pulse size with audio
    this.size = this.initialSize * (1 + amplitude * 2);
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
  }
} 