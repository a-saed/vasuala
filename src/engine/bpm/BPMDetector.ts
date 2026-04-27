const DEFAULT_BPM = 128
const MIN_BPM = 60
const MAX_BPM = 200
const MAX_PEAKS = 20

// Minimum interval between peaks in ms — guards against double-triggers
// Equivalent to MAX_BPM converted: 60000 / 200 = 300ms
const MIN_PEAK_INTERVAL_MS = 60000 / MAX_BPM

const PEAK_THRESHOLD_HIGH = 0.6 // bass must exceed this to register a peak
const PEAK_THRESHOLD_LOW = 0.3  // bass must drop below this before next peak is eligible

export class BPMDetector {
  private peakTimestamps: number[] = []
  private detectedBPM: number = DEFAULT_BPM
  private lastPeakTimestamp: number = 0
  private belowLow: boolean = true // tracks hysteresis state — starts eligible

  /**
   * Call every animation frame with the current bass band value (0.0–1.0)
   * and the current timestamp in milliseconds (e.g. performance.now()).
   */
  update(bass: number, timestamp: number): void {
    // Hysteresis-based peak detection:
    //   1. bass must have dropped below PEAK_THRESHOLD_LOW first (belowLow = true)
    //   2. then bass rises above PEAK_THRESHOLD_HIGH → register a peak
    //   3. reset belowLow flag until bass falls again

    if (bass < PEAK_THRESHOLD_LOW) {
      this.belowLow = true
    }

    if (this.belowLow && bass >= PEAK_THRESHOLD_HIGH) {
      this.belowLow = false

      const gap = timestamp - this.lastPeakTimestamp

      // Debounce: ignore peaks that arrive too fast (would exceed MAX_BPM)
      if (this.lastPeakTimestamp === 0 || gap >= MIN_PEAK_INTERVAL_MS) {
        this.lastPeakTimestamp = timestamp

        this.peakTimestamps.push(timestamp)

        // Keep only the most recent MAX_PEAKS timestamps
        if (this.peakTimestamps.length > MAX_PEAKS) {
          this.peakTimestamps.shift()
        }

        this._recalcBPM()
      }
    }
  }

  /**
   * Returns the currently detected BPM.
   * Falls back to DEFAULT_BPM when there is not enough data yet.
   */
  getBPM(): number {
    return this.detectedBPM
  }

  /**
   * Returns a value in 0.0–1.0 representing progress through the current beat.
   * 0.0 = exactly on a beat, 1.0 = just before the next beat.
   */
  getBeatPhase(): number {
    if (this.lastPeakTimestamp === 0) {
      return 0
    }

    const beatIntervalMs = 60000 / this.detectedBPM
    const now = performance.now()
    const elapsed = now - this.lastPeakTimestamp

    // Modulo gives position within the current beat interval
    const phase = (elapsed % beatIntervalMs) / beatIntervalMs

    // Clamp to [0, 1] for safety
    return Math.min(1, Math.max(0, phase))
  }

  // ─── Private ──────────────────────────────────────────────────────────────

  private _recalcBPM(): void {
    // Need at least 2 peaks to calculate an interval
    if (this.peakTimestamps.length < 2) {
      this.detectedBPM = DEFAULT_BPM
      return
    }

    // Calculate all consecutive inter-peak intervals
    const intervals: number[] = []
    for (let i = 1; i < this.peakTimestamps.length; i++) {
      intervals.push(this.peakTimestamps[i] - this.peakTimestamps[i - 1])
    }

    // Average interval in ms
    const avgIntervalMs = intervals.reduce((a, b) => a + b, 0) / intervals.length

    if (avgIntervalMs <= 0) {
      this.detectedBPM = DEFAULT_BPM
      return
    }

    const rawBPM = 60000 / avgIntervalMs

    // Clamp to musically sensible range
    this.detectedBPM = Math.min(MAX_BPM, Math.max(MIN_BPM, rawBPM))
  }
}
