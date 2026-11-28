import gsap from 'gsap';
import { Container, Graphics, Sprite } from 'pixi.js';
import { CapeFlutterController } from '../engine/animation/SecondaryMotion';
import { PointerVelocityTracker } from '../engine/input/PointerVelocityTracker';
import { BaseCharacter, type CharacterContext } from './BaseCharacter';

export class CardioBuu extends BaseCharacter {
  private readonly velocityTracker = new PointerVelocityTracker(1450);
  private readonly capeCtrl = new CapeFlutterController();

  private readonly buuRunner = new Container();
  private readonly headContainer = new Container();
  private readonly antennaSprite: Sprite;
  private readonly faceSprite: Sprite;
  private readonly torsoSprite: Sprite;
  private readonly capeLeft: Sprite;
  private readonly capeRight: Sprite;
  private readonly capeKnot: Sprite;
  private readonly leftLeg: Sprite;
  private readonly rightLeg: Sprite;
  private readonly leftArm: Sprite;
  private readonly rightArm: Sprite;
  private readonly leftGlove: Sprite;
  private readonly rightGlove: Sprite;
  private readonly treadmillFrame: Sprite;

  private readonly beltContainer = new Container();
  private readonly beltStripes: Graphics[] = [];
  private beltOffset = 0;
  private runPhase = 0;
  private prevStepSin = 0;
  private sweatCooldown = 0;
  private highIntensityDuration = 0;
  private stepRepAccum = 0;

  constructor(ctx: CharacterContext) {
    super('cardio', ctx);
    const { assets } = ctx;

    // 1. Treadmill deck bed & animated belt (positioned inside the 3/4 treadmill frame)
    const beltBg = new Graphics();
    beltBg.poly([-34, 24, 52, 18, 72, 92, -30, 102]).fill({ color: 0x221e29 });
    this.stageGroup.addChild(beltBg);

    const beltMask = new Graphics();
    beltMask.poly([-34, 24, 52, 18, 72, 92, -30, 102]).fill({ color: 0xffffff });
    this.stageGroup.addChild(beltMask);
    this.beltContainer.mask = beltMask;
    this.stageGroup.addChild(this.beltContainer);

    for (let i = 0; i < 6; i++) {
      const stripe = new Graphics();
      stripe.roundRect(-34, -3, 68, 6, 3).fill({ color: 0xf5f2ed, alpha: 0.28 });
      this.beltContainer.addChild(stripe);
      this.beltStripes.push(stripe);
    }

    // 2. Buu Runner container
    this.buuRunner.position.set(2, -4);
    this.stageGroup.addChild(this.buuRunner);

    // Flowing purple cape wings behind torso
    this.capeLeft = new Sprite(assets.get('cape_left'));
    this.capeLeft.anchor.set(0.92, 0.22);
    this.capeLeft.scale.set(0.37);
    this.capeLeft.position.set(-14, -22);
    this.buuRunner.addChild(this.capeLeft);

    this.capeRight = new Sprite(assets.get('cape_right'));
    this.capeRight.anchor.set(0.08, 0.22);
    this.capeRight.scale.set(0.37);
    this.capeRight.position.set(14, -22);
    this.buuRunner.addChild(this.capeRight);

    // Running legs & yellow boots
    this.leftLeg = new Sprite(assets.get('leg_boot'));
    this.leftLeg.anchor.set(0.5, 0.14);
    this.leftLeg.scale.set(0.32);
    this.leftLeg.position.set(-16, 22);
    this.buuRunner.addChild(this.leftLeg);

    this.rightLeg = new Sprite(assets.get('leg_boot'));
    this.rightLeg.anchor.set(0.5, 0.14);
    this.rightLeg.scale.set(0.32);
    this.rightLeg.position.set(16, 22);
    this.buuRunner.addChild(this.rightLeg);

    // Trousers cuff hint under vest
    const trousers = new Sprite(assets.get('trousers'));
    trousers.anchor.set(0.5, 0.3);
    trousers.scale.set(0.34);
    trousers.position.set(0, 18);
    this.buuRunner.addChild(trousers);

    // Black & gold vest torso
    this.torsoSprite = new Sprite(assets.get('torso_vest'));
    this.torsoSprite.anchor.set(0.5);
    this.torsoSprite.scale.set(0.37);
    this.torsoSprite.position.set(0, -4);
    this.buuRunner.addChild(this.torsoSprite);

    // Tied purple cape knot
    this.capeKnot = new Sprite(assets.get('cape_knot'));
    this.capeKnot.anchor.set(0.5);
    this.capeKnot.scale.set(0.36);
    this.capeKnot.position.set(0, -24);
    this.buuRunner.addChild(this.capeKnot);

    // Arms reaching forward to treadmill handlebar
    this.leftArm = new Sprite(assets.get('arm_forearm'));
    this.leftArm.anchor.set(0.5, 0.2);
    this.leftArm.scale.set(0.3);
    this.leftArm.position.set(-36, -10);
    this.leftArm.rotation = -0.35;
    this.buuRunner.addChild(this.leftArm);

    this.rightArm = new Sprite(assets.get('arm_forearm'));
    this.rightArm.anchor.set(0.5, 0.2);
    this.rightArm.scale.set(0.3);
    this.rightArm.position.set(36, -10);
    this.rightArm.rotation = 0.35;
    this.buuRunner.addChild(this.rightArm);

    // Head + Face + Antenna
    this.headContainer.position.set(0, -44);
    this.buuRunner.addChild(this.headContainer);

    this.antennaSprite = new Sprite(assets.get('antenna'));
    this.antennaSprite.anchor.set(0.42, 0.92);
    this.antennaSprite.scale.set(0.4);
    this.antennaSprite.position.set(-2, -30);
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

    // 3. Treadmill frame layered cleanly around Buu's lower body + gloves gripping bar
    this.treadmillFrame = new Sprite(assets.get('treadmill_frame'));
    this.treadmillFrame.anchor.set(0.5);
    this.treadmillFrame.scale.set(0.54);
    this.treadmillFrame.position.set(8, 38);
    this.stageGroup.addChild(this.treadmillFrame);

    // Gloves resting on top of the handlebar (above frame so they grip it!)
    this.leftGlove = new Sprite(assets.get('glove_grip'));
    this.leftGlove.anchor.set(0.5);
    this.leftGlove.scale.set(-0.22, 0.22);
    this.leftGlove.position.set(-40, 12);
    this.stageGroup.addChild(this.leftGlove);

    this.rightGlove = new Sprite(assets.get('glove_grip'));
    this.rightGlove.anchor.set(0.5);
    this.rightGlove.scale.set(0.22, 0.22);
    this.rightGlove.position.set(44, 12);
    this.stageGroup.addChild(this.rightGlove);
  }

