/**
 * Pure Web Audio API cartoon sound synthesizer.
 * Muted by default; unlocked and played only after user enables audio.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private enabled = false;
  private readonly enabledListeners = new Set<(enabled: boolean) => void>();

  public get isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      this.ensureContext();
    }
    this.enabledListeners.forEach((fn) => fn(next));
  }

  /** Subscribe to mute/unmute. Returns an unsubscribe function. */
  public onEnabledChange(fn: (enabled: boolean) => void): () => void {
    this.enabledListeners.add(fn);
    return () => this.enabledListeners.delete(fn);
  }

  /** Shared AudioContext (null while muted), so voice lines use the same clock and output. */
  public getContext(): AudioContext | null {
    return this.ensureContext();
  }

  /** Lower synth sfx while a voice line plays (1 = normal). */
  public duckSfx(level: number, rampSeconds = 0.08): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    const g = this.sfxBus.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(level, ctx.currentTime + rampSeconds);
  }

  private sfxOut(ctx: AudioContext): AudioNode {
    if (!this.sfxBus) {
      this.sfxBus = ctx.createGain();
      this.sfxBus.connect(ctx.destination);
    }
    return this.sfxBus;
  }

  public toggle(): boolean {
    this.setEnabled(!this.enabled);
    if (this.enabled) {
      this.playCelebration();
    }
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public playPullup(effortLevel = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = 240 + effortLevel * 60;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.65, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playPunch(power = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Soft cartoon thump
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(175 + power * 45, now);
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.13);
    thumpGain.gain.setValueAtTime(0.16, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    thump.connect(thumpGain).connect(this.sfxOut(ctx));
    thump.start(now);
    thump.stop(now + 0.15);

    // Spring boing overtone
    const boing = ctx.createOscillator();
    const boingGain = ctx.createGain();
    boing.type = 'triangle';
    boing.frequency.setValueAtTime(320, now + 0.03);
    boing.frequency.exponentialRampToValueAtTime(560, now + 0.16);
    boing.frequency.exponentialRampToValueAtTime(290, now + 0.34);
    boingGain.gain.setValueAtTime(0.07, now + 0.03);
    boingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    boing.connect(boingGain).connect(this.sfxOut(ctx));
    boing.start(now + 0.03);
    boing.stop(now + 0.37);
  }

  public playBenchLift(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(280, now + 0.18);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playCardioStep(intensity = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130 + intensity * 90, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.05);
    gain.gain.setValueAtTime(0.035 + intensity * 0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playCelebration(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain).connect(this.sfxOut(ctx));
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playCandyMagic(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.26);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.29);
  }

  public destroy(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.sfxBus = null;
    }
  }
}
