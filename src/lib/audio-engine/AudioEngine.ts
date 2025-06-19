export class AudioEngine {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | MediaElementAudioSourceNode | null = null;
  private dataArray: Uint8Array | null = null;
  private isInitialized = false;

  constructor() {
    this.initializeAudioContext();
  }

  private initializeAudioContext() {
    try {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 2048;
      const bufferLength = this.analyser.frequencyBinCount;
      this.dataArray = new Uint8Array(bufferLength);
      this.isInitialized = true;
    } catch (error) {
      console.error('Failed to initialize AudioContext:', error);
    }
  }

  async startMicrophone(): Promise<boolean> {
    if (!this.isInitialized) return false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.source = this.audioContext!.createMediaStreamSource(stream);
      this.source.connect(this.analyser!);
      return true;
    } catch (error) {
      console.error('Error accessing microphone:', error);
      return false;
    }
  }

  setupAudioFile(audioElement: HTMLAudioElement): boolean {
    if (!this.isInitialized) return false;

    try {
      this.source = this.audioContext!.createMediaElementSource(audioElement);
      this.source.connect(this.analyser!);
      this.analyser!.connect(this.audioContext!.destination);
      return true;
    } catch (error) {
      console.error('Error setting up audio file:', error);
      return false;
    }
  }

  getAudioData(): Uint8Array | null {
    if (!this.isInitialized || !this.analyser || !this.dataArray) return null;

    this.analyser.getByteFrequencyData(this.dataArray);
    return this.dataArray;
  }

  cleanup() {
    if (this.source) {
      this.source.disconnect();
    }
    if (this.analyser) {
      this.analyser.disconnect();
    }
    if (this.audioContext) {
      this.audioContext.close();
    }
  }
} 