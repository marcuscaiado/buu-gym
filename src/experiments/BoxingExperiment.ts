import gsap from 'gsap';
import { Container, Graphics, Sprite } from 'pixi.js';
import { CartoonLimb } from '../engine/animation/CartoonLimb';
import { Spring1D } from '../engine/physics/Spring';
import { BaseExperiment, type ExperimentContext } from './BaseExperiment';

interface ImpactSlash {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  progress: number;
}

export class BoxingExperiment extends BaseExperiment {
  private readonly buuBody = new Container();
  private readonly headContainer = new Container();
  private readonly antennaSprite: Sprite;
  private readonly faceSprite: Sprite;
  private readonly torsoSprite: Sprite;
  private readonly leftLeg: Sprite;
  private readonly rightLeg: Sprite;

  private readonly guardArmLimb = new CartoonLimb({ outerWidth: 23, innerWidth: 15 });
  private readonly punchArmLimb = new CartoonLimb({ outerWidth: 23, innerWidth: 15 });
  private readonly guardGlove: Sprite;
  private readonly punchGlove: Sprite;

  private readonly punchBagRig = new Container();
  private readonly springRod = new Graphics();
  private readonly punchBall: Sprite;
  private readonly impactGraphics = new Graphics();

  private readonly ballSpring = new Spring1D(0, {
    stiffness: 255,
    damping: 4.8,
    min: -96,
    max: 68,
  });
  private readonly ballSquashSpring = new Spring1D(0, {
    stiffness: 320,
    damping: 11,
    min: -0.45,
    max: 0.45,
  });

  private readonly punchAnim = {
    bodyX: 30,
    bodyY: 22,
    bodyRot: 0,
    bodyScaleX: 1,
    bodyScaleY: 1,
    punchX: -28,
    punchY: -4,
    punchScale: 1,
    guardX: 44,
    guardY: 10,
  };

  private readonly slashes: ImpactSlash[] = [];
  private comboCount = 0;

  constructor(ctx: ExperimentContext) {
    super('boxing', ctx);
    const { assets } = ctx;

    this.shadow.position.set(0, -14);
    this.shadow.scale.set(1.05, 1.1);

    const base = new Sprite(assets.get('base_circle'));
    base.anchor.set(0.5);
    base.scale.set(0.78);
    base.position.set(0, 96);
    this.stageGroup.addChild(base);

    this.buuBody.position.set(30, 22);
    this.stageGroup.addChild(this.buuBody);

    // Guard arm behind torso
    this.buuBody.addChild(this.guardArmLimb);
    this.guardGlove = new Sprite(assets.get('glove_boxing'));
    this.guardGlove.anchor.set(0.5);
    this.guardGlove.scale.set(0.26);
    this.guardGlove.position.set(this.punchAnim.guardX, this.punchAnim.guardY);
    this.buuBody.addChild(this.guardGlove);

    // Legs & boots
    this.leftLeg = new Sprite(assets.get('leg_boot'));
    this.leftLeg.anchor.set(0.5, 0.14);
    this.leftLeg.scale.set(-0.33, 0.33);
    this.leftLeg.position.set(-16, 34);
    this.buuBody.addChild(this.leftLeg);

    this.rightLeg = new Sprite(assets.get('leg_boot'));
    this.rightLeg.anchor.set(0.5, 0.14);
    this.rightLeg.scale.set(0.33, 0.33);
    this.rightLeg.position.set(16, 36);
    this.buuBody.addChild(this.rightLeg);

    // Trousers + bare torso
    const trousers = new Sprite(assets.get('trousers'));
    trousers.anchor.set(0.5, 0.3);
    trousers.scale.set(0.37);
    trousers.position.set(0, 16);
    this.buuBody.addChild(trousers);

    this.torsoSprite = new Sprite(assets.get('torso_bare'));
    this.torsoSprite.anchor.set(0.5);
    this.torsoSprite.scale.set(0.36);
    this.torsoSprite.position.set(0, -8);
    this.buuBody.addChild(this.torsoSprite);

    // Head + Face + Antenna
    this.headContainer.position.set(0, -48);
    this.buuBody.addChild(this.headContainer);

    this.antennaSprite = new Sprite(assets.get('antenna'));
    this.antennaSprite.anchor.set(0.42, 0.92);
    this.antennaSprite.scale.set(0.41);
    this.antennaSprite.position.set(-2, -32);
    this.headContainer.addChild(this.antennaSprite);

    const head = new Sprite(assets.get('head_base'));
    head.anchor.set(0.5);
    head.scale.set(0.4);
    this.headContainer.addChild(head);

    this.faceSprite = new Sprite(assets.get('face_idle'));
    this.faceSprite.anchor.set(0.5);
    this.faceSprite.scale.set(0.38);
    this.faceSprite.position.set(0, 4);
    this.headContainer.addChild(this.faceSprite);
    this.expressions = this.createExpressionController(this.faceSprite);

    // Front punching arm & oversized boxing glove
    this.buuBody.addChild(this.punchArmLimb);
    this.punchGlove = new Sprite(assets.get('glove_boxing'));
    this.punchGlove.anchor.set(0.5);
    this.punchGlove.scale.set(-0.27, 0.27);
    this.punchGlove.position.set(this.punchAnim.punchX, this.punchAnim.punchY);
    this.buuBody.addChild(this.punchGlove);

    // Purple reflex punching ball on flexible rod
    this.punchBagRig.position.set(-78, 92);
    this.stageGroup.addChild(this.punchBagRig);

    const collar = new Graphics();
    collar.ellipse(0, 0, 14, 7).fill({ color: 0x281c2a });
    this.punchBagRig.addChild(collar);

    this.punchBagRig.addChild(this.springRod);

    this.punchBall = new Sprite(assets.get('punch_ball'));
    this.punchBall.anchor.set(0.5);
    this.punchBall.scale.set(0.43);
    this.punchBall.position.set(0, -98);
    this.punchBagRig.addChild(this.punchBall);

    this.stageGroup.addChild(this.impactGraphics);

    this.drawSpringRod(0, 0);
    this.updateArms();
  }

