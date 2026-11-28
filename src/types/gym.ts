export type ToyId = 'pullup' | 'boxing' | 'bench' | 'cardio' | 'candy';
export type StationId = ToyId;

export type AnimationState =
  | 'idle'
  | 'anticipation'
  | 'action'
  | 'effort'
  | 'recovery'
  | 'celebration'
  | 'exhausted';

export type ExpressionId =
  | 'idle'
  | 'effort'
  | 'desperate'
  | 'shout'
  | 'celebrate'
  | 'exhausted';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ExperimentDebugSnapshot {
  toyId: ToyId;
  fps: number;
  state: AnimationState;
  expression: ExpressionId;
  reps: number;
  intensity: number;
  soundEnabled: boolean;
  texturesLoaded: number;
}
