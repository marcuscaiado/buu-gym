import gsap from 'gsap';
import { Container, Graphics, Sprite } from 'pixi.js';
import { CartoonLimb } from '../engine/animation/CartoonLimb';
import { CapeFlutterController } from '../engine/animation/SecondaryMotion';
import { PointerVelocityTracker } from '../engine/input/PointerVelocityTracker';
import { BaseExperiment, type ExperimentContext } from './BaseExperiment';

export class CardioExperiment extends BaseExperiment {
  private readonly velocityTracker = new PointerVelocityTracker(1450);
  private readonly capeCtrl = new CapeFlutterController();

  private readonly buuRunner = new Container();
  private readonly headContainer = new Container();
  private readonly antennaSprite: Sprite;
  private readonly faceSprite: Sprite;
  private readonly torsoSprite: Sprite;
  private readonly capeLeft: Sprite;
  private readonly capeRight: Sprite;
  private readonly leftLeg: Sprite;
  private readonly rightLeg: Sprite;
  private readonly leftArmLimb = new CartoonLimb({ outerWidth: 22, innerWidth: 14 });
  private readonly rightArmLimb = new CartoonLimb({ outerWidth: 22, innerWidth: 14 });
  private readonly leftGlove: Sprite;
  private readonly rightGlove: Sprite;

  private readonly beltContainer = new Container();
  private readonly beltStripes: Graphics[] = [];
  private readonly speedLines = new Graphics();

  private beltOffset = 0;
  private runPhase = 0;
  private prevStepSin = 0;
  private highIntensityDuration = 0;
  private stepRepAccum = 0;

  constructor(ctx: ExperimentContext) {
    super('cardio', ctx);
    const { assets } = ctx;

    this.stageGroup.addChild(this.speedLines);

    const beltBg = new Graphics();
    beltBg.poly([-28, 42, 54, 34, 72, 102, -26, 112]).fill({ color: 0x281c2a });
    this.stageGroup.addChild(beltBg);

    const beltMask = new Graphics();
    beltMask.poly([-28, 42, 54, 34, 72, 102, -26, 112]).fill({ color: 0xffffff });
    this.stageGroup.addChild(beltMask);
    this.beltContainer.mask = beltMask;
    this.stageGroup.addChild(this.beltContainer);

    for (let i = 0; i < 6; i++) {
      const stripe = new Graphics();
      stripe.roundRect(-30, -3, 60, 5, 2.5).fill({ color: 0xf2f0e8, alpha: 0.3 });
      this.beltContainer.addChild(stripe);
      this.beltStripes.push(stripe);
    }

    this.buuRunner.position.set(-4, -26);
    this.stageGroup.addChild(this.buuRunner);

    this.capeLeft = new Sprite(assets.get('cape_left'));
    this.capeLeft.anchor.set(0.92, 0.22);
    this.capeLeft.scale.set(0.32);
    this.capeLeft.position.set(-14, -20);
    this.buuRunner.addChild(this.capeLeft);

    this.capeRight = new Sprite(assets.get('cape_right'));
    this.capeRight.anchor.set(0.08, 0.22);
    this.capeRight.scale.set(0.32);
    this.capeRight.position.set(14, -20);
    this.buuRunner.addChild(this.capeRight);

    this.leftLeg = new Sprite(assets.get('leg_boot'));
    this.leftLeg.anchor.set(0.5, 0.14);
    this.leftLeg.scale.set(0.31);
    this.leftLeg.position.set(-14, 30);
    this.buuRunner.addChild(this.leftLeg);

    this.rightLeg = new Sprite(assets.get('leg_boot'));
    this.rightLeg.anchor.set(0.5, 0.14);
    this.rightLeg.scale.set(0.31);
    this.rightLeg.position.set(14, 30);
    this.buuRunner.addChild(this.rightLeg);

    const trousers = new Sprite(assets.get('trousers'));
    trousers.anchor.set(0.5, 0.3);
    trousers.scale.set(0.33);
    trousers.position.set(0, 18);
    this.buuRunner.addChild(trousers);

    this.torsoSprite = new Sprite(assets.get('torso_vest'));
    this.torsoSprite.anchor.set(0.5);
    this.torsoSprite.scale.set(0.36);
    this.torsoSprite.position.set(0, -4);
    this.buuRunner.addChild(this.torsoSprite);

    const capeKnot = new Sprite(assets.get('cape_knot'));
    capeKnot.anchor.set(0.5);
    capeKnot.scale.set(0.34);
    capeKnot.position.set(0, -23);
    this.buuRunner.addChild(capeKnot);

    this.headContainer.position.set(0, -44);
    this.buuRunner.addChild(this.headContainer);

    this.antennaSprite = new Sprite(assets.get('antenna'));
    this.antennaSprite.anchor.set(0.42, 0.92);
    this.antennaSprite.scale.set(0.39);
    this.antennaSprite.position.set(-2, -30);
    this.headContainer.addChild(this.antennaSprite);

    const head = new Sprite(assets.get('head_base'));
    head.anchor.set(0.5);
    head.scale.set(0.37);
    this.headContainer.addChild(head);

    this.faceSprite = new Sprite(assets.get('face_idle'));
    this.faceSprite.anchor.set(0.5);
    this.faceSprite.scale.set(0.35);
    this.faceSprite.position.set(0, 4);
    this.headContainer.addChild(this.faceSprite);
    this.expressions = this.createExpressionController(this.faceSprite);

    const treadmillFrame = new Sprite(assets.get('treadmill_frame'));
    treadmillFrame.anchor.set(0.5);
    treadmillFrame.scale.set(0.52);
    treadmillFrame.position.set(10, 56);
    this.stageGroup.addChild(treadmillFrame);

    this.stageGroup.addChild(this.leftArmLimb, this.rightArmLimb);

    this.leftGlove = new Sprite(assets.get('glove_grip'));
    this.leftGlove.anchor.set(0.5);
    this.leftGlove.scale.set(-0.21, 0.21);
    this.leftGlove.position.set(-42, 12);
    this.stageGroup.addChild(this.leftGlove);

    this.rightGlove = new Sprite(assets.get('glove_grip'));
    this.rightGlove.anchor.set(0.5);
    this.rightGlove.scale.set(0.21, 0.21);
    this.rightGlove.position.set(32, 18);
    this.stageGroup.addChild(this.rightGlove);

    this.updateArms();
  }

