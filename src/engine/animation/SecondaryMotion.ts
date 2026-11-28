import { Sprite, Texture } from 'pixi.js';
import type { ExpressionId } from '../../types/gym';
import { Spring1D } from '../physics/Spring';

/**
 * Spring-driven antenna inertia reacting to head acceleration and velocity.
 */
export class AntennaController {
  private readonly spring = new Spring1D(0, {
    stiffness: 190,
    damping: 11,
    min: -0.75,
    max: 0.75,
  });
  private prevHeadX = 0;
  private prevHeadY = 0;
  private initialized = false;

  public impulse(delta: number): void {
    this.spring.impulse(delta);
  }

  public reset(): void {
    this.spring.reset(0);
    this.initialized = false;
  }

  public update(dt: number, headX: number, headY: number, time: number, energy = 0.1): number {
    if (!this.initialized) {
      this.prevHeadX = headX;
      this.prevHeadY = headY;
      this.initialized = true;
    }

    const vx = (headX - this.prevHeadX) / Math.max(dt, 0.008);
    const vy = (headY - this.prevHeadY) / Math.max(dt, 0.008);
    this.prevHeadX = headX;
    this.prevHeadY = headY;

    const targetTilt =
      Math.sin(time * (2.4 + energy * 5.0)) * (0.06 + energy * 0.14) -
      Math.max(-0.45, Math.min(0.45, vx * 0.0011)) +
      Math.max(-0.2, Math.min(0.2, vy * 0.00045));

    this.spring.target = targetTilt;
    return this.spring.update(dt);
  }
}

/**
 * Spring-driven belly jiggle (volume-preserving squash and stretch).
 */
export class BellyJiggleController {
  private readonly scaleSpring = new Spring1D(1, {
    stiffness: 220,
    damping: 10,
    min: 0.76,
    max: 1.24,
  });

  public impulse(deltaScaleVel: number): void {
    this.scaleSpring.impulse(deltaScaleVel);
  }

  public reset(): void {
    this.scaleSpring.reset(1);
  }

  public update(dt: number, targetScaleY = 1): { scaleX: number; scaleY: number } {
    this.scaleSpring.target = targetScaleY;
    const sy = this.scaleSpring.update(dt);
    // Preserve approximate area: sx * sy ~= 1
    const sx = 1 / Math.max(0.75, sy);
    return { scaleX: sx, scaleY: sy };
  }
}

/**
 * Dynamic cape flutter driven by running speed and oscillation.
 */
export class CapeFlutterController {
  private phase = 0;

  public reset(): void {
    this.phase = 0;
  }

  public update(
    dt: number,
    intensity: number,
    leftCape: Sprite,
    rightCape: Sprite,
  ): void {
    const speed = 5.5 + intensity * 16.0;
    this.phase += dt * speed;

    const amp = 0.06 + intensity * 0.22;
    const stretch = 1 + intensity * 0.24;

    leftCape.rotation = -0.05 - intensity * 0.22 + Math.sin(this.phase) * amp;
    leftCape.scale.set(
      stretch * (1 + Math.sin(this.phase * 1.3) * (0.04 + intensity * 0.08)),
      1 - Math.cos(this.phase) * (0.03 + intensity * 0.06),
    );

    rightCape.rotation = 0.05 + intensity * 0.22 - Math.sin(this.phase + 0.55) * amp;
    rightCape.scale.set(
      stretch * (1 + Math.cos(this.phase * 1.3) * (0.04 + intensity * 0.08)),
      1 - Math.sin(this.phase + 0.4) * (0.03 + intensity * 0.06),
    );
  }
}

/**
 * Manages swapping modular facial expression textures cleanly.
 */
export class ExpressionController {
  private current: ExpressionId = 'idle';
  private readonly sprite: Sprite;
  private readonly textures: Record<ExpressionId, Texture>;

  constructor(sprite: Sprite, textures: Record<ExpressionId, Texture>) {
    this.sprite = sprite;
    this.textures = textures;
    this.sprite.texture = textures.idle;
  }

  public get expression(): ExpressionId {
    return this.current;
  }

  public set(id: ExpressionId): void {
    if (this.current === id) return;
    this.current = id;
    this.sprite.texture = this.textures[id] ?? this.textures.idle;
  }

  public reset(): void {
    this.set('idle');
  }
}