  public override handlePointerMove(localX: number, localY: number): void {
    this.velocityTracker.sample(localX, localY);
    if (this.fsm.state === 'idle' && this.velocityTracker.getIntensity() > 0.16) {
      this.fsm.setState('action', true);
    }
  }

  public triggerPrimaryAction(): void {
    // Tap / mobile / keyboard '2' boosts speed immediately
    this.velocityTracker.boost(0.42);
    if (this.fsm.state !== 'exhausted') {
      this.fsm.setState('action', true);
    }
    this.bellyCtrl.impulse(1.8);
    this.ctx.sound.playCardioStep(this.intensity);
  }

  private triggerExhaustionSlump(): void {
    this.fsm.setState('exhausted', true);
    this.expressions.set('exhausted');
    this.highIntensityDuration = 0;

    const g = this.root.getGlobalPosition();
    this.ctx.particles.emitSweat(g.x, g.y - 50, 4);

    const tl = this.trackTimeline(gsap.timeline());
    tl.to(this.buuRunner, { y: 8, duration: 0.25, ease: 'power2.out' });
    tl.to(this.buuRunner, { y: 4, duration: 0.4, yoyo: true, repeat: 2, ease: 'sine.inOut' });
    tl.call(() => {
      this.velocityTracker.reset();
      this.fsm.setState('idle', true);
      this.expressions.set('idle');
      this.buuRunner.y = -4;
    });
  }