  protected onPointerDown(): void {
    this.triggerPunch();
  }

  public triggerKeyAction(down: boolean): void {
    if (down) this.triggerPunch();
  }

  private triggerPunch(): void {
    this.killTimelines();
    this.comboCount += 1;
    this.intensity = Math.min(1, this.intensity + 0.4);

    const isHaymaker = this.comboCount % 5 === 0;
    this.fsm.setState('anticipation', true);
    this.expressions.set(isHaymaker ? 'shout' : 'effort');
    this.bellyCtrl.impulse(-2.2);
    this.antennaCtrl.impulse(5.5);

    const tl = this.trackTimeline(gsap.timeline());
    // 1. Anticipation coil (squash & wind back)
    tl.to(this.punchAnim, {
      bodyX: isHaymaker ? 48 : 40,
      bodyRot: isHaymaker ? 0.2 : 0.13,
      bodyScaleX: 1.07,
      bodyScaleY: 0.93,
      punchX: isHaymaker ? 6 : -10,
      punchY: 4,
      punchScale: 0.92,
      duration: isHaymaker ? 0.13 : 0.08,
      ease: 'power2.out',
    });

    // 2. Strike lunge
    tl.call(() => {
      this.fsm.setState('action', true);
      if (isHaymaker) this.expressions.set('shout');
    });
    tl.to(this.punchAnim, {
      bodyX: 10,
      bodyRot: -0.2,
      bodyScaleX: 0.94,
      bodyScaleY: 1.07,
      punchX: -80,
      punchY: -10,
      punchScale: isHaymaker ? 1.28 : 1.18,
      duration: 0.075,
      ease: 'power3.in',
    });

    // 3. Impact contact: elastic ball squash + white comic slashes + concentric rings + spring recoil!
    tl.call(() => {
      this.reps += 1;
      const power = isHaymaker ? 1.55 : 1 + ((this.comboCount % 3) * 0.14);
      this.ballSpring.impulse(-890 * power);
      this.ballSquashSpring.value = -0.34 * Math.min(1.2, power);
      this.bellyCtrl.impulse(3.0);
      this.antennaCtrl.impulse(-8.5);
      this.ctx.sound.playPunch(power);

      this.emitRhythmRing(-65, -8, isHaymaker ? 360 : 280, 0.72, isHaymaker ? 5.5 : 4);
      if (isHaymaker) {
        this.emitRhythmRing(-65, -8, 220, 0.5, 3);
      }
      this.spawnImpactSlashes(-78, -6);
    });

    // 4. Follow-through & retract
    tl.to(this.punchAnim, {
      bodyX: 30,
      bodyRot: 0,
      bodyScaleX: 1,
      bodyScaleY: 1,
      punchX: -28,
      punchY: -4,
      punchScale: 1,
      duration: 0.26,
      ease: 'back.out(1.7)',
    });

    tl.call(() => {
      if (isHaymaker) {
        this.expressions.set('celebrate');
        this.fsm.setState('celebration', true);
        const celeb = this.trackTimeline(gsap.timeline());
        celeb.to(this.punchAnim, {
          bodyScaleX: 1.08,
          bodyScaleY: 0.92,
          duration: 0.14,
          yoyo: true,
          repeat: 3,
          ease: 'sine.inOut',
        });
        celeb.call(() => {
          this.fsm.setState('idle', true);
          this.expressions.set('idle');
        });
      } else {
        this.fsm.setState('idle', true);
        this.expressions.set('idle');
      }
    });
  }

