import { describe, expect, it } from 'vitest';
import { VoiceDirector, type VoiceClip, type VoiceEventConfig } from '../src/audio/VoiceDirector';
import { VOICE_CLIPS, VOICE_EVENTS } from '../src/data/voiceMap';

const clip = (id: number, duration = 1): VoiceClip => ({ id, file: `${id}.mp3`, duration, line: `#${id}` });
const CLIPS: Record<number, VoiceClip> = { 1: clip(1), 2: clip(2), 3: clip(3), 9: clip(9, 0.5) };

const base = { chance: 1, minGap: 0 };
const EVENTS: Record<string, VoiceEventConfig> = {
  small: { ...base, clips: [1, 2, 3], priority: 1 },
  big: { ...base, clips: [9], priority: 3 },
  gapped: { ...base, clips: [1, 2], priority: 1, minGap: 5 },
  rare: { clips: [1], chance: 0.3, minGap: 0, priority: 1 },
  hello: { ...base, clips: [2], priority: 1, once: true },
  after: { ...base, clips: [3], priority: 1, queueIfBusy: true },
};

/** Deterministic random: cycles through the given values. */
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe('VoiceDirector', () => {
  it('never picks the same clip twice in a row for an event', () => {
    // random always 0 → would pick the first clip every time without the no-repeat rule
    const d = new VoiceDirector(EVENTS, CLIPS, () => 0);
    const picks: number[] = [];
    for (let i = 0; i < 6; i++) picks.push(d.decide('small', i * 10)!.clip.id);
    for (let i = 1; i < picks.length; i++) expect(picks[i]).not.toBe(picks[i - 1]);
  });

  it('lets a higher-priority line cut the current one, and skips equal/lower', () => {
    const d = new VoiceDirector(EVENTS, CLIPS, () => 0);
    expect(d.decide('small', 0)).toMatchObject({ interrupt: false });
    expect(d.decide('small', 0.2)).toBeNull(); // equal priority while busy → skip
    expect(d.decide('big', 0.4)).toMatchObject({ interrupt: true, clip: { id: 9 } });
    expect(d.decide('small', 0.5)).toBeNull(); // lower while big plays → skip
    expect(d.decide('small', 1.0)).not.toBeNull(); // big ended at 0.9
  });

  it('respects minGap and chance', () => {
    const d = new VoiceDirector(EVENTS, CLIPS, seq(0, 0.9, 0.1));
    expect(d.decide('gapped', 0)).not.toBeNull();
    expect(d.decide('gapped', 3)).toBeNull();
    expect(d.decide('gapped', 6)).not.toBeNull();

    const r = new VoiceDirector(EVENTS, CLIPS, seq(0.5, 0.1, 0));
    expect(r.decide('rare', 10)).toBeNull(); // 0.5 >= 0.3
    expect(r.decide('rare', 20)).not.toBeNull(); // 0.1 < 0.3
  });

  it('plays once-per-visit events once until resetVisit', () => {
    const d = new VoiceDirector(EVENTS, CLIPS, () => 0);
    expect(d.decide('hello', 0)).not.toBeNull();
    expect(d.decide('hello', 10)).toBeNull();
    d.resetVisit();
    expect(d.decide('hello', 20)).not.toBeNull();
  });

  it('queues a queueIfBusy line right after the current one', () => {
    const d = new VoiceDirector(EVENTS, CLIPS, () => 0);
    d.decide('big', 0); // ends at 0.5
    expect(d.decide('after', 0.1)).toMatchObject({ interrupt: false, delay: 0.4, clip: { id: 3 } });
  });

  it('frees the voice after clearPlaying', () => {
    const d = new VoiceDirector(EVENTS, CLIPS, () => 0);
    d.decide('small', 0);
    expect(d.currentEvent(0.1)).toBe('small');
    d.clearPlaying();
    expect(d.currentEvent(0.1)).toBeNull();
    expect(d.decide('small', 0.1)).not.toBeNull();
  });
});

describe('voiceMap', () => {
  it('only references clips that exist', () => {
    for (const [key, ev] of Object.entries(VOICE_EVENTS)) {
      expect(ev.clips.length, key).toBeGreaterThan(0);
      for (const id of ev.clips) expect(VOICE_CLIPS[id], `${key} → ${id}`).toBeDefined();
    }
  });
});