  protected onUpdate(dt: number): void {
    this.velocityTracker.decay(dt);
    const targetIntensity = this.fsm.state === 'exhausted' ? 0 : this.velocityTracker.getIntensity();
    this.intensity += (targetIntensity - this.intensity) * Math.min(1, dt * 8);

    // Sustained sprint easter egg
    if (this.intensity > 0.68 && this.fsm.state !== 'exhausted') {
      this.highIntensityDuration += dt;
      if (this.highIntensityDuration > 3.6) {
        this.triggerExhaustionSlump();
      }
    } else {
      this.highIntensityDuration = Math.max(0, this.highIntensityDuration - dt * 1.4);
    }

    // Expressions based on intensity
    if (this.fsm.state !== 'exhausted' && this.fsm.state !== 'celebration') {
      if (this.intensity > 0.55) {
        this.expressions.set('desperate');
        this.fsm.setState('effort', true);
      } else if (this.intensity > 0.18) {
        this.expressions.set('effort');
        this.fsm.setState('action', true);
      } else {
        this.expressions.set('idle');
        if (this.fsm.state !== 'idle') {
          this.fsm.setState('idle', true);
        }
      }
    }

    // Run cycle & belt scroll
    const runSpeed = this.fsm.state === 'exhausted' ? 1.5 : 7.5 + this.intensity * 19.0;
    this.runPhase += dt * runSpeed;
    this.beltOffset = (this.beltOffset + dt * (55 + this.intensity * 260)) % 22;

    // Position treadmill belt stripes
    for (let i = 0; i < this.beltStripes.length; i++) {
      const progress = ((i * 22 + this.beltOffset) % 132) / 132;
      const sy = 22 + progress * 82;
      const sx = 12 + progress * 8;
      this.beltStripes[i].position.set(sx, sy);
      this.beltStripes[i].scale.set(0.85 + progress * 0.35, 1);
    }

    const s = Math.sin(this.runPhase);
    const bounce = Math.abs(Math.cos(this.runPhase)) * (4 + this.intensity * 8);

    // Step audio & rep counter
    if (this.prevStepSin <= 0 && s > 0 && this.intensity > 0.12) {
      this.stepRepAccum += 1;
      if (this.stepRepAccum >= 4) {
        this.stepRepAccum = 0;
        this.incrementRep();
      }
      this.ctx.sound.playCardioStep(this.intensity);
    }
    this.prevStepSin = s;

    // Alternate legs & boots
    this.leftLeg.position.y = 22 - Math.max(0, s) * (10 + this.intensity * 8);
    this.leftLeg.rotation = s * (0.28 + this.intensity * 0.28);
    this.rightLeg.position.y = 22 - Math.max(0, -s) * (10 + this.intensity * 8);
    this.rightLeg.rotation = -s * (0.28 + this.intensity * 0.28);

    // Bounce runner & keep hands gripping bar
    if (this.fsm.state !== 'exhausted') {
      this.buuRunner.position.set(
        2 + Math.sin(this.runPhase * 0.5) * (1.5 + this.intensity * 3),
        -4 - bounce,
      );
    }
    this.leftGlove.position.y = 12 - bounce * 0.2;
    this.rightGlove.position.y = 12 - bounce * 0.2;

    // Belly jiggle
    const jiggle = this.bellyCtrl.update(dt, 1 + Math.sin(this.runPhase * 2) * (0.03 + this.intensity * 0.08));
    this.torsoSprite.scale.set(0.37 * jiggle.scaleX, 0.37 * jiggle.scaleY);

    // Cape flutter
    this.capeCtrl.update(dt, this.intensity, this.capeLeft, this.capeRight);
    this.capeLeft.scale.x *= 0.37;
    this.capeLeft.scale.y *= 0.37;
    this.capeRight.scale.x *= 0.37;
    this.capeRight.scale.y *= 0.37;

    // Antenna inertia
    this.antennaSprite.rotation = this.antennaCtrl.update(
      dt,
      this.buuRunner.x,
      this.buuRunner.y - 44,
      this.time,
      0.2 + this.intensity * 0.9,
    );

    // Sweat & speed lines at high speed
    if (this.intensity > 0.45 && this.fsm.state !== 'exhausted') {
      this.sweatCooldown -= dt;
      if (this.sweatCooldown <= 0) {
        this.sweatCooldown = 0.28 - this.intensity * 0.16;
        const g = this.root.getGlobalPosition();
        this.ctx.particles.emitSweat(g.x, g.y - 54 * this.root.scale.y, 1);
        if (this.intensity > 0.65) {
          this.ctx.particles.emitSpeedLines(g.x - 45 * this.root.scale.x, g.y - 24 * this.root.scale.y, -1, 1);
        }
      }
    }
  }

  protected onReset(): void {
    this.velocityTracker.reset();
    this.capeCtrl.reset();
    this.highIntensityDuration = 0;
    this.stepRepAccum = 0;
    this.buuRunner.position.set(2, -4);
  }
}
