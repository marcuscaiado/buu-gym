import type { Vec2 } from '../../types/gym';

export interface TwoBoneIKResult {
  elbow: Vec2;
  hand: Vec2;
  upperAngle: number;
  forearmAngle: number;
  clamped: boolean;
}

/**
 * Analytical 2D two-bone inverse kinematics solver.
 * Angles are in radians relative to +X axis (PixiJS rotation convention).
 */
export function solveTwoBoneIK(
  shoulder: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendDirection: 1 | -1 = 1,
): TwoBoneIKResult {
  const dx = target.x - shoulder.x;
  const dy = target.y - shoulder.y;
  const rawDist = Math.hypot(dx, dy);

  const minReach = Math.max(2, Math.abs(len1 - len2) + 0.5);
  const maxReach = Math.max(minReach + 1, len1 + len2 - 0.5);

  let clamped = false;
  let dist = rawDist;
  if (dist < minReach) {
    dist = minReach;
    clamped = true;
  } else if (dist > maxReach) {
    dist = maxReach;
    clamped = true;
  }

  const baseAngle = rawDist > 1e-4 ? Math.atan2(dy, dx) : Math.PI * 0.5;
  const clampedHand: Vec2 = clamped
    ? {
        x: shoulder.x + Math.cos(baseAngle) * dist,
        y: shoulder.y + Math.sin(baseAngle) * dist,
      }
    : { x: target.x, y: target.y };

  const cosShoulderOffset = Math.max(
    -1,
    Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist)),
  );
  const shoulderOffset = Math.acos(cosShoulderOffset);
  const upperAngle = baseAngle + bendDirection * shoulderOffset;

  const elbow: Vec2 = {
    x: shoulder.x + Math.cos(upperAngle) * len1,
    y: shoulder.y + Math.sin(upperAngle) * len1,
  };

  const forearmAngle = Math.atan2(clampedHand.y - elbow.y, clampedHand.x - elbow.x);

  return {
    elbow,
    hand: clampedHand,
    upperAngle,
    forearmAngle,
    clamped,
  };
}
