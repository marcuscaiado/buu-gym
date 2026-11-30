import gsap from 'gsap';
import { Container, Graphics, Sprite } from 'pixi.js';
import { CartoonLimb } from '../engine/animation/CartoonLimb';
import { solveTwoBoneIK } from '../engine/animation/JointConstraint';
import { BaseExperiment, type ExperimentContext } from './BaseExperiment';

export class PullupExperiment extends BaseExperiment {
  private readonly buuBody = new Container();
  private readonly headContainer = new Container();
  private readonly antennaSprite: Sprite;
  private readonly faceSprite: Sprite;
  private readonly bodySprite: Sprite;
  private readonly leftShoe: Sprite;
  private readonly rightShoe: Sprite;

  private readonly leftArmLimb = new CartoonLimb({ outerWidth: 26, innerWidth: 16.5 });
  private readonly rightArmLimb = new CartoonLimb({ outerWidth: 26, innerWidth: 16.5 });
  private readonly leftMitten: Sprite;
  private readonly rightMitten: Sprite;

  private readonly anim = {
    bodyY: 16,
    bodyX: 0,
    torsoTilt: 0,
    legKick: 0,
    bellyCompression: 1,
  };

  private readonly restY = 16;
  private readonly peakY = -42;
  private readonly barY = -98;
  private readonly handLeftX = -62;
  private readonly handRightX = 62;

  private isDragging = false;
  private dragStartLocalY = 0;
  private dragStartBodyY = 16;
  private draggedPeak = false;
  private grabVoiced = false;
  private fatigueTimer = 0;

  constructor(ctx: ExperimentContext) {
    super('pullup', ctx);
    const { assets } = ctx;

    this.shadow.position.set(0, -14);
    this.shadow.scale.set(1.0, 0.9);

    // Clean flat-kawaii pull-up rack (no dark base slab!)
    const rack = new Graphics();
    // Left & right purple upright posts
    rack
      .roundRect(-114, -110, 22, 212, 11)
      .fill({ color: 0x9d85d3 })
      .stroke({ color: 0x3a2e3d, width: 5 });
    rack
      .roundRect(92, -110, 22, 212, 11)
      .fill({ color: 0x9d85d3 })
      .stroke({ color: 0x3a2e3d, width: 5 });
    // Horizontal silver bar
    rack
      .roundRect(-118, this.barY - 7, 236, 14, 7)
      .fill({ color: 0xe8ebf2 })
      .stroke({ color: 0x3a2e3d, width: 5 });
    this.stageGroup.addChild(rack);

    // Continuous IK arms behind character
    this.stageGroup.addChild(this.leftArmLimb, this.rightArmLimb);

    // Hanging Buu container
    this.buuBody.position.set(0, this.restY);
    this.stageGroup.addChild(this.buuBody);

    // Cute dangling pill shoes cleanly below unified pants
    this.leftShoe = new Sprite(assets.get('shoe'));
    this.leftShoe.anchor.set(0.5);
    this.leftShoe.scale.set(0.46);
    this.leftShoe.position.set(-22, 72);
    this.buuBody.addChild(this.leftShoe);

    this.rightShoe = new Sprite(assets.get('shoe'));
    this.rightShoe.anchor.set(0.5);
    this.rightShoe.scale.set(0.46);
    this.rightShoe.position.set(22, 72);
    this.buuBody.addChild(this.rightShoe);

    // Unified gap-free belly + white pants
    this.bodySprite = new Sprite(assets.get('body_pants'));
    this.bodySprite.anchor.set(0.5);
    this.bodySprite.scale.set(0.62);
    this.bodySprite.position.set(0, 14);
    this.buuBody.addChild(this.bodySprite);

    // Head + Face + Antenna
    this.headContainer.position.set(0, -38);
    this.buuBody.addChild(this.headContainer);

    this.antennaSprite = new Sprite(assets.get('antenna'));
    this.antennaSprite.anchor.set(0.42, 0.9);
    this.antennaSprite.scale.set(0.56);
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

    // Round yellow mittens locked onto the horizontal bar
    this.leftMitten = new Sprite(assets.get('mitten'));
    this.leftMitten.anchor.set(0.5);
    this.leftMitten.scale.set(0.44);
    this.leftMitten.position.set(this.handLeftX, this.barY);

    this.rightMitten = new Sprite(assets.get('mitten'));
    this.rightMitten.anchor.set(0.5);
    this.rightMitten.scale.set(0.44);
    this.rightMitten.position.set(this.handRightX, this.barY);

    this.stageGroup.addChild(this.leftMitten, this.rightMitten);
    this.updateArmIK();
  }

