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
  private readonly leftShoe: Sprite;
  private readonly rightShoe: Sprite;
  private readonly barbellContainer = new Container();
  private readonly barGraphic = new Graphics();

  private readonly leftArmLimb = new CartoonLimb({ outerWidth: 25, innerWidth: 16 });
  private readonly rightArmLimb = new CartoonLimb({ outerWidth: 25, innerWidth: 16 });
  private readonly leftMitten: Sprite;
  private readonly rightMitten: Sprite;

  private readonly barSpring = new Spring1D(0, {
    stiffness: 145,
    damping: 17,
    min: -0.06,
    max: 1.08,
  });

  private isHolding = false;
  private strainVoiced = false;
  private holdDuration = 0;
  private reachedPeakThisRep = false;
  private ringCooldown = 0;

  private readonly restBarY = 2;
  private readonly topBarY = -30;
  private readonly gripX = 56;

  constructor(ctx: ExperimentContext) {
    super('bench', ctx);
    const { assets } = ctx;

    this.shadow.position.set(0, -10);
    this.shadow.scale.set(0.88, 0.95);

    // Clean flat-kawaii padded white exercise bench
    const bench = new Graphics();
    bench
      .roundRect(-62, 86, 124, 22, 8)
      .fill({ color: 0x3a2e3d });
    bench
      .roundRect(-58, -94, 116, 184, 34)
      .fill({ color: 0xfffdf9 })
      .stroke({ color: 0x3a2e3d, width: 5.5 });
    this.stageGroup.addChild(bench);

    // Head resting at top of bench (fully clear of barbell even at lockout!)
    this.headContainer.position.set(0, -68);
    this.stageGroup.addChild(this.headContainer);

    this.antennaSprite = new Sprite(assets.get('antenna'));
    this.antennaSprite.anchor.set(0.42, 0.9);
    this.antennaSprite.scale.set(0.5);
    this.antennaSprite.position.set(6, -30);
    this.antennaSprite.rotation = 0.35;
    this.headContainer.addChild(this.antennaSprite);

    const head = new Sprite(assets.get('head_base'));
    head.anchor.set(0.5);
    head.scale.set(0.48);
    this.headContainer.addChild(head);

    this.faceSprite = new Sprite(assets.get('face_idle'));
    this.faceSprite.anchor.set(0.5);
    this.faceSprite.scale.set(0.46);
    this.faceSprite.position.set(0, 4);
    this.headContainer.addChild(this.faceSprite);
    this.expressions = this.createExpressionController(this.faceSprite);

    // Cute boots kicking upward from end of bench
    this.leftShoe = new Sprite(assets.get('shoe'));
    this.leftShoe.anchor.set(0.5);
    this.leftShoe.scale.set(0.44);
    this.leftShoe.position.set(-24, 62);
    this.leftShoe.rotation = -0.2;

    this.rightShoe = new Sprite(assets.get('shoe'));
    this.rightShoe.anchor.set(0.5);
    this.rightShoe.scale.set(0.44);
    this.rightShoe.position.set(24, 62);
    this.rightShoe.rotation = 0.2;

    // Unified body + white pants lying on bench
    this.bodySprite = new Sprite(assets.get('body_pants'));
    this.bodySprite.anchor.set(0.5);
    this.bodySprite.scale.set(0.56);
    this.bodySprite.position.set(0, 6);
    this.stageGroup.addChild(this.bodySprite, this.leftShoe, this.rightShoe);

    // Seamless continuous IK arms
    this.stageGroup.addChild(this.leftArmLimb, this.rightArmLimb);

    // Unified Barbell
    this.barbellContainer.position.set(0, this.restBarY);
    this.stageGroup.addChild(this.barbellContainer);
    this.barbellContainer.addChild(this.barGraphic);
    this.drawBar(0);

    const leftPlates = new Sprite(assets.get('weight_plate'));
    leftPlates.anchor.set(0.95, 0.5);
    leftPlates.scale.set(0.6);
    leftPlates.position.set(-68, 0);
    this.barbellContainer.addChild(leftPlates);

    const rightPlates = new Sprite(assets.get('weight_plate'));
    rightPlates.anchor.set(0.95, 0.5);
    rightPlates.scale.set(-0.6, 0.6);
    rightPlates.position.set(68, 0);
    this.barbellContainer.addChild(rightPlates);

    this.leftMitten = new Sprite(assets.get('mitten'));
    this.leftMitten.anchor.set(0.5);
    this.leftMitten.scale.set(0.42);
    this.leftMitten.position.set(-this.gripX, 0);

    this.rightMitten = new Sprite(assets.get('mitten'));
    this.rightMitten.anchor.set(0.5);
    this.rightMitten.scale.set(0.42);
    this.rightMitten.position.set(this.gripX, 0);

    this.barbellContainer.addChild(this.leftMitten, this.rightMitten);
    this.updateArmIK(0, this.restBarY, 0);
  }

  private drawBar(flex: number): void {
    const bow = flex * 5.5;
    this.barGraphic.clear();
    this.barGraphic
      .moveTo(-94, bow)
      .quadraticCurveTo(0, -bow * 0.5, 94, bow)
      .stroke({ color: 0x3a2e3d, width: 14, cap: 'round' });
    this.barGraphic
      .moveTo(-94, bow)
      .quadraticCurveTo(0, -bow * 0.5, 94, bow)
      .stroke({ color: 0xe8ebf2, width: 7, cap: 'round' });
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
    this.strainVoiced = false;
    this.ctx.voice.say('bench.hold_start');
  }

  private endHold(): void {
    if (!this.isHolding) return;
    this.isHolding = false;
    this.barSpring.target = 0;
    this.ctx.voice.stop('bench.strain');
    if (this.fsm.state !== 'exhausted') {
      this.fsm.setState('recovery', true);
    }
  }

  private playExhaustedMoment(): void {
    this.ctx.voice.stop('bench.strain');
    this.ctx.voice.say('bench.exhausted');
    this.isHolding = false;
    this.barSpring.target = 0;
    this.fsm.setState('exhausted', true);
    this.expressions.set('exhausted');
    this.emitRhythmRing(0, -24, 320, 0.85, 5);

    const tl = this.trackTimeline(gsap.timeline());
    tl.call(
      () => {
        this.exhaustion = 0.2;
        this.ctx.voice.say('bench.recover');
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
        if (!this.strainVoiced) {
          this.strainVoiced = true;
          this.ctx.voice.say('bench.strain');
        }
      }
      if (this.barSpring.value > 0.88 && !this.reachedPeakThisRep) {
        this.reachedPeakThisRep = true;
        this.reps += 1;
        this.bellyCtrl.impulse(2.4);
        this.emitRhythmRing(0, -44, 320, 0.72, 4.5);
        if (this.reps > 0 && this.reps % 5 === 0) {
          this.playExhaustedMoment();
        } else {
          this.ctx.voice.say('bench.rep');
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
    this.bodySprite.scale.set(0.56 * jiggle.scaleX, 0.56 * jiggle.scaleY);

    const kick = this.isHolding ? Math.sin(this.time * 14) * 0.2 : Math.sin(this.time * 2.1) * 0.05;
    this.leftShoe.rotation = -0.2 + kick;
    this.rightShoe.rotation = 0.2 - kick;

    this.antennaSprite.rotation =
      0.35 + this.antennaCtrl.update(dt, shakeX, barY, this.time, 0.1 + this.intensity * 0.7);

    this.updateArmIK(shakeX, barY, wobbleRot);
  }

  private updateArmIK(barX: number, barY: number, barRot = 0): void {
    const cos = Math.cos(barRot);
    const sin = Math.sin(barRot);

    const handL = { x: barX - this.gripX * cos, y: barY - this.gripX * sin };
    const handR = { x: barX + this.gripX * cos, y: barY + this.gripX * sin };
    const shoulderL = { x: -42, y: -16 };
    const shoulderR = { x: 42, y: -16 };

    const len = 36;
    const ikL = solveTwoBoneIK(shoulderL, handL, len, len, 1);
    const ikR = solveTwoBoneIK(shoulderR, handR, len, len, -1);

    this.leftArmLimb.updatePose(shoulderL, ikL.elbow, ikL.hand);
    this.rightArmLimb.updatePose(shoulderR, ikR.elbow, ikR.hand);
  }
}
