import { describe, expect, it, vi } from 'vitest';
import { AnimationStateMachine } from '../src/engine/animation/StateMachine';

describe('AnimationStateMachine', () => {
  it('enforces valid transitions and notifies listeners', () => {
    const fsm = new AnimationStateMachine('idle');
    const listener = vi.fn();
    fsm.onChange(listener);

    expect(fsm.setState('anticipation')).toBe(true);
    expect(fsm.state).toBe('anticipation');
    expect(listener).toHaveBeenCalledWith('anticipation', 'idle');

    // Direct transition from exhausted -> action is disallowed without recovery/idle
    expect(fsm.setState('exhausted', true)).toBe(true);
    expect(fsm.setState('action')).toBe(false);
    expect(fsm.setState('idle')).toBe(true);
  });
});
