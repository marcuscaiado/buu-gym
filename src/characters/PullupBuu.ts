import gsap from 'gsap';
import { Container, Graphics, Sprite } from 'pixi.js';
import { solveTwoBoneIK } from '../engine/animation/JointConstraint';
import { BaseCharacter, type CharacterContext } from './BaseCharacter';

interface ArmRig {
  upper: Sprite;
  forearm: Sprite;
  glove: Sprite;
}

export class PullupBuu extends BaseCharacter {
  private readonly buuBody = new Container();
  private readonly headContainer = new Container();
  private readonly antennaSprite: Sprite;
  private readonly headSprite: Sprite;
  private readonly faceSprite: Sprite;
  private readonly torsoSprite: Sprite;
  private readonly trousersSprite: Sprite;
  private readonly leftLeg: Sprite;
  private readonly rightLeg: Sprite;

  private readonly leftArm: ArmRig;
  private readonly rightArm: ArmRig;
  private readonly barGraphic = new Graphics();

  // Animated rig parameters (owned by GSAP during reps, blended in ticker)
  private readonly anim = {
    bodyY: -12,
    bodyX: 0,
    torsoTilt: 0,
    legSwing: 0,
    bellyCompression: 1,
  };

  private readonly restY = -12;
  private readonly peakY = -60;
  private readonly barY = -98;
  private readonly handLeftX = -56;
  private readonly handRightX = 56;
  private fatigueTimer = 0;

  constructor(ctx: CharacterContext) {
    super('pullup', ctx);
    const { assets } = ctx;

    // 1. Base & purple upright posts
    const base = new Sprite(assets.get('base_rect'));
    base.anchor.set(0.5);
    base.scale.set(0.64);
    base.position.set(0, 108);
    this.stageGroup.addChild(base);

    const postLeft = new Sprite(assets.get('pullup_post'));
    postLeft.anchor.set(0.5, 1);
    postLeft.scale.set(0.8);
    postLeft.position.set(-108, 94);
    this.stageGroup.addChild(postLeft);

    const postRight = new Sprite(assets.get('pullup_post'));
    postRight.anchor.set(0.5, 1);
    postRight.scale.set(0.8);
    postRight.position.set(108, 94);
    this.stageGroup.addChild(postRight);

    // 2. Metallic silver horizontal pull-up bar
    this.barGraphic
      .roundRect(-114, this.barY - 7, 228, 14, 7)
      .fill({ color: 0xd8dce6 })
      .stroke({ color: 0x292530, width: 4 });
    this.barGraphic
      .roundRect(-104, this.barY - 4, 208, 4, 2)
      .fill({ color: 0xffffff, alpha: 0.75 });
    this.stageGroup.addChild(this.barGraphic);

    // 3. Buu Hanging Body Container
    this.buuBody.position.set(0, this.restY);
    this.stageGroup.addChild(this.buuBody);

    // Legs behind trousers
    this.leftLeg = new Sprite(assets.get('leg_boot'));
    this.leftLeg.anchor.set(0.5, 0.14);
    this.leftLeg.scale.set(-0.34, 0.34);
    this.leftLeg.position.set(-14, 42);
    this.leftLeg.rotation = -0.14;
    this.buuBody.addChild(this.leftLeg);

    this.rightLeg = new Sprite(assets.get('leg_boot'));
    this.rightLeg.anchor.set(0.5, 0.14);
    this.rightLeg.scale.set(0.34, 0.34);
    this.rightLeg.position.set(14, 40);
    this.rightLeg.rotation = 0.22;
    this.buuBody.addChild(this.rightLeg);

    // Trousers
    this.trousersSprite = new Sprite(assets.get('trousers'));
    this.trousersSprite.anchor.set(0.5, 0.3);
    this.trousersSprite.scale.set(0.37);
    this.trousersSprite.position.set(0, 22);
    this.buuBody.addChild(this.trousersSprite);

    // Torso / Belly
    this.torsoSprite = new Sprite(assets.get('torso_bare'));
    this.torsoSprite.anchor.set(0.5, 0.55);
    this.torsoSprite.scale.set(0.37);
    this.torsoSprite.position.set(0, -4);
    this.buuBody.addChild(this.torsoSprite);

    // 4. Articulated IK Arms (rendered in stageGroup so hands lock to the bar!)
    const makeArm = (): ArmRig => {
      const upper = new Sprite(assets.get('arm_upper'));
      upper.anchor.set(0.5, 0.18);
      upper.scale.set(0.33);

      const forearm = new Sprite(assets.get('arm_forearm'));
      forearm.anchor.set(0.5, 0.18);
      forearm.scale.set(0.33);

      const glove = new Sprite(assets.get('glove_grip'));
      glove.anchor.set(0.5, 0.55);
      glove.scale.set(0.24);

      this.stageGroup.addChild(upper, forearm);
      return { upper, forearm, glove };
    };

    this.leftArm = makeArm();
    this.rightArm = makeArm();

    // Re-layer buuBody & head above upper arms, and gloves in front of bar!
    this.stageGroup.setChildIndex(this.buuBody, this.stageGroup.children.length - 1);

    // Head + Face + Antenna
    this.headContainer.position.set(0, -46);
    this.buuBody.addChild(this.headContainer);

    this.antennaSprite = new Sprite(assets.get('antenna'));
    this.antennaSprite.anchor.set(0.42, 0.92);
    this.antennaSprite.scale.set(0.42);
    this.antennaSprite.position.set(-2, -32);
    this.headContainer.addChild(this.antennaSprite);

    this.headSprite = new Sprite(assets.get('head_base'));
    this.headSprite.anchor.set(0.5);
    this.headSprite.scale.set(0.4);
    this.headContainer.addChild(this.headSprite);

    this.faceSprite = new Sprite(assets.get('face_idle'));
    this.faceSprite.anchor.set(0.5);
    this.faceSprite.scale.set(0.38);
    this.faceSprite.position.set(0, 4);
    this.headContainer.addChild(this.faceSprite);

    this.expressions = this.createExpressionController(this.faceSprite);

    // Gloves sit right over the bar in front
    this.leftArm.glove.position.set(this.handLeftX, this.barY);
    this.rightArm.glove.position.set(this.handRightX, this.barY);
    this.leftArm.glove.scale.set(-0.23, 0.23);
    this.rightArm.glove.scale.set(0.23, 0.23);
    this.stageGroup.addChild(this.leftArm.glove, this.rightArm.glove);

    this.updateArmIK();
  }

