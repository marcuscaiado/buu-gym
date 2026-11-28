import gsap from 'gsap';
import { Container, Graphics, Sprite } from 'pixi.js';
import { CartoonLimb } from '../engine/animation/CartoonLimb';
import { solveTwoBoneIK } from '../engine/animation/JointConstraint';
import { Spring1D } from '../engine/physics/Spring';
import { BaseExperiment, type ExperimentContext } from './BaseExperiment';

export class BenchExperiment extends BaseExperiment {
  private readonly headContainer = new Container();
  private readonly antennaSprite: Sprite;
  private readonly faceSprite: Sprite;
  private readonly bodySprite: Sprite;
  private readonly leftBoot: Sprite;
  private readonly rightBoot: Sprite;
  private readonly barbellContainer = new Container();
  private readonly barGraphic = new Graphics();

  private readonly leftArmLimb = new CartoonLimb({ outerWidth: 24, innerWidth: 15.5 });
  private readonly rightArmLimb = new CartoonLimb({ outerWidth: 24, innerWidth: 15.5 });
  private readonly leftGlove: Sprite;
  private readonly rightGlove: Sprite;

  private readonly barSpring = new Spring1D(0, {
    stiffness: 145,
    damping: 17,
    min: -0.06,
    max: 1.08,
  });

  private isHolding = false;
  private holdDuration = 0;
  private reachedPeakThisRep = false;
  private ringCooldown = 0;

  private readonly restBarY = -14;
  private readonly topBarY = -58;
  private readonly gripX = 56;

  constructor(ctx: ExperimentContext) {
    super('bench', ctx);
    const { assets } = ctx;

    this.shadow.position.set(0, 4);
    this.shadow.scale.set(0.85, 1.05);

    const bench = new Sprite(assets.get('bench_pad'));
    bench.anchor.set(0.5);
    bench.scale.set(0.62);
    bench.position.set(0, 12);
    this.stageGroup.addChild(bench);

    this.headContainer.position.set(0, -68);
    this.stageGroup.addChild(this.headContainer);

    this.antennaSprite = new Sprite(assets.get('antenna'));
    this.antennaSprite.anchor.set(0.42, 0.92);
    this.antennaSprite.scale.set(0.38);
    this.antennaSprite.position.set(4, -26);
    this.antennaSprite.rotation = 0.35;
    this.headContainer.addChild(this.antennaSprite);

    const head = new Sprite(assets.get('head_base'));
    head.anchor.set(0.5);
    head.scale.set(0.38);
    this.headContainer.addChild(head);

    this.faceSprite = new Sprite(assets.get('face_idle'));
    this.faceSprite.anchor.set(0.5);
    this.faceSprite.scale.set(0.36);
    this.faceSprite.position.set(0, 4);
    this.headContainer.addChild(this.faceSprite);
    this.expressions = this.createExpressionController(this.faceSprite);

    this.bodySprite = new Sprite(assets.get('bench_body'));
    this.bodySprite.anchor.set(0.5);
    this.bodySprite.scale.set(0.54);
    this.bodySprite.position.set(0, 14);
    this.stageGroup.addChild(this.bodySprite);

    this.leftBoot = new Sprite(assets.get('boot_sole'));
    this.leftBoot.anchor.set(0.5, 0.7);
    this.leftBoot.scale.set(0.42);
    this.leftBoot.position.set(-34, 62);
    this.leftBoot.rotation = -0.18;
    this.stageGroup.addChild(this.leftBoot);

    this.rightBoot = new Sprite(assets.get('boot_sole'));
    this.rightBoot.anchor.set(0.5, 0.7);
    this.rightBoot.scale.set(-0.42, 0.42);
    this.rightBoot.position.set(34, 62);
    this.rightBoot.rotation = 0.18;
    this.stageGroup.addChild(this.rightBoot);

    this.stageGroup.addChild(this.leftArmLimb, this.rightArmLimb);

    this.barbellContainer.position.set(0, this.restBarY);
    this.stageGroup.addChild(this.barbellContainer);
    this.barbellContainer.addChild(this.barGraphic);
    this.drawBar(0);

    const leftPlates = new Sprite(assets.get('weight_plate_stack'));
    leftPlates.anchor.set(0.95, 0.5);
    leftPlates.scale.set(0.52);
    leftPlates.position.set(-68, 0);
    this.barbellContainer.addChild(leftPlates);

    const rightPlates = new Sprite(assets.get('weight_plate_stack'));
    rightPlates.anchor.set(0.95, 0.5);
    rightPlates.scale.set(-0.52, 0.52);
    rightPlates.position.set(68, 0);
    this.barbellContainer.addChild(rightPlates);

    this.leftGlove = new Sprite(assets.get('glove_grip'));
    this.leftGlove.anchor.set(0.5, 0.55);
    this.leftGlove.scale.set(-0.23, 0.23);
    this.leftGlove.position.set(-this.gripX, 0);

    this.rightGlove = new Sprite(assets.get('glove_grip'));
    this.rightGlove.anchor.set(0.5, 0.55);
    this.rightGlove.scale.set(0.23, 0.23);
    this.rightGlove.position.set(this.gripX, 0);

    this.barbellContainer.addChild(this.leftGlove, this.rightGlove);
    this.updateArmIK(0, this.restBarY, 0);
  }

