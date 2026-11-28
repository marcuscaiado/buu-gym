import { describe, expect, it } from 'vitest';
import { Spring1D, Spring2D } from '../src/engine/physics/Spring';

describe('Spring1D & Spring2D', () => {
  it('oscillates and settles toward target after an impulse', () => {
    const spring = new Spring1D(0, { stiffness: 220, damping: 8 });
    spring.impulse(-600);

    let peakDisplacement = 0;
    for (let i = 0; i < 180; i++) {
      const val = spring.update(1 / 60);
      peakDisplacement = Math.max(peakDisplacement, Math.abs(val));
    }

    expect(peakDisplacement).toBeGreaterThan(20);
    expect(Math.abs(spring.value)).toBeLessThan(0.5);
    expect(Math.abs(spring.velocity)).toBeLessThan(2);
  });

  it('clamps large dt steps safely without diverging', () => {
    const spring = new Spring1D(0, { stiffness: 260, damping: 6, min: -100, max: 100 });
    spring.impulse(-500);
    for (let i = 0; i < 20; i++) {
      const val = spring.update(0.5);
      expect(Number.isFinite(val)).toBe(true);
      expect(val).toBeGreaterThanOrEqual(-100);
      expect(val).toBeLessThanOrEqual(100);
    }
  });

  it('tracks 2D spring targets', () => {
    const s2 = new Spring2D(0, 0, { stiffness: 180, damping: 16 });
    s2.setTarget(40, -25);
    for (let i = 0; i < 120; i++) {
      s2.update(1 / 60);
    }
    expect(Math.abs(s2.x.value - 40)).toBeLessThan(0.5);
    expect(Math.abs(s2.y.value + 25)).toBeLessThan(0.5);
  });
});
