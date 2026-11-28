import { Graphics } from 'pixi.js';
import type { Vec2 } from '../../types/gym';

export interface CartoonLimbStyle {
  outerWidth?: number;
  innerWidth?: number;
  highlightWidth?: number;
  outlineColor?: number;
  fillColor?: number;
  highlightColor?: number;
}

/**
 * Draws a single seamless continuous cel-shaded cartoon arm/limb from shoulder -> elbow -> wrist,
 * eliminating segmented capsule joint overlaps at any IK bend angle.
 */
export class CartoonLimb extends Graphics {
  private readonly outerWidth: number;
  private readonly innerWidth: number;
  private readonly highlightWidth: number;
  private readonly outlineColor: number;
  private readonly fillColor: number;
  private readonly highlightColor: number;

  constructor(style: CartoonLimbStyle = {}) {
    super();
    this.outerWidth = style.outerWidth ?? 24;
    this.innerWidth = style.innerWidth ?? 15.5;
    this.highlightWidth = style.highlightWidth ?? 4;
    this.outlineColor = style.outlineColor ?? 0x292530;
    this.fillColor = style.fillColor ?? 0xf39ab7;
    this.highlightColor = style.highlightColor ?? 0xffd3e2;
  }

  public updatePose(shoulder: Vec2, elbow: Vec2, wrist: Vec2): void {
    this.clear();

    // Soft organic quadratic control curve bending smoothly through the elbow
    const drawCurve = (ox = 0, oy = 0) => {
      this.moveTo(shoulder.x + ox, shoulder.y + oy)
        .quadraticCurveTo(elbow.x + ox, elbow.y + oy, wrist.x + ox, wrist.y + oy);
    };

    // 1. Bold charcoal ink outline
    drawCurve();
    this.stroke({
      color: this.outlineColor,
      width: this.outerWidth,
      cap: 'round',
      join: 'round',
    });

    // 2. Majin pink cel fill
    drawCurve();
    this.stroke({
      color: this.fillColor,
      width: this.innerWidth,
      cap: 'round',
      join: 'round',
    });

    // 3. Subtle vinyl highlight
    drawCurve(-1.5, -2);
    this.stroke({
      color: this.highlightColor,
      width: this.highlightWidth,
      alpha: 0.65,
      cap: 'round',
      join: 'round',
    });
  }
}