  protected onPointerDown(_localX: number, localY: number): void {
    if (this.fsm.state === 'exhausted') return;
    this.killTimelines();
    this.isDragging = true;
    this.dragStartLocalY = localY;
    this.dragStartBodyY = this.anim.bodyY;
    this.draggedPeak = false;
    this.grabVoiced = false;
  }

  protected override onPointerMove(_localX: number, localY: number): void {
    if (!this.isDragging) return;
    const dy = localY - this.dragStartLocalY;
    const nextY = Math.max(this.peakY - 4, Math.min(this.restY + 10, this.dragStartBodyY + dy));
    this.anim.bodyY = nextY;
    const progress = (this.restY - nextY) / (this.restY - this.peakY);
    this.anim.bellyCompression = 1 - Math.max(0, progress) * 0.13;
    this.anim.legKick = Math.max(0, progress) * 0.35;

    if (progress > 0.25) {
      if (!this.grabVoiced) {
        this.grabVoiced = true;
        this.ctx.voice.say('pullup.grab');
      }
      this.fsm.setState('effort', true);
      this.expressions.set(this.exhaustion > 0.5 ? 'shout' : 'effort');
    }
    if (progress > 0.85 && !this.draggedPeak) {
      this.draggedPeak = true;
      this.reps += 1;
      this.exhaustion = Math.min(1.15, this.exhaustion + 0.18);
      this.fatigueTimer = 3.2;
      this.ctx.sound.playPullup(this.exhaustion);
      this.sayRep();
      this.emitRhythmRing(0, -40, 290, 0.68, 4.5);
      this.bellyCtrl.impulse(2.6);
      this.antennaCtrl.impulse(6);
    }
  }

