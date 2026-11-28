/**
 * Samples horizontal and 2D pointer velocity with smooth exponential decay.
 */
export class PointerVelocityTracker {
  private lastX: number | null = null;
  private lastY: number | null = null;
  private lastTime = 0;
  private smoothedSpeed = 0;
  private smoothedVx = 0;
  private readonly maxReferenceSpeed: number;

  constructor(maxReferenceSpeed = 1600) {
    this.maxReferenceSpeed = maxReferenceSpeed;
  }

  public sample(x: number, y: number, nowMs = performance.now()): void {
    if (this.lastX === null || this.lastY === null) {
      this.lastX = x;
      this.lastY = y;
      this.lastTime = nowMs;
      return;
    }

    const dt = Math.max(0.004, (nowMs - this.lastTime) / 1000);
    if (dt > 0.25) {
      this.lastX = x;
      this.lastY = y;
      this.lastTime = nowMs;
      return;
    }

    const dx = x - this.lastX;
    const dy = y - this.lastY;
    const vx = dx / dt;
    const speed = Math.hypot(dx * 1.25, dy * 0.6) / dt;

    this.smoothedVx = this.smoothedVx * 0.55 + vx * 0.45;
    this.smoothedSpeed = Math.min(this.maxReferenceSpeed * 1.4, this.smoothedSpeed * 0.45 + speed * 0.55);

    this.lastX = x;
    this.lastY = y;
    this.lastTime = nowMs;
  }

  public boost(amount: number): void {
    this.smoothedSpeed = Math.min(
      this.maxReferenceSpeed * 1.3,
      this.smoothedSpeed + amount * this.maxReferenceSpeed,
    );
  }

  public decay(dt: number): void {
    const factor = Math.exp(-3.4 * Math.max(0, dt));
    this.smoothedSpeed *= factor;
    this.smoothedVx *= factor;
    if (this.smoothedSpeed < 2) {
      this.smoothedSpeed = 0;
    }
  }

  public getIntensity(): number {
    return Math.max(0, Math.min(1, this.smoothedSpeed / this.maxReferenceSpeed));
  }

  public getVx(): number {
    return this.smoothedVx;
  }

  public reset(): void {
    this.lastX = null;
    this.lastY = null;
    this.smoothedSpeed = 0;
    this.smoothedVx = 0;
  }
}