  protected onPointerDown(): void {
    this.boostSpeed();
  }

  protected override onPointerMove(_lx: number, _ly: number, globalX: number, globalY: number): void {
    this.velocityTracker.sample(globalX, globalY);
  }

  public triggerKeyAction(down: boolean): void {
    if (down) this.boostSpeed();
  }

  private boostSpeed(): void {
    if (this.fsm.state === 'exhausted') return;
    this.velocityTracker.boost(0.45);
    this.bellyCtrl.impulse(1.8);
    this.emitRhythmRing(0, 0, 290, 0.65, 3.5);
    this.ctx.sound.playCardioStep(this.intensity);
  }

  private triggerExhaustionSlump(): void {
    this.fsm.setState('exhausted', true);
    this.expressions.set('exhausted');
    this.highIntensityDuration = 0;
    this.emitRhythmRing(0, -10, 330, 0.85, 5);

    const tl = this.trackTimeline(gsap.timeline());
    tl.to(this.buuRunner, { y: -12, duration: 0.25, ease: 'power2.out' });
    tl.to(this.buuRunner, { y: -16, duration: 0.42, yoyo: true, repeat: 2, ease: 'sine.inOut' });
    tl.call(() => {
      this.velocityTracker.reset();
      this.fsm.setState('idle', true);
      this.expressions.set('idle');
      this.buuRunner.y = -26;
    });
  }

  private updateArms(): void {
    const shL = { x: this.buuRunner.x - 32, y: this.buuRunner.y - 10 };
    const shR = { x: this.buuRunner.x + 32, y: this.buuRunner.y - 10 };
    const wrL = { x: this.leftGlove.x + 2, y: this.leftGlove.y + 4 };
    const wrR = { x: this.rightGlove.x - 2, y: this.rightGlove.y + 4 };
    const elL = { x: (shL.x + wrL.x) * 0.5 - 8, y: (shL.y + wrL.y) * 0.5 + 4 };
    const elR = { x: (shR.x + wrR.x) * 0.5 + 8, y: (shR.y + wrR.y) * 0.5 + 4 };
    this.leftArmLimb.updatePose(shL, elL, wrL);
    this.rightArmLimb.updatePose(shR, elR, wrR);
  }