  private drawBar(flex: number): void {
    // Subtle dynamic barbell flex when heavily lifted!
    const bow = flex * 5.5;
    this.barGraphic.clear();
    this.barGraphic
      .moveTo(-94, bow)
      .quadraticCurveTo(0, -bow * 0.5, 94, bow)
      .stroke({ color: 0x281c2a, width: 14, cap: 'round' });
    this.barGraphic
      .moveTo(-94, bow)
      .quadraticCurveTo(0, -bow * 0.5, 94, bow)
      .stroke({ color: 0xd8dce6, width: 7.5, cap: 'round' });
    this.barGraphic
      .moveTo(-84, bow - 2)
      .quadraticCurveTo(0, -bow * 0.5 - 2, 84, bow - 2)
      .stroke({ color: 0xffffff, width: 2.2, alpha: 0.78, cap: 'round' });
  }

  protected onPointerDown(): void {
    this.startHold();
  }

  protected override onPointerUp(): void {
    this.endHold();
  }

  public triggerKeyAction(down: boolean): void {
    if (down) this.startHold();
    else this.endHold();
  }

  private startHold(): void {
    if (this.fsm.state === 'exhausted' || this.isHolding) return;
    this.isHolding = true;
    this.holdDuration = 0;
    this.reachedPeakThisRep = false;
    this.barSpring.target = 1;
    this.fsm.setState('effort', true);
    this.expressions.set('effort');
    this.ctx.sound.playBenchLift();
  }

  private endHold(): void {
    if (!this.isHolding) return;
    this.isHolding = false;
    this.barSpring.target = 0;
    if (this.fsm.state !== 'exhausted') {
      this.fsm.setState('recovery', true);
    }
  }

  private playExhaustedMoment(): void {
    this.isHolding = false;
    this.barSpring.target = 0;
    this.fsm.setState('exhausted', true);
    this.expressions.set('exhausted');
    this.emitRhythmRing(0, -24, 320, 0.85, 5);

    const tl = this.trackTimeline(gsap.timeline());
    tl.call(
      () => {
        this.exhaustion = 0.2;
        this.fsm.setState('idle', true);
        this.expressions.set('idle');
      },
      undefined,
      1.35,
    );
  }

  protected onUpdate(dt: number): void {
    if (this.isHolding) {
      this.holdDuration += dt;
      this.intensity = Math.min(1, 0.35 + this.holdDuration * 0.45);
      this.exhaustion = Math.min(1, this.exhaustion + dt * 0.14);

      this.ringCooldown -= dt;
      if (this.ringCooldown <= 0) {
        this.ringCooldown = 0.4;
        this.emitRhythmRing(0, -24, 240 + this.intensity * 100, 0.7, 3.5);
      }

      if (this.holdDuration > 0.65) {
        this.expressions.set('desperate');
      }
      if (this.barSpring.value > 0.88 && !this.reachedPeakThisRep) {
        this.reachedPeakThisRep = true;
        this.reps += 1;
        this.bellyCtrl.impulse(2.4);
        this.emitRhythmRing(0, -44, 320, 0.72, 4.5);
        if (this.reps > 0 && this.reps % 5 === 0) {
          this.playExhaustedMoment();
        }
      }
    } else {
      this.ringCooldown = 0;
      this.intensity = Math.max(0, this.intensity - dt * 2.5);
      this.exhaustion = Math.max(0, this.exhaustion - dt * 0.22);
      if (this.fsm.state === 'recovery' && this.barSpring.value < 0.06) {
        this.fsm.setState('idle', true);
        this.expressions.set('idle');
      }
    }

    const lift = this.barSpring.update(dt);
    this.drawBar(this.isHolding ? 0.5 + lift * 0.7 : lift * 0.4);

    const shakeAmp = this.isHolding ? 0.9 + Math.min(2.8, this.holdDuration * 1.4) : 0.25;
    const shakeX = Math.sin(this.time * 42) * shakeAmp;
    const shakeY = Math.cos(this.time * 37) * shakeAmp * 0.5;
    const wobbleRot = Math.sin(this.time * 6.5) * (0.012 + (this.isHolding ? 0.032 : 0));

    const barY = this.restBarY + (this.topBarY - this.restBarY) * lift + shakeY;
    this.barbellContainer.position.set(shakeX, barY);
    this.barbellContainer.rotation = wobbleRot;

    const breathe = Math.sin(this.time * 2.4) * 0.025;
    const jiggle = this.bellyCtrl.update(dt, 1 + breathe - lift * 0.05);
    this.bodySprite.scale.set(0.54 * jiggle.scaleX, 0.54 * jiggle.scaleY);

    const kick = this.isHolding ? Math.sin(this.time * 14) * 0.16 : Math.sin(this.time * 2.1) * 0.04;
    this.leftBoot.rotation = -0.18 + kick;
    this.rightBoot.rotation = 0.18 - kick;

    this.antennaSprite.rotation =
      0.35 + this.antennaCtrl.update(dt, shakeX, barY, this.time, 0.1 + this.intensity * 0.7);

    this.updateArmIK(shakeX, barY, wobbleRot);
  }

  private updateArmIK(barX: number, barY: number, barRot = 0): void {
    const cos = Math.cos(barRot);
    const sin = Math.sin(barRot);

    const handL = { x: barX - this.gripX * cos, y: barY - this.gripX * sin + 4 };
    const handR = { x: barX + this.gripX * cos, y: barY + this.gripX * sin + 4 };
    const shoulderL = { x: -42, y: -22 };
    const shoulderR = { x: 42, y: -22 };

    const len = 34;
    const ikL = solveTwoBoneIK(shoulderL, handL, len, len, 1);
    const ikR = solveTwoBoneIK(shoulderR, handR, len, len, -1);

    this.leftArmLimb.updatePose(shoulderL, ikL.elbow, ikL.hand);
    this.rightArmLimb.updatePose(shoulderR, ikR.elbow, ikR.hand);
  }
}
