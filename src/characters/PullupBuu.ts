import gsap from 'gsap';
import { Container, Graphics, Sprite } from 'pixi.js';
import { CartoonLimb } from '../engine/animation/CartoonLimb';
import { solveTwoBoneIK } from '../engine/animation/JointConstraint';
import { BaseCharacter, type CharacterContext } from './BaseCharacter';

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

  private readonly leftArmLimb = new CartoonLimb({ outerWidth: 25, innerWidth: 16 });
  private readonly rightArmLimb = new CartoonLimb({ outerWidth: 25, innerWidth: 16 });
  private readonly leftGlove: Sprite;
  private readonly rightGlove: Sprite;
  private readonly barGraphic = new Graphics();

  private readonly anim = {
    bodyY: 4,
    bodyX: 0,
    torsoTilt: 0,
    legSwing: 0,
    bellyCompression: 1,
  };

  private readonly restY = 4;
  private readonly peakY = -48;
  private readonly barY = -104;
  private readonly handLeftX = -62;
  private readonly handRightX = 62;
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

    // 3. Seamless continuous IK arms behind shoulders
    this.stageGroup.addChild(this.leftArmLimb, this.rightArmLimb);

    // 4. Buu Hanging Body Container
    this.buuBody.position.set(0, this.restY);
    this.stageGroup.addChild(this.buuBody);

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

    this.trousersSprite = new Sprite(assets.get('trousers'));
    this.trousersSprite.anchor.set(0.5, 0.3);
    this.trousersSprite.scale.set(0.37);
    this.trousersSprite.position.set(0, 22);
    this.buuBody.addChild(this.trousersSprite);

    this.torsoSprite = new Sprite(assets.get('torso_bare'));
    this.torsoSprite.anchor.set(0.5, 0.55);
    this.torsoSprite.scale.set(0.37);
    this.torsoSprite.position.set(0, -4);
    this.buuBody.addChild(this.torsoSprite);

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

    // 5. Gripping yellow gloves locked over the horizontal bar
    this.leftGlove = new Sprite(assets.get('glove_grip'));
    this.leftGlove.anchor.set(0.5, 0.55);
    this.leftGlove.scale.set(-0.23, 0.23);
    this.leftGlove.position.set(this.handLeftX, this.barY);

    this.rightGlove = new Sprite(assets.get('glove_grip'));
    this.rightGlove.anchor.set(0.5, 0.55);
    this.rightGlove.scale.set(0.23, 0.23);
    this.rightGlove.position.set(this.handRightX, this.barY);

    this.stageGroup.addChild(this.leftGlove, this.rightGlove);
    this.updateArmIK();
  }

  public triggerPrimaryAction(): void {
    if (this.fsm.state === 'exhausted') return;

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
    tl.to(this.anim, {
      bodyY: this.restY + 7,
      bellyCompression: 1.08,
      duration: 0.08,
      ease: 'power2.out',
    });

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

    tl.call(() => {
      this.incrementRep();
      this.ctx.onKineticPulse?.('pullup', 0.7 + effort * 0.5, 'normal');
      this.bellyCtrl.impulse(2.6);
      this.antennaCtrl.impulse(5.5);
    });
    tl.to(this.anim, {
      bodyY: this.peakY + 2,
      duration: 0.12,
      ease: 'sine.inOut',
    });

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
    this.ctx.onKineticPulse?.('pullup', 1.2, 'exhausted');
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
    tl.to(this.anim, {
      torsoTilt: -0.1,
      duration: 0.1,
      yoyo: true,
      repeat: 5,
      ease: 'sine.inOut',
    });
    tl.call(() => {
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

    const idleSwayX = this.fsm.state === 'idle' ? Math.sin(this.time * 1.9) * 3.5 : 0;
    const idleBobY = this.fsm.state === 'idle' ? Math.sin(this.time * 2.4) * 2.2 : 0;
    const glanceX = Math.max(-5, Math.min(5, this.pointerLocalX * 0.025));

    this.buuBody.position.set(this.anim.bodyX + idleSwayX, this.anim.bodyY + idleBobY);
    this.buuBody.rotation = this.anim.torsoTilt + idleSwayX * 0.008;

    this.leftLeg.rotation = -0.12 + Math.sin(this.time * 2.3) * 0.12 + this.anim.legSwing;
    this.rightLeg.rotation = 0.22 + Math.sin(this.time * 2.3 + 1.1) * 0.13 - this.anim.legSwing * 0.85;

    const jiggle = this.bellyCtrl.update(dt, this.anim.bellyCompression);
    this.torsoSprite.scale.set(0.37 * jiggle.scaleX, 0.37 * jiggle.scaleY);

    this.headContainer.x = glanceX * 0.6;
    const headWorldY = this.buuBody.y + this.headContainer.y;
    this.antennaSprite.rotation = this.antennaCtrl.update(
      dt,
      this.buuBody.x + this.headContainer.x,
      headWorldY,
      this.time,
      this.intensity,
    );

    this.updateArmIK();
  }

  private updateArmIK(): void {
    const leftShoulder = { x: this.buuBody.x - 35, y: this.buuBody.y - 20 };
    const rightShoulder = { x: this.buuBody.x + 35, y: this.buuBody.y - 20 };
    const wristL = { x: this.handLeftX, y: this.barY + 6 };
    const wristR = { x: this.handRightX, y: this.barY + 6 };

    const len = 46;
    const ikL = solveTwoBoneIK(leftShoulder, wristL, len, len, -1);
    const ikR = solveTwoBoneIK(rightShoulder, wristR, len, len, 1);

    this.leftArmLimb.updatePose(leftShoulder, ikL.elbow, ikL.hand);
    this.rightArmLimb.updatePose(rightShoulder, ikR.elbow, ikR.hand);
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