  public triggerPrimaryAction(): void {
    // Allow rapid re-triggering from recovery/celebration, never stuck in exhausted
    if (this.fsm.state === 'exhausted') {
      return;
    }

    this.killTimelines();
    this.exhaustion = Math.min(1.2, this.exhaustion + 0.19);
    this.fatigueTimer = 3.2;

    if (this.exhaustion >= 1.0) {
      this.playExhaustedRefusal();
      return;
    }

    const effort = this.exhaustion;
    const isAngry = effort > 0.58;
    this.ctx.sound.playPullup(effort);

    this.fsm.setState('anticipation', true);
    this.expressions.set(isAngry ? 'shout' : 'effort');
    this.bellyCtrl.impulse(-2.2);
    this.antennaCtrl.impulse(-4.5);

    const tl = this.trackTimeline(gsap.timeline());
    // 1. Anticipation dip
    tl.to(this.anim, {
      bodyY: this.restY + 7,
      bellyCompression: 1.08,
      duration: 0.08,
      ease: 'power2.out',
    });

    // 2. Pull up toward the bar
    tl.call(() => {
      this.fsm.setState('action', true);
      if (isAngry) {
        const g = this.root.getGlobalPosition();
        this.ctx.particles.emitSweat(g.x, g.y - 55, 2);
      }
    });
    tl.to(this.anim, {
      bodyY: this.peakY,
      bellyCompression: 0.87,
      legSwing: 0.34,
      duration: 0.24 + effort * 0.09,
      ease: 'power2.out',
    });

    // 3. Peak hold & count rep
    tl.call(() => {
      this.incrementRep();
      this.bellyCtrl.impulse(2.6);
      this.antennaCtrl.impulse(5.5);
    });
    tl.to(this.anim, {
      bodyY: this.peakY + 2,
      duration: 0.12,
      ease: 'sine.inOut',
    });

    // 4. Lower back down with natural follow-through
    tl.call(() => {
      this.fsm.setState('recovery', true);
    });
    tl.to(this.anim, {
      bodyY: this.restY + 5,
      bellyCompression: 1.06,
      legSwing: -0.22,
      duration: 0.22,
      ease: 'power1.in',
    });
    tl.to(this.anim, {
      bodyY: this.restY,
      bellyCompression: 1,
      legSwing: 0,
      duration: 0.2,
      ease: 'back.out(1.7)',
    });
    tl.call(() => {
      this.fsm.setState('idle', true);
      this.expressions.set(this.exhaustion > 0.45 ? 'desperate' : 'idle');
    });
  }

