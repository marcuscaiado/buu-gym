export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass?: number;
  min?: number;
  max?: number;
}

/**
 * Frame-rate-independent damped harmonic oscillator (semi-implicit Euler with substepping).
 */
export class Spring1D {
  public value: number;
  public velocity = 0;
  public target: number;
  public stiffness: number;
  public damping: number;
  public mass: number;
  public min?: number;
  public max?: number;

  constructor(initial: number, config: SpringConfig) {
    this.value = initial;
    this.target = initial;
    this.stiffness = config.stiffness;
    this.damping = config.damping;
    this.mass = config.mass ?? 1;
    this.min = config.min;
    this.max = config.max;
  }

  public impulse(deltaVelocity: number): void {
    this.velocity += deltaVelocity;
  }

  public reset(value = 0): void {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }

  public update(dt: number): number {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    if (clampedDt === 0) return this.value;

    const substeps = clampedDt > 0.018 ? 2 : 1;
    const stepDt = clampedDt / substeps;

    for (let i = 0; i < substeps; i++) {
      const displacement = this.value - this.target;
      const springForce = -this.stiffness * displacement;
      const dampingForce = -this.damping * this.velocity;
      const accel = (springForce + dampingForce) / this.mass;
      this.velocity += accel * stepDt;
      this.value += this.velocity * stepDt;

      if (this.min !== undefined && this.value < this.min) {
        this.value = this.min;
        if (this.velocity < 0) this.velocity *= -0.35;
      }
      if (this.max !== undefined && this.value > this.max) {
        this.value = this.max;
        if (this.velocity > 0) this.velocity *= -0.35;
      }
    }

    return this.value;
  }
}

export class Spring2D {
  public readonly x: Spring1D;
  public readonly y: Spring1D;

  constructor(initialX: number, initialY: number, config: SpringConfig) {
    this.x = new Spring1D(initialX, config);
    this.y = new Spring1D(initialY, config);
  }

  public setTarget(tx: number, ty: number): void {
    this.x.target = tx;
    this.y.target = ty;
  }

  public impulse(vx: number, vy: number): void {
    this.x.impulse(vx);
    this.y.impulse(vy);
  }

  public reset(x = 0, y = 0): void {
    this.x.reset(x);
    this.y.reset(y);
  }

  public update(dt: number): { x: number; y: number } {
    return {
      x: this.x.update(dt),
      y: this.y.update(dt),
    };
  }
}
