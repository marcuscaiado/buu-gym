import gsap from 'gsap';
import { Container, Graphics, Sprite } from 'pixi.js';
import { CartoonLimb } from '../engine/animation/CartoonLimb';
import { solveTwoBoneIK } from '../engine/animation/JointConstraint';
import { Spring1D } from '../engine/physics/Spring';
import { BaseCharacter, type CharacterContext } from './BaseCharacter';

export class BenchBuu extends BaseCharacter {
  private readonly headContainer = new Container();
  private readonly antennaSprite: Sprite;
  private readonly faceSprite: Sprite;
  private readonly bodySprite: Sprite;
  private readonly leftBoot: Sprite;
  private readonly rightBoot: Sprite;
  private readonly barbellContainer = new Container();

  private readonly leftArmLimb = new CartoonLimb({ outerWidth: 24, innerWidth: 15 });
  private readonly rightArmLimb = new CartoonLimb({ outerWidth: 24, innerWidth: 15 });
  private readonly leftGlove: Sprite;
  private readonly rightGlove: Sprite;

  private readonly barSpring = new Spring1D(0, {
    stiffness: 170,
    damping: 18,
    min: -0.05,
    max: 1.08,
  });

  private isHolding = false;
  private holdDuration = 0;
  private reachedPeakThisRep = false;
  private sweatCooldown = 0;

  private readonly restBarY = -14;
  private readonly topBarY = -56;
  private readonly gripX = 56;

  constructor(ctx: CharacterContext) {
    super('bench', ctx);
    const { assets } = ctx;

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

    // Seamless IK arms behind barbell
    this.stageGroup.addChild(this.leftArmLimb, this.rightArmLimb);

    // Unified Barbell Container
    this.barbellContainer.position.set(0, this.restBarY);
    this.stageGroup.addChild(this.barbellContainer);

    const bar = new Graphics();
    bar
      .roundRect(-96, -6, 192, 12, 6)
      .fill({ color: 0xd8dce6 })
      .stroke({ color: 0x292530, width: 4 });
    bar.roundRect(-86, -3, 172, 3.5, 2).fill({ color: 0xffffff, alpha: 0.75 });
    this.barbellContainer.addChild(bar);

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

  public override handlePointerDown(): void {
    if (this.fsm.state === 'exhausted') return;
    this.isHolding = true;
    this.holdDuration = 0;
    this.reachedPeakThisRep = false;
    this.barSpring.target = 1;
    this.fsm.setState('effort', true);
    this.expressions.set('effort');
    this.ctx.sound.playBenchLift();
  }

  public override handlePointerUp(): void {
    if (!this.isHolding) return;
    this.isHolding = false;
    this.barSpring.target = 0;
    if (this.fsm.state !== 'exhausted') {
      this.fsm.setState('recovery', true);
    }
  }

  public triggerPrimaryAction(): void {
    if (this.fsm.state === 'exhausted') return;
    this.handlePointerDown();
    const tl = this.trackTimeline(gsap.timeline());
    tl.call(() => {
      this.handlePointerUp();
    }, undefined, 0.42);
  }

  private playExhaustedMoment(): void {
    this.isHolding = false;
    this.barSpring.target = 0;
    this.fsm.setState('exhausted', true);
    this.expressions.set('exhausted');
    this.ctx.onKineticPulse?.('bench', 1.1, 'exhausted');
    const g = this.root.getGlobalPosition();
    this.ctx.particles.emitSweat(g.x, g.y - 68, 3);

    const tl = this.trackTimeline(gsap.timeline());
    tl.call(
      () => {
        this.exhaustion = 0.2;
        this.fsm.setState('idle', true);
        this.expressions.set('idle');
      },
      undefined,
      1.3,
    );
  }

  protected onUpdate(dt: number): void {
    if (this.isHolding) {
      this.holdDuration += dt;
      this.intensity = Math.min(1, 0.35 + this.holdDuration * 0.45);
      this.exhaustion = Math.min(1, this.exhaustion + dt * 0.14);

      if (this.holdDuration > 0.7) {
        this.expressions.set('desperate');
      }
      if (this.barSpring.value > 0.88 && !this.reachedPeakThisRep) {
        this.reachedPeakThisRep = true;
        this.incrementRep();
        this.ctx.onKineticPulse?.('bench', 0.9, 'normal');
        this.bellyCtrl.impulse(2.2);
        const g = this.root.getGlobalPosition();
        this.ctx.particles.emitSparkles(g.x, g.y - 72 * this.root.scale.y, 4);
        if (this.reps > 0 && this.reps % 5 === 0) {
          this.playExhaustedMoment();
        }
      }

      if (this.holdDuration > 0.5) {
        this.sweatCooldown -= dt;
        if (this.sweatCooldown <= 0) {
          this.sweatCooldown = 0.36;
          const g = this.root.getGlobalPosition();
          this.ctx.particles.emitSweat(g.x, g.y - 68 * this.root.scale.y, 1);
        }
      }
    } else {
      this.intensity = Math.max(0, this.intensity - dt * 2.5);
      this.exhaustion = Math.max(0, this.exhaustion - dt * 0.22);
      if (this.fsm.state === 'recovery' && this.barSpring.value < 0.06) {
        this.fsm.setState('idle', true);
        this.expressions.set('idle');
      }
    }

    const lift = this.barSpring.update(dt);

    const shakeAmp = this.isHolding ? 0.8 + Math.min(2.6, this.holdDuration * 1.4) : 0.25;
    const shakeX = Math.sin(this.time * 42) * shakeAmp;
    const shakeY = Math.cos(this.time * 37) * shakeAmp * 0.5;
    const wobbleRot = Math.sin(this.time * 6.5) * (0.012 + (this.isHolding ? 0.032 : 0));

    const barY = this.restBarY + (this.topBarY - this.restBarY) * lift + shakeY;
    this.barbellContainer.position.set(shakeX, barY);
    this.barbellContainer.rotation = wobbleRot;

    const breathe = Math.sin(this.time * 2.4) * 0.025;
    const jiggle = this.bellyCtrl.update(dt, 1 + breathe - lift * 0.05);
    this.bodySprite.scale.set(0.54 * jiggle.scaleX, 0.54 * jiggle.scaleY);

    const kick = this.isHolding ? Math.sin(this.time * 14) * 0.14 : Math.sin(this.time * 2.1) * 0.04;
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

  protected onReset(): void {
    this.isHolding = false;
    this.holdDuration = 0;
    this.reachedPeakThisRep = false;
    this.barSpring.reset(0);
    this.barbellContainer.position.set(0, this.restBarY);
    this.barbellContainer.rotation = 0;
    this.updateArmIK(0, this.restBarY, 0);
  }
}
