/**
 * Pure decision logic for Buu's voice lines: which clip to play for an event,
 * and whether it may play right now. No Web Audio here, so it is unit-testable.
 *
 * Rules (see VOICE_DIRECTIONS.md):
 * - Pick a random clip from the event's pool, never the same one twice in a row.
 * - `chance` / `minGap` keep Buu from talking on every tap.
 * - One voice at a time: a higher-priority line cuts the current one; equal or
 *   lower is skipped, unless `queueIfBusy` (then it plays right after).
 * - `once` events play only once per toy visit.
 */

export interface VoiceClip {
  id: number;
  file: string;
  duration: number;
  line: string;
}

export interface VoiceEventConfig {
  clips: readonly number[];
  chance: number;
  minGap: number;
  priority: number;
  once?: boolean;
  queueIfBusy?: boolean;
}

export interface VoiceDecision {
  clip: VoiceClip;
  /** Seconds to wait before starting (non-zero only for queued lines). */
  delay: number;
  /** True when the currently playing line must be cut first. */
  interrupt: boolean;
}

interface Playing {
  event: string;
  priority: number;
  endsAt: number;
}

const MAX_QUEUE_WAIT = 2;

export class VoiceDirector {
  private readonly lastClip = new Map<string, number>();
  private readonly lastPlayed = new Map<string, number>();
  private readonly onceDone = new Set<string>();
  private playing: Playing | null = null;

  constructor(
    private readonly events: Record<string, VoiceEventConfig>,
    private readonly clips: Record<number, VoiceClip>,
    private readonly random: () => number = Math.random,
  ) {}

  /** Decide what to play for `event` at time `now` (seconds). Returns null to stay quiet. */
  public decide(event: string, now: number): VoiceDecision | null {
    const cfg = this.events[event];
    if (!cfg || cfg.clips.length === 0) return null;
    if (cfg.once && this.onceDone.has(event)) return null;

    const last = this.lastPlayed.get(event);
    if (last !== undefined && now - last < cfg.minGap) return null;
    if (cfg.chance < 1 && this.random() >= cfg.chance) return null;

    let delay = 0;
    let interrupt = false;
    const busy = this.playing && this.playing.endsAt > now ? this.playing : null;
    if (busy) {
      if (cfg.priority > busy.priority) {
        interrupt = true;
      } else if (cfg.queueIfBusy && busy.endsAt - now <= MAX_QUEUE_WAIT) {
        delay = busy.endsAt - now;
      } else {
        return null;
      }
    }

    const clip = this.clips[this.pickClipId(event, cfg)];
    if (!clip) return null;

    this.lastClip.set(event, clip.id);
    this.lastPlayed.set(event, now);
    if (cfg.once) this.onceDone.add(event);
    this.playing = { event, priority: cfg.priority, endsAt: now + delay + clip.duration };
    return { clip, delay, interrupt };
  }

  private pickClipId(event: string, cfg: VoiceEventConfig): number {
    const prev = this.lastClip.get(event);
    const pool = cfg.clips.length > 1 ? cfg.clips.filter((id) => id !== prev) : cfg.clips;
    return pool[Math.min(pool.length - 1, Math.floor(this.random() * pool.length))];
  }

  /** The event currently speaking at `now`, if any. */
  public currentEvent(now: number): string | null {
    return this.playing && this.playing.endsAt > now ? this.playing.event : null;
  }

  /** Mark the current line as stopped early. */
  public clearPlaying(): void {
    this.playing = null;
  }

  /** Called when a new toy opens: re-arms `once` events and forgets the current line. */
  public resetVisit(): void {
    this.onceDone.clear();
    this.playing = null;
  }
}