  private spawnImpactSlashes(x: number, y: number): void {
    const angles = [-2.5, -1.9, -1.3];
    for (const ang of angles) {
      this.slashes.push({
        active: true,
        x: x - 14 + Math.cos(ang) * 26,
        y: y + Math.sin(ang) * 26,
        angle: ang,
        progress: 0,
      });
    }
  }

  private drawSpringRod(ballX: number, squash: number): void {
    const ballY = -98 + Math.abs(ballX) * 0.17;
    const ctrlX = ballX * 0.22;
    const ctrlY = -44;

    this.springRod.clear();
    this.springRod
      .moveTo(0, 0)
      .quadraticCurveTo(ctrlX, ctrlY, ballX, ballY)
      .stroke({ color: 0x281c2a, width: 15, cap: 'round' });
    this.springRod
      .moveTo(0, 0)
      .quadraticCurveTo(ctrlX, ctrlY, ballX, ballY)
      .stroke({ color: 0xd8dce6, width: 7.5, cap: 'round' });
    this.springRod
      .moveTo(-1.5, -2)
      .quadraticCurveTo(ctrlX - 1.5, ctrlY, ballX - 1.5, ballY)
      .stroke({ color: 0xffffff, width: 2.4, alpha: 0.8, cap: 'round' });

    this.punchBall.position.set(ballX, ballY);
    this.punchBall.rotation = ballX * 0.008;
    // Elastic squash & stretch deformation on impact!
    const sx = 0.43 * (1 + squash);
    const sy = 0.43 * (1 - squash * 0.85);
    this.punchBall.scale.set(Math.max(0.24, sx), Math.max(0.24, sy));
  }

  private updateArms(): void {
    const shL = { x: -30, y: -14 };
    const wrL = { x: this.punchGlove.x + 12, y: this.punchGlove.y + 4 };
    const elL = { x: (shL.x + wrL.x) * 0.5, y: Math.max(shL.y, wrL.y) + 12 };
    this.punchArmLimb.updatePose(shL, elL, wrL);

    const shR = { x: 30, y: -14 };
    const wrR = { x: this.guardGlove.x - 10, y: this.guardGlove.y + 2 };
    const elR = { x: (shR.x + wrR.x) * 0.5 + 8, y: Math.max(shR.y, wrR.y) + 10 };
    this.guardArmLimb.updatePose(shR, elR, wrR);
  }

  protected onUpdate(dt: number): void {
    this.intensity = Math.max(0, this.intensity - dt * 0.65);

    const ballX = this.ballSpring.update(dt);
    const squash = this.ballSquashSpring.update(dt);
    this.drawSpringRod(ballX, squash);

    const idleBounce = this.fsm.state === 'idle' ? Math.abs(Math.sin(this.time * 4.2)) * 4.5 : 0;
    const guardBob = Math.sin(this.time * 4.2) * 4;

    this.buuBody.position.set(this.punchAnim.bodyX, this.punchAnim.bodyY - idleBounce);
    this.buuBody.rotation = this.punchAnim.bodyRot;
    this.buuBody.scale.set(this.punchAnim.bodyScaleX, this.punchAnim.bodyScaleY);

    this.punchGlove.position.set(this.punchAnim.punchX, this.punchAnim.punchY + guardBob * 0.4);
    this.punchGlove.scale.set(-0.27 * this.punchAnim.punchScale, 0.27 * this.punchAnim.punchScale);
    this.guardGlove.position.set(this.punchAnim.guardX, this.punchAnim.guardY - guardBob * 0.5);
    this.updateArms();

    const jiggle = this.bellyCtrl.update(dt, 1 + Math.sin(this.time * 4.2) * 0.025);
    this.torsoSprite.scale.set(0.37 * jiggle.scaleX, 0.37 * jiggle.scaleY);

    this.antennaSprite.rotation = this.antennaCtrl.update(
      dt,
      this.buuBody.x,
      this.buuBody.y - 48,
      this.time,
      0.15 + this.intensity * 0.6,
    );

    // Clean minimal white comic impact slashes (matching sketch #2)
    this.impactGraphics.clear();
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.progress += dt / 0.24;
      if (s.progress >= 1) {
        this.slashes.splice(i, 1);
        continue;
      }
      const dist = s.progress * 26;
      const len = 24 * (1 - s.progress * 0.6);
      const x0 = s.x + Math.cos(s.angle) * dist;
      const y0 = s.y + Math.sin(s.angle) * dist;
      const x1 = x0 + Math.cos(s.angle) * len;
      const y1 = y0 + Math.sin(s.angle) * len;
      this.impactGraphics
        .moveTo(x0, y0)
        .lineTo(x1, y1)
        .stroke({ color: 0xffffff, width: 4.5, alpha: 1 - s.progress, cap: 'round' });
    }
  }
}
