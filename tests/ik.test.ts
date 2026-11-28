import { describe, expect, it } from 'vitest';
import { solveTwoBoneIK } from '../src/engine/animation/JointConstraint';

describe('solveTwoBoneIK', () => {
  it('places the hand at the exact reachable target', () => {
    const shoulder = { x: -30, y: -20 };
    const target = { x: -56, y: -96 };
    const len1 = 44;
    const len2 = 44;

    const result = solveTwoBoneIK(shoulder, target, len1, len2, 1);

    expect(result.clamped).toBe(false);
    expect(result.hand.x).toBeCloseTo(target.x, 3);
    expect(result.hand.y).toBeCloseTo(target.y, 3);

    const upperLen = Math.hypot(result.elbow.x - shoulder.x, result.elbow.y - shoulder.y);
    const foreLen = Math.hypot(result.hand.x - result.elbow.x, result.hand.y - result.elbow.y);
    expect(upperLen).toBeCloseTo(len1, 3);
    expect(foreLen).toBeCloseTo(len2, 3);
  });

  it('clamps gracefully when target exceeds total limb reach', () => {
    const shoulder = { x: 0, y: 0 };
    const target = { x: 300, y: 0 };
    const result = solveTwoBoneIK(shoulder, target, 35, 35, 1);

    expect(result.clamped).toBe(true);
    expect(Math.hypot(result.hand.x, result.hand.y)).toBeLessThanOrEqual(70);
  });
});