  protected override onPointerUp(): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    if (!this.draggedPeak && Math.abs(this.anim.bodyY - this.dragStartBodyY) < 10) {
      this.triggerPullupRep();
    } else {
      this.releaseToRest();
    }
  }

  public triggerKeyAction(down: boolean): void {
    if (down) this.triggerPullupRep();
  }

  private triggerPullupRep(): void {
    if (this.fsm.state === 'exhausted') return;
    this.killTimelines();
    this.exhaustion = Math.min(1.2, this.exhaustion + 0.19);
    this.fatigueTimer = 3.2;

    if (this.exhaustion >= 1.0) {
      this.playExhaustedRefusal();
      return;
    }

    const effort = this.exhaustion;
    this.ctx.sound.playPullup(effort);
    this.fsm.setState('anticipation', true);
    this.expressions.set(effort > 0.55 ? 'shout' : 'effort');
    this.bellyCtrl.impulse(-2.2);
    this.antennaCtrl.impulse(-4.5);

    const tl = this.trackTimeline(gsap.timeline());
    tl.to(this.anim, {
      bodyY: this.restY + 7,
      bellyCompression: 1.08,
      duration: 0.08,
      ease: 'power2.out',
    });
    tl.call(() => this.fsm.setState('action', true));
    tl.to(this.anim, {
      bodyY: this.peakY,
      bellyCompression: 0.87,
      legKick: 0.36,
      duration: 0.24 + effort * 0.08,
      ease: 'power2.out',
    });
    tl.call(() => {
      this.reps += 1;
      this.sayRep();
      this.emitRhythmRing(0, -40, 300, 0.68, 4.5);
      this.bellyCtrl.impulse(2.8);
      this.antennaCtrl.impulse(6.0);
    });
    tl.to(this.anim, { bodyY: this.peakY + 2, duration: 0.12, ease: 'sine.inOut' });
    tl.call(() => this.fsm.setState('recovery', true));
    tl.to(this.anim, {
      bodyY: this.restY + 6,
      bellyCompression: 1.06,
      legKick: -0.22,
      duration: 0.22,
      ease: 'power1.in',
    });
    tl.to(this.anim, {
      bodyY: this.restY,
      bellyCompression: 1,
      legKick: 0,
      duration: 0.2,
      ease: 'back.out(1.7)',
    });
    tl.call(() => {
      this.fsm.setState('idle', true);
      this.expressions.set(this.exhaustion > 0.45 ? 'desperate' : 'idle');
    });
  }

  private releaseToRest(): void {
    const tl = this.trackTimeline(gsap.timeline());
    this.fsm.setState('recovery', true);
    tl.to(this.anim, {
      bodyY: this.restY,
      bellyCompression: 1,
      legKick: 0,
      duration: 0.28,
      ease: 'back.out(1.8)',
    });
    tl.call(() => {
      if (this.exhaustion >= 1.0) {
        this.playExhaustedRefusal();
      } else {
        this.fsm.setState('idle', true);
        this.expressions.set(this.exhaustion > 0.45 ? 'desperate' : 'idle');
      }
    });
  }

  private sayRep(): void {
    this.ctx.voice.say(this.exhaustion > 0.5 ? 'pullup.rep_hard' : 'pullup.rep');
  }

  private playExhaustedRefusal(): void {
    this.ctx.voice.say('pullup.refuse');
    this.fsm.setState('exhausted', true);
    this.expressions.set('exhausted');
    this.emitRhythmRing(0, 0, 340, 0.8, 5);

    const tl = this.trackTimeline(gsap.timeline());
    tl.to(this.anim, { bodyY: this.restY + 6, bellyCompression: 1.08, duration: 0.2 });
    tl.to(this.anim, { torsoTilt: -0.1, duration: 0.1, yoyo: true, repeat: 5, ease: 'sine.inOut' });
    tl.call(() => {
      this.expressions.set('shout');
      this.bellyCtrl.impulse(3.2);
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
      this.ctx.voice.say('pullup.recover');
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

    const idleSwayX = this.fsm.state === 'idle' && !this.isDragging ? Math.sin(this.time * 1.9) * 3 : 0;
    const idleBobY = this.fsm.state === 'idle' && !this.isDragging ? Math.sin(this.time * 2.4) * 2 : 0;

    this.buuBody.position.set(this.anim.bodyX + idleSwayX, this.anim.bodyY + idleBobY);
    this.buuBody.rotation = this.anim.torsoTilt + idleSwayX * 0.008;

    this.leftShoe.rotation = -0.1 + Math.sin(this.time * 2.6) * 0.12 + this.anim.legKick;
    this.rightShoe.rotation = 0.1 - Math.sin(this.time * 2.6) * 0.12 - this.anim.legKick;

    const jiggle = this.bellyCtrl.update(dt, this.anim.bellyCompression);
    this.bodySprite.scale.set(0.62 * jiggle.scaleX, 0.62 * jiggle.scaleY);

    this.antennaSprite.rotation = this.antennaCtrl.update(
      dt,
      this.buuBody.x,
      this.buuBody.y + this.headContainer.y,
      this.time,
      this.intensity,
    );

    this.updateArmIK();
  }

  private updateArmIK(): void {
    const leftShoulder = { x: this.buuBody.x - 42, y: this.buuBody.y - 6 };
    const rightShoulder = { x: this.buuBody.x + 42, y: this.buuBody.y - 6 };
    const wristL = { x: this.handLeftX, y: this.barY + 4 };
    const wristR = { x: this.handRightX, y: this.barY + 4 };

    const len = 52;
    const ikL = solveTwoBoneIK(leftShoulder, wristL, len, len, -1);
    const ikR = solveTwoBoneIK(rightShoulder, wristR, len, len, 1);

    this.leftArmLimb.updatePose(leftShoulder, ikL.elbow, ikL.hand);
    this.rightArmLimb.updatePose(rightShoulder, ikR.elbow, ikR.hand);
  }
}
