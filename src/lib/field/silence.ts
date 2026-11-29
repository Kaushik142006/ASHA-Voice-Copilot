/** Small local end-of-turn detector. It never transcribes or classifies medical data. */
export class SilenceGate {
  private started: number;
  private lastVoice: number;
  private voiced = false;
  constructor(now: number) {
    this.started = now;
    this.lastVoice = now;
  }
  observe(rms: number, now: number): "speech-ended" | "no-speech" | null {
    if (rms >= 0.018) {
      this.voiced = true;
      this.lastVoice = now;
    }
    if (this.voiced && now - this.lastVoice >= 1800) return "speech-ended";
    if (!this.voiced && now - this.started >= 8000) return "no-speech";
    return null;
  }
}