  private playExhaustedRefusal(): void {
    this.fsm.setState('exhausted', true);
    this.expressions.set('exhausted');
    const g = this.root.getGlobalPosition();
    this.ctx.particles.emitAnger(g.x + 36 * this.root.scale.x, g.y - 84 * this.root.scale.y);
    this.ctx.particles.emitSweat(g.x, g.y - 55, 4);

    const tl = this.trackTimeline(gsap.timeline());
    tl.to(this.anim, {
      bodyY: this.restY + 6,
      bellyCompression: 1.08,
      duration: 0.2,
      ease: 'power2.out',
    });
    // Comedic head-shake refusal
    tl.to(this.anim, {
      torsoTilt: -0.1,
      duration: 0.1,
      yoyo: true,
      repeat: 5,
      ease: 'sine.inOut',
    });
    tl.call(() => {
      // Unexpected determination burst!
      this.expressions.set('shout');
      this.bellyCtrl.impulse(3.2);
      this.ctx.particles.emitSparkles(g.x, g.y - 60, 4);
    });
    tl.to(this.anim, {
      bodyY: this.restY,
      torsoTilt: 0,
      bellyCompression: 1,
      duration: 0.28,
      ease: 'back.out(2)',
    });
    tl.call(() => {
      this.exhaustion = 0.25;
      this.fsm.setState('idle', true);
      this.expressions.set('idle');
    });
  }

  protected onUpdate(dt: number): void {
    if (this.fatigueTimer > 0) {
      this.fatigueTimer -= dt;
    } else {
      this.exhaustion = Math.max(0, this.exhaustion - dt * 0.24);
      if (this.fsm.state === 'idle' && this.exhaustion < 0.25 && this.expressions.expression !== 'idle') {
        this.expressions.set('idle');
      }
    }

    this.intensity = Math.min(1, this.exhaustion);

    // Idle pendulum sway & breathing
    const idleSwayX = this.fsm.state === 'idle' ? Math.sin(this.time * 1.9) * 3.5 : 0;
    const idleBobY = this.fsm.state === 'idle' ? Math.sin(this.time * 2.4) * 2.2 : 0;
    const glanceX = Math.max(-5, Math.min(5, this.pointerLocalX * 0.025));

    this.buuBody.position.set(this.anim.bodyX + idleSwayX, this.anim.bodyY + idleBobY);
    this.buuBody.rotation = this.anim.torsoTilt + idleSwayX * 0.008;

    // Independent leg dangle
    this.leftLeg.rotation = -0.12 + Math.sin(this.time * 2.3) * 0.12 + this.anim.legSwing;
    this.rightLeg.rotation = 0.22 + Math.sin(this.time * 2.3 + 1.1) * 0.13 - this.anim.legSwing * 0.85;

    // Belly jiggle
    const jiggle = this.bellyCtrl.update(dt, this.anim.bellyCompression);
    this.torsoSprite.scale.set(0.37 * jiggle.scaleX, 0.37 * jiggle.scaleY);

    // Head subtle pointer glance + antenna inertia
    this.headContainer.x = glanceX * 0.6;
    const headWorldY = this.buuBody.y + this.headContainer.y;
    const antRot = this.antennaCtrl.update(
      dt,
      this.buuBody.x + this.headContainer.x,
      headWorldY,
      this.time,
      this.intensity,
    );
    this.antennaSprite.rotation = antRot;

    this.updateArmIK();
  }

  private updateArmIK(): void {
    const leftShoulder = {
      x: this.buuBody.x - 32,
      y: this.buuBody.y - 22,
    };
    const rightShoulder = {
      x: this.buuBody.x + 32,
      y: this.buuBody.y - 22,
    };

    const len = 34;
    const ikL = solveTwoBoneIK(leftShoulder, { x: this.handLeftX, y: this.barY + 2 }, len, len, 1);
    const ikR = solveTwoBoneIK(rightShoulder, { x: this.handRightX, y: this.barY + 2 }, len, len, -1);

    this.leftArm.upper.position.set(leftShoulder.x, leftShoulder.y);
    this.leftArm.upper.rotation = ikL.upperAngle - Math.PI / 2;
    this.leftArm.forearm.position.set(ikL.elbow.x, ikL.elbow.y);
    this.leftArm.forearm.rotation = ikL.forearmAngle - Math.PI / 2;

    this.rightArm.upper.position.set(rightShoulder.x, rightShoulder.y);
    this.rightArm.upper.rotation = ikR.upperAngle - Math.PI / 2;
    this.rightArm.forearm.position.set(ikR.elbow.x, ikR.elbow.y);
    this.rightArm.forearm.rotation = ikR.forearmAngle - Math.PI / 2;
  }

  protected onReset(): void {
    this.anim.bodyY = this.restY;
    this.anim.bodyX = 0;
    this.anim.torsoTilt = 0;
    this.anim.legSwing = 0;
    this.anim.bellyCompression = 1;
    this.fatigueTimer = 0;
    this.buuBody.position.set(0, this.restY);
    this.buuBody.rotation = 0;
    this.updateArmIK();
  }
}
