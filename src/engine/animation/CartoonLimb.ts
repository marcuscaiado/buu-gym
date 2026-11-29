import { Graphics } from 'pixi.js';
import type { Vec2 } from '../../types/gym';

export interface CartoonLimbStyle {
  outerWidth?: number;
  innerWidth?: number;
  outlineColor?: number;
  fillColor?: number;
}

/**
 * Draws a clean flat-kawaii continuous arm connecting shoulder -> elbow -> wrist
 * matching the uniform #3A2E3D outline and #F38EB1 pink fill across the kawaii SVG kit.
 */
export class CartoonLimb extends Graphics {
  private readonly outerWidth: number;
  private readonly innerWidth: number;
  private readonly outlineColor: number;
  private readonly fillColor: number;

  constructor(style: CartoonLimbStyle = {}) {
    super();
    this.outerWidth = style.outerWidth ?? 26;
    this.innerWidth = style.innerWidth ?? 16;
    this.outlineColor = style.outlineColor ?? 0x3a2e3d;
    this.fillColor = style.fillColor ?? 0xf38eb1;
  }

  public updatePose(shoulder: Vec2, elbow: Vec2, wrist: Vec2): void {
    this.clear();

    this.moveTo(shoulder.x, shoulder.y)
      .quadraticCurveTo(elbow.x, elbow.y, wrist.x, wrist.y)
      .stroke({
        color: this.outlineColor,
        width: this.outerWidth,
        cap: 'round',
        join: 'round',
      });

    this.moveTo(shoulder.x, shoulder.y)
      .quadraticCurveTo(elbow.x, elbow.y, wrist.x, wrist.y)
      .stroke({
        color: this.fillColor,
        width: this.innerWidth,
        cap: 'round',
        join: 'round',
      });
  }
}
