export type StationId = 'pullup' | 'cardio' | 'bench' | 'boxing';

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

export interface StationStatusSnapshot {
  id: StationId;
  state: AnimationState;
  expression: ExpressionId;
  reps: number;
  intensity: number;
  exhaustion: number;
  bounds: { x: number; y: number; width: number; height: number };
}

export interface GymDebugSnapshot {
  fps: number;
  totalReps: number;
  soundEnabled: boolean;
  reducedMotion: boolean;
  texturesLoaded: number;
  stations: Record<StationId, StationStatusSnapshot>;
  errors: string[];
}
