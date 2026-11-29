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
  private readonly bodySprite: Sprite;
  private readonly capeLeft: Sprite;
  private readonly capeRight: Sprite;
  private readonly leftShoe: Sprite;
  private readonly rightShoe: Sprite;

  private readonly leftArmLimb = new CartoonLimb({ outerWidth: 23, innerWidth: 15 });
  private readonly rightArmLimb = new CartoonLimb({ outerWidth: 23, innerWidth: 15 });
  private readonly leftMitten: Sprite;
  private readonly rightMitten: Sprite;

  private readonly beltContainer = new Container();
  private readonly beltStripes: Graphics[] = [];
  private readonly speedLines = new Graphics();

  private beltOffset = 0;
  private runPhase = 0;
  private prevStepSin = 0;
  private highIntensityDuration = 0;
  private stepRepAccum = 0;
  private voiceZone: 'cardio.running' | 'cardio.overdrive' | null = null;
  private voiceTimer = 0;

  constructor(ctx: ExperimentContext) {
    super('cardio', ctx);
    const { assets } = ctx;

    this.shadow.position.set(0, -4);
    this.shadow.scale.set(1.05, 0.95);

    this.stageGroup.addChild(this.speedLines);

    // 1. Clean flat-kawaii treadmill deck (back half behind character)
    const treadmillBack = new Graphics();
    treadmillBack
      .roundRect(-84, 52, 168, 48, 18)
      .fill({ color: 0x3a2e3d })
      .stroke({ color: 0x3a2e3d, width: 4 });
    this.stageGroup.addChild(treadmillBack);

    const beltMask = new Graphics();
    beltMask.roundRect(-80, 56, 160, 40, 14).fill({ color: 0xffffff });
    this.stageGroup.addChild(beltMask);
    this.beltContainer.mask = beltMask;
    this.stageGroup.addChild(this.beltContainer);

    for (let i = 0; i < 6; i++) {
      const stripe = new Graphics();
      stripe.roundRect(-36, -3, 72, 6, 3).fill({ color: 0xfffdf9, alpha: 0.35 });
      this.beltContainer.addChild(stripe);
      this.beltStripes.push(stripe);
    }

    // 2. Buu Runner (feet grounded on belt)
    this.buuRunner.position.set(0, -4);
    this.stageGroup.addChild(this.buuRunner);

    this.capeLeft = new Sprite(assets.get('cape_wing'));
    this.capeLeft.anchor.set(0.9, 0.2);
    this.capeLeft.scale.set(0.75);
    this.capeLeft.position.set(-24, -18);
    this.buuRunner.addChild(this.capeLeft);

    this.capeRight = new Sprite(assets.get('cape_wing'));
    this.capeRight.anchor.set(0.9, 0.2);
    this.capeRight.scale.set(-0.75, 0.75);
    this.capeRight.position.set(24, -18);
    this.buuRunner.addChild(this.capeRight);

    this.leftShoe = new Sprite(assets.get('shoe'));
    this.leftShoe.anchor.set(0.5);
    this.leftShoe.scale.set(0.45);
    this.leftShoe.position.set(-22, 68);
    this.buuRunner.addChild(this.leftShoe);

    this.rightShoe = new Sprite(assets.get('shoe'));
    this.rightShoe.anchor.set(0.5);
    this.rightShoe.scale.set(0.45);
    this.rightShoe.position.set(22, 68);
    this.buuRunner.addChild(this.rightShoe);

    this.bodySprite = new Sprite(assets.get('body_vest'));
    this.bodySprite.anchor.set(0.5);
    this.bodySprite.scale.set(0.6);
    this.bodySprite.position.set(0, 12);
    this.buuRunner.addChild(this.bodySprite);

    this.headContainer.position.set(0, -40);
    this.buuRunner.addChild(this.headContainer);

    this.antennaSprite = new Sprite(assets.get('antenna'));
    this.antennaSprite.anchor.set(0.42, 0.9);
    this.antennaSprite.scale.set(0.55);
    this.antennaSprite.position.set(0, -34);
    this.headContainer.addChild(this.antennaSprite);

    const head = new Sprite(assets.get('head_base'));
    head.anchor.set(0.5);
    head.scale.set(0.54);
    this.headContainer.addChild(head);

    this.faceSprite = new Sprite(assets.get('face_idle'));
    this.faceSprite.anchor.set(0.5);
    this.faceSprite.scale.set(0.52);
    this.faceSprite.position.set(0, 4);
    this.headContainer.addChild(this.faceSprite);
    this.expressions = this.createExpressionController(this.faceSprite);

    // 3. Clean white treadmill front console & rails + connected arms
    const treadmillFront = new Graphics();
    // Upright white posts
    treadmillFront
      .roundRect(-78, 12, 14, 72, 7)
      .fill({ color: 0xfffdf9 })
      .stroke({ color: 0x3a2e3d, width: 4.5 });
    treadmillFront
      .roundRect(64, 12, 14, 72, 7)
      .fill({ color: 0xfffdf9 })
      .stroke({ color: 0x3a2e3d, width: 4.5 });
    // Front base bar
    treadmillFront
      .roundRect(-88, 76, 176, 26, 12)
      .fill({ color: 0xfffdf9 })
      .stroke({ color: 0x3a2e3d, width: 5 });
    // Top handlebar + mini console
    treadmillFront
      .roundRect(-80, 10, 160, 13, 6.5)
      .fill({ color: 0x3a2e3d });
    treadmillFront
      .roundRect(-24, 2, 48, 20, 6)
      .fill({ color: 0xfffdf9 })
      .stroke({ color: 0x3a2e3d, width: 4 });
    this.stageGroup.addChild(treadmillFront);

    this.stageGroup.addChild(this.leftArmLimb, this.rightArmLimb);

    this.leftMitten = new Sprite(assets.get('mitten'));
    this.leftMitten.anchor.set(0.5);
    this.leftMitten.scale.set(0.4);
    this.leftMitten.position.set(-54, 14);
    this.stageGroup.addChild(this.leftMitten);

    this.rightMitten = new Sprite(assets.get('mitten'));
    this.rightMitten.anchor.set(0.5);
    this.rightMitten.scale.set(0.4);
    this.rightMitten.position.set(54, 14);
    this.stageGroup.addChild(this.rightMitten);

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
    this.ctx.voice.say('cardio.boost');
  }

  /** Say `event` on entering a speed zone, then every `every` seconds while staying in it. */
  private tickVoice(event: 'cardio.running' | 'cardio.overdrive', every: number, dt: number): void {
    if (this.voiceZone !== event) {
      this.voiceZone = event;
      this.voiceTimer = 0;
      this.ctx.voice.say(event);
      return;
    }
    this.voiceTimer += dt;
    if (this.voiceTimer >= every) {
      this.voiceTimer = 0;
      this.ctx.voice.say(event);
    }
  }

  private triggerExhaustionSlump(): void {
    this.ctx.voice.say('cardio.stumble');
    this.voiceZone = null;
    this.fsm.setState('exhausted', true);
    this.expressions.set('exhausted');
    this.highIntensityDuration = 0;
    this.emitRhythmRing(0, -10, 330, 0.85, 5);

    const tl = this.trackTimeline(gsap.timeline());
    tl.to(this.buuRunner, { y: 4, duration: 0.25, ease: 'power2.out' });
    tl.to(this.buuRunner, { y: 0, duration: 0.42, yoyo: true, repeat: 2, ease: 'sine.inOut' });
    tl.call(() => {
      this.velocityTracker.reset();
      this.ctx.voice.say('cardio.recover');
      this.fsm.setState('idle', true);
      this.expressions.set('idle');
      this.buuRunner.y = -4;
    });
  }

  private updateArms(): void {
    const shL = { x: this.buuRunner.x - 36, y: this.buuRunner.y - 4 };
    const shR = { x: this.buuRunner.x + 36, y: this.buuRunner.y - 4 };
    const wrL = { x: this.leftMitten.x, y: this.leftMitten.y };
    const wrR = { x: this.rightMitten.x, y: this.rightMitten.y };
    const elL = { x: (shL.x + wrL.x) * 0.5 - 6, y: (shL.y + wrL.y) * 0.5 + 4 };
    const elR = { x: (shR.x + wrR.x) * 0.5 + 6, y: (shR.y + wrR.y) * 0.5 + 4 };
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
        this.tickVoice('cardio.overdrive', 3, dt);
      } else if (this.intensity > 0.16) {
        this.expressions.set('effort');
        this.fsm.setState('action', true);
        this.tickVoice('cardio.running', 5, dt);
      } else {
        this.voiceZone = null;
        this.expressions.set('idle');
        if (this.fsm.state !== 'idle') this.fsm.setState('idle', true);
      }
    }

    const runSpeed = this.fsm.state === 'exhausted' ? 1.5 : 7.5 + this.intensity * 20;
    this.runPhase += dt * runSpeed;
    this.beltOffset = (this.beltOffset + dt * (60 + this.intensity * 260)) % 22;

    for (let i = 0; i < this.beltStripes.length; i++) {
      const progress = ((i * 22 + this.beltOffset) % 132) / 132;
      this.beltStripes[i].position.set(0, 56 + progress * 44);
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

    this.leftShoe.position.y = 66 - Math.max(0, s) * (10 + this.intensity * 8);
    this.leftShoe.rotation = s * (0.25 + this.intensity * 0.25);
    this.rightShoe.position.y = 66 - Math.max(0, -s) * (10 + this.intensity * 8);
    this.rightShoe.rotation = -s * (0.25 + this.intensity * 0.25);

    if (this.fsm.state !== 'exhausted') {
      this.buuRunner.position.set(
        Math.sin(this.runPhase * 0.5) * (1.5 + this.intensity * 3),
        -4 - bounce,
      );
      this.buuRunner.rotation = this.intensity * 0.06;
    }
    this.updateArms();

    const jiggle = this.bellyCtrl.update(dt, 1 + Math.sin(this.runPhase * 2) * (0.03 + this.intensity * 0.08));
    this.bodySprite.scale.set(0.6 * jiggle.scaleX, 0.6 * jiggle.scaleY);

    this.capeCtrl.update(dt, this.intensity, this.capeLeft, this.capeRight);
    this.capeLeft.scale.x *= 0.75;
    this.capeLeft.scale.y *= 0.75;
    this.capeRight.scale.x *= -0.75;
    this.capeRight.scale.y *= 0.75;

    this.antennaSprite.rotation = this.antennaCtrl.update(
      dt,
      this.buuRunner.x,
      this.buuRunner.y - 40,
      this.time,
      0.2 + this.intensity * 0.9,
    );

    this.speedLines.clear();
    if (this.intensity > 0.32 && this.fsm.state !== 'exhausted') {
      for (let i = 0; i < 6; i++) {
        const ly = -80 + i * 34;
        const span = 440;
        const lx = 220 - ((this.time * (420 + this.intensity * 680) + i * 95) % span);
        this.speedLines
          .moveTo(lx, ly)
          .lineTo(lx - (38 + this.intensity * 45), ly)
          .stroke({
            color: 0xffffff,
            width: 3.5,
            alpha: (this.intensity - 0.3) * 0.85,
            cap: 'round',
          });
      }
    }
  }
}
