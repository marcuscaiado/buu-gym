import { Graphics } from 'pixi.js';
import type { Vec2 } from '../../types/gym';

export interface CartoonLimbStyle {
  outerWidth?: number;
  innerWidth?: number;
  highlightWidth?: number;
  outlineColor?: number;
  fillColor?: number;
  shadowColor?: number;
  highlightColor?: number;
}

/**
 * Draws a single seamless continuous cel-shaded cartoon arm/limb from shoulder -> elbow -> wrist,
 * matched exactly to the generated Fat Majin Buu sprite sheet colors & ink weight.
 */
export class CartoonLimb extends Graphics {
  private readonly outerWidth: number;
  private readonly innerWidth: number;
  private readonly highlightWidth: number;
  private readonly outlineColor: number;
  private readonly fillColor: number;
  private readonly shadowColor: number;
  private readonly highlightColor: number;

  constructor(style: CartoonLimbStyle = {}) {
    super();
    this.outerWidth = style.outerWidth ?? 25;
    this.innerWidth = style.innerWidth ?? 16.5;
    this.highlightWidth = style.highlightWidth ?? 3.8;
    this.outlineColor = style.outlineColor ?? 0x281c2a;
    this.fillColor = style.fillColor ?? 0xf8a0b4;
    this.shadowColor = style.shadowColor ?? 0xcc547c;
    this.highlightColor = style.highlightColor ?? 0xfcd0dc;
  }

  public updatePose(shoulder: Vec2, elbow: Vec2, wrist: Vec2): void {
    this.clear();

    const drawCurve = (ox = 0, oy = 0) => {
      this.moveTo(shoulder.x + ox, shoulder.y + oy)
        .quadraticCurveTo(elbow.x + ox, elbow.y + oy, wrist.x + ox, wrist.y + oy);
    };

    // 1. Bold plum-charcoal ink outline
    drawCurve();
    this.stroke({
      color: this.outlineColor,
      width: this.outerWidth,
      cap: 'round',
      join: 'round',
    });

    // 2. Underside cel-shadow band
    drawCurve();
    this.stroke({
      color: this.shadowColor,
      width: this.innerWidth,
      cap: 'round',
      join: 'round',
    });

    // 3. Main Majin pink fill slightly offset toward light source
    drawCurve(-1, -1.5);
    this.stroke({
      color: this.fillColor,
      width: this.innerWidth - 2.5,
      cap: 'round',
      join: 'round',
    });

    // 4. Glossy vinyl highlight
    drawCurve(-2, -3);
    this.stroke({
      color: this.highlightColor,
      width: this.highlightWidth,
      alpha: 0.72,
      cap: 'round',
      join: 'round',
    });
  }
}