  protected onUpdate(dt: number): void {
    this.velocityTracker.decay(dt);
    const targetIntensity = this.fsm.state === 'exhausted' ? 0 : this.velocityTracker.getIntensity();
    this.intensity += (targetIntensity - this.intensity) * Math.min(1, dt * 8);

    if (this.intensity > 0.65 && this.fsm.state !== 'exhausted') {
      this.highIntensityDuration += dt;
      if (this.highIntensityDuration > 3.4) {
        this.triggerExhaustionSlump();
      }
    } else {
      this.highIntensityDuration = Math.max(0, this.highIntensityDuration - dt * 1.4);
    }

    if (this.fsm.state !== 'exhausted') {
      if (this.intensity > 0.52) {
        this.expressions.set('desperate');
        this.fsm.setState('effort', true);
      } else if (this.intensity > 0.16) {
        this.expressions.set('effort');
        this.fsm.setState('action', true);
      } else {
        this.expressions.set('idle');
        if (this.fsm.state !== 'idle') this.fsm.setState('idle', true);
      }
    }

    const runSpeed = this.fsm.state === 'exhausted' ? 1.5 : 7.5 + this.intensity * 20;
    this.runPhase += dt * runSpeed;
    this.beltOffset = (this.beltOffset + dt * (55 + this.intensity * 260)) % 22;

    for (let i = 0; i < this.beltStripes.length; i++) {
      const progress = ((i * 22 + this.beltOffset) % 132) / 132;
      const sy = 38 + progress * 72;
      const sx = 14 + progress * 8;
      this.beltStripes[i].position.set(sx, sy);
      this.beltStripes[i].scale.set(0.85 + progress * 0.35, 1);
    }

    const s = Math.sin(this.runPhase);
    const bounce = Math.abs(Math.cos(this.runPhase)) * (4 + this.intensity * 9);

    if (this.prevStepSin <= 0 && s > 0 && this.intensity > 0.14) {
      this.stepRepAccum += 1;
      if (this.stepRepAccum >= 4) {
        this.stepRepAccum = 0;
        this.reps += 1;
      }
      this.ctx.sound.playCardioStep(this.intensity);
    }
    this.prevStepSin = s;

    this.leftLeg.position.y = 30 - Math.max(0, s) * (10 + this.intensity * 8);
    this.leftLeg.rotation = s * (0.28 + this.intensity * 0.28);
    this.rightLeg.position.y = 30 - Math.max(0, -s) * (10 + this.intensity * 8);
    this.rightLeg.rotation = -s * (0.28 + this.intensity * 0.28);

    if (this.fsm.state !== 'exhausted') {
      this.buuRunner.position.set(
        -4 + Math.sin(this.runPhase * 0.5) * (1.5 + this.intensity * 3),
        -26 - bounce,
      );
      this.buuRunner.rotation = this.intensity * 0.08;
    }
    this.leftGlove.position.y = 12 - bounce * 0.16;
    this.rightGlove.position.y = 18 - bounce * 0.16;
    this.updateArms();

    const jiggle = this.bellyCtrl.update(dt, 1 + Math.sin(this.runPhase * 2) * (0.03 + this.intensity * 0.08));
    this.torsoSprite.scale.set(0.36 * jiggle.scaleX, 0.36 * jiggle.scaleY);

    this.capeCtrl.update(dt, this.intensity, this.capeLeft, this.capeRight);
    this.capeLeft.scale.x *= 0.32;
    this.capeLeft.scale.y *= 0.32;
    this.capeRight.scale.x *= 0.32;
    this.capeRight.scale.y *= 0.32;

    this.antennaSprite.rotation = this.antennaCtrl.update(
      dt,
      this.buuRunner.x,
      this.buuRunner.y - 44,
      this.time,
      0.2 + this.intensity * 0.9,
    );

    // Crisp horizontal speed lines only when sprinting
    this.speedLines.clear();
    if (this.intensity > 0.32 && this.fsm.state !== 'exhausted') {
      const count = 6;
      for (let i = 0; i < count; i++) {
        const ly = -90 + i * 36;
        const span = 440;
        const lx = 220 - ((this.time * (420 + this.intensity * 680) + i * 95) % span);
        this.speedLines
          .moveTo(lx, ly)
          .lineTo(lx - (38 + this.intensity * 45), ly)
          .stroke({
            color: 0xffffff,
            width: 3,
            alpha: (this.intensity - 0.3) * 0.85,
            cap: 'round',
          });
      }
    }
  }
}
