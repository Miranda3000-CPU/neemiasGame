class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playStart(): void {
    // Ancient shofar/lyre fifth interval
    this.playTone(293.66, 440, 0.22, 'triangle', 0.14, 0);
    this.playTone(440, 587.33, 0.34, 'triangle', 0.16, 0.11);
  }

  public playJump(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(190 * jitter, 420 * jitter, 0.16, 'sine', 0.12);
  }

  public playSlide(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(260 * jitter, 110 * jitter, 0.18, 'triangle', 0.11);
  }

  public playLaneSwitch(): void {
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone(210 * jitter, 270 * jitter, 0.07, 'sine', 0.06);
  }

  public playCollect(isScroll: boolean): void {
    if (isScroll) {
      this.playTone(587.33, 880, 0.16, 'triangle', 0.13, 0);
      this.playTone(880, 1174.66, 0.22, 'sine', 0.12, 0.07);
    } else {
      const jitter = 0.95 + Math.random() * 0.1;
      this.playTone(740 * jitter, 987 * jitter, 0.12, 'triangle', 0.09);
    }
  }

  public playHit(): void {
    this.playTone(150, 48, 0.26, 'sawtooth', 0.18, 0);
    this.playTone(95, 36, 0.3, 'triangle', 0.2, 0.02);
  }

  public playGameOver(): void {
    this.playTone(392, 349.23, 0.25, 'triangle', 0.14, 0);
    this.playTone(349.23, 293.66, 0.3, 'triangle', 0.14, 0.2);
    this.playTone(293.66, 196, 0.52, 'sawtooth', 0.11, 0.42);
  }
}

export const gameAudio = new ProceduralAudioEngine();
