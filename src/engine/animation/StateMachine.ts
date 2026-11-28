import type { AnimationState } from '../../types/gym';

const DEFAULT_TRANSITIONS: Record<AnimationState, AnimationState[]> = {
  idle: ['idle', 'anticipation', 'action', 'effort', 'celebration', 'exhausted'],
  anticipation: ['action', 'effort', 'recovery', 'idle', 'exhausted'],
  action: ['action', 'effort', 'recovery', 'celebration', 'exhausted', 'idle'],
  effort: ['action', 'effort', 'recovery', 'celebration', 'exhausted', 'idle'],
  recovery: ['idle', 'anticipation', 'action', 'celebration', 'exhausted'],
  celebration: ['idle', 'anticipation', 'action'],
  exhausted: ['recovery', 'idle', 'celebration'],
};

export type StateChangeListener = (next: AnimationState, prev: AnimationState) => void;

export class AnimationStateMachine {
  private current: AnimationState = 'idle';
  private timeInState = 0;
  private readonly transitions: Record<AnimationState, AnimationState[]>;
  private readonly listeners = new Set<StateChangeListener>();

  constructor(
    initial: AnimationState = 'idle',
    transitions: Record<AnimationState, AnimationState[]> = DEFAULT_TRANSITIONS,
  ) {
    this.current = initial;
    this.transitions = transitions;
  }

  public get state(): AnimationState {
    return this.current;
  }

  public get elapsed(): number {
    return this.timeInState;
  }

  public canTransition(next: AnimationState): boolean {
    return this.transitions[this.current]?.includes(next) ?? false;
  }

  public setState(next: AnimationState, force = false): boolean {
    if (!force && !this.canTransition(next)) {
      return false;
    }
    const prev = this.current;
    this.current = next;
    this.timeInState = 0;
    if (prev !== next) {
      for (const listener of this.listeners) {
        listener(next, prev);
      }
    }
    return true;
  }

  public update(dt: number): void {
    this.timeInState += Math.max(0, dt);
  }

  public onChange(listener: StateChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
