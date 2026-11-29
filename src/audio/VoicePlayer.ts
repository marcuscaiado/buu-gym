import { VOICE_CLIPS, VOICE_EVENTS, type VoiceEventKey } from '../data/voiceMap';
import type { SoundEngine } from './SoundEngine';
import { VoiceDirector } from './VoiceDirector';

const BASE = import.meta.env.BASE_URL;
// Voice volume (0–1). Was 0.8; cut 95% after testing because it was far too loud.
const VOICE_GAIN = 0.04;
const SFX_DUCK = 0.7;
const CUT_FADE = 0.08;
const MAX_LOAD_WAIT = 1.0;

/**
 * Plays Fat Buu voice clips on top of the synthesized SoundEngine sfx.
 * Shares SoundEngine's AudioContext and mute switch (muted by default).
 */
export class VoicePlayer {
  private readonly director = new VoiceDirector(VOICE_EVENTS, VOICE_CLIPS);
  private readonly buffers = new Map<number, AudioBuffer>();
  private readonly loading = new Map<number, Promise<void>>();
  private current: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  constructor(private readonly sound: SoundEngine) {
    // Lives as long as the SoundEngine (app lifetime), so the subscription is never removed.
    sound.onEnabledChange((enabled) => {
      if (enabled) this.preloadPending();
      else this.stop();
    });
  }

  private pendingPrefixes: string[] = [];

  /** Preload clips for events whose key starts with any prefix (e.g. 'boxing.', 'toy.'). */
  public preload(prefixes: string[]): void {
    this.pendingPrefixes = prefixes;
    this.preloadPending();
  }

  private preloadPending(): void {
    const ctx = this.sound.getContext();
    if (!ctx) return; // muted: decode later when sound is turned on
    for (const [key, cfg] of Object.entries(VOICE_EVENTS)) {
      if (!this.pendingPrefixes.some((p) => key.startsWith(p))) continue;
      cfg.clips.forEach((id) => void this.load(ctx, id));
    }
  }

  private load(ctx: AudioContext, id: number): Promise<void> {
    if (this.buffers.has(id)) return Promise.resolve();
    let p = this.loading.get(id);
    if (!p) {
      p = fetch(`${BASE}assets/voice/${VOICE_CLIPS[id].file}`)
        .then((r) => r.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buf) => {
          this.buffers.set(id, buf);
        })
        .catch(() => {
          // Missing clip: stay quiet rather than break the toy.
        })
        .finally(() => this.loading.delete(id));
      this.loading.set(id, p);
    }
    return p;
  }

  /** Fire a voice event. Picks a clip and plays it if the rules allow. */
  public say(event: VoiceEventKey): void {
    const ctx = this.sound.isEnabled ? this.sound.getContext() : null;
    if (!ctx) return;
    const decision = this.director.decide(event, ctx.currentTime);
    if (!decision) return;

    const buffer = this.buffers.get(decision.clip.id);
    if (buffer) {
      this.play(ctx, buffer, decision.delay, decision.interrupt);
      return;
    }
    // Still decoding (e.g. sound was just switched on): play it if it arrives quickly.
    const askedAt = ctx.currentTime;
    void this.load(ctx, decision.clip.id).then(() => {
      const buf = this.buffers.get(decision.clip.id);
      if (buf && this.sound.isEnabled && ctx.currentTime - askedAt < MAX_LOAD_WAIT) {
        const waited = ctx.currentTime - askedAt;
        this.play(ctx, buf, Math.max(0, decision.delay - waited), decision.interrupt);
      } else {
        this.director.clearPlaying();
      }
    });
  }

  private play(ctx: AudioContext, buffer: AudioBuffer, delay: number, interrupt: boolean): void {
    if (interrupt) this.fadeOutCurrent(ctx);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = VOICE_GAIN;
    source.connect(gain).connect(ctx.destination);
    const startAt = ctx.currentTime + delay;
    source.start(startAt);

    const entry = { source, gain };
    this.current = entry;
    this.sound.duckSfx(SFX_DUCK);
    source.onended = () => {
      if (this.current === entry) {
        this.current = null;
        this.sound.duckSfx(1, 0.15);
      }
    };
  }

  /** Is this event the line currently speaking? */
  public isSpeaking(event: VoiceEventKey): boolean {
    const ctx = this.sound.getContext();
    return !!ctx && this.director.currentEvent(ctx.currentTime) === event;
  }

  /** Stop the current line. If `event` is given, only stop it when that event is speaking. */
  public stop(event?: VoiceEventKey): void {
    if (event && !this.isSpeaking(event)) return;
    const ctx = this.sound.getContext();
    if (ctx) this.fadeOutCurrent(ctx);
    else if (this.current) {
      this.current.source.stop();
      this.current = null;
    }
    this.director.clearPlaying();
    this.sound.duckSfx(1, 0.15);
  }

  private fadeOutCurrent(ctx: AudioContext): void {
    const cur = this.current;
    if (!cur) return;
    this.current = null;
    const t = ctx.currentTime;
    cur.gain.gain.cancelScheduledValues(t);
    cur.gain.gain.setValueAtTime(cur.gain.gain.value, t);
    cur.gain.gain.linearRampToValueAtTime(0, t + CUT_FADE);
    try {
      cur.source.stop(t + CUT_FADE + 0.01);
    } catch {
      // already stopped
    }
  }

  /** A new toy opened: re-arm once-per-visit lines. */
  public resetVisit(): void {
    this.director.resetVisit();
  }

  /** Stop any line. Safe to call on React StrictMode's dev unmount: the player stays usable. */
  public destroy(): void {
    this.stop();
  }
}
