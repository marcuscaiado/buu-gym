import gsap from 'gsap';
import { Container, Graphics, Sprite } from 'pixi.js';
import { Spring1D } from '../engine/physics/Spring';
import { BaseCharacter, type CharacterContext } from './BaseCharacter';

export class BoxingBuu extends BaseCharacter {
  private readonly buuBody = new Container();
  private readonly headContainer = new Container();
  private readonly antennaSprite: Sprite;
  private readonly faceSprite: Sprite;
  private readonly torsoSprite: Sprite;
  private readonly leftLeg: Sprite;
  private readonly rightLeg: Sprite;

  private readonly guardArm = new Container();
  private readonly punchArm = new Container();
  private readonly guardGlove: Sprite;
  private readonly punchGlove: Sprite;

  private readonly punchBagRig = new Container();
  private readonly springRod = new Graphics();
  private readonly punchBall: Sprite;

  private readonly ballSpring = new Spring1D(0, {
    stiffness: 260,
    damping: 5.2,
    min: -90,
    max: 65,
  });

  private readonly punchAnim = {
    bodyX: 28,
    bodyRot: 0,
    punchX: -18,
    punchY: -4,
    punchScale: 1,
    guardX: 34,
    guardY: 2,
  };

  private comboCount = 0;

  constructor(ctx: CharacterContext) {
    super('boxing', ctx);
    const { assets } = ctx;

    // 1. Circular black figurine base
    const base = new Sprite(assets.get('base_circle'));
    base.anchor.set(0.5);
    base.scale.set(0.78);
    base.position.set(0, 96);
    this.stageGroup.addChild(base);

    // 2. Standing Fat Majin Buu on right-center of base
    this.buuBody.position.set(28, 22);
    this.stageGroup.addChild(this.buuBody);

    // Guard (back) arm + oversized boxing glove
    this.guardArm.position.set(34, 2);
    const guardArmPink = new Sprite(assets.get('arm_forearm'));
    guardArmPink.anchor.set(0.5, 0.2);
    guardArmPink.scale.set(0.28);
    guardArmPink.rotation = -0.7;
    this.guardArm.addChild(guardArmPink);

    this.guardGlove = new Sprite(assets.get('glove_boxing'));
    this.guardGlove.anchor.set(0.5);
    this.guardGlove.scale.set(0.26);
    this.guardGlove.position.set(16, 12);
    this.guardArm.addChild(this.guardGlove);
    this.buuBody.addChild(this.guardArm);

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

    // Baggy white trousers
    const trousers = new Sprite(assets.get('trousers'));
    trousers.anchor.set(0.5, 0.3);
    trousers.scale.set(0.37);
    trousers.position.set(0, 18);
    this.buuBody.addChild(trousers);

    // Torso / Belly
    this.torsoSprite = new Sprite(assets.get('torso_bare'));
    this.torsoSprite.anchor.set(0.5);
    this.torsoSprite.scale.set(0.37);
    this.torsoSprite.position.set(0, -6);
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

    // Punching (front/left) arm + oversized boxing glove
    this.punchArm.position.set(-24, -4);
    const punchArmPink = new Sprite(assets.get('arm_forearm'));
    punchArmPink.anchor.set(0.5, 0.2);
    punchArmPink.scale.set(0.28);
    punchArmPink.rotation = 1.25;
    this.punchArm.addChild(punchArmPink);

    this.punchGlove = new Sprite(assets.get('glove_boxing'));
    this.punchGlove.anchor.set(0.5);
    this.punchGlove.scale.set(-0.27, 0.27);
    this.punchGlove.position.set(-22, 2);
    this.punchArm.addChild(this.punchGlove);
    this.buuBody.addChild(this.punchArm);

    // 3. Purple reflex punching ball + flexible silver spring rod at left of base
    this.punchBagRig.position.set(-68, 92);
    this.stageGroup.addChild(this.punchBagRig);

    const collar = new Graphics();
    collar.ellipse(0, 0, 14, 7).fill({ color: 0x18151d }).stroke({ color: 0x292530, width: 2 });
    this.punchBagRig.addChild(collar);

    this.punchBagRig.addChild(this.springRod);

    this.punchBall = new Sprite(assets.get('punch_ball'));
    this.punchBall.anchor.set(0.5);
    this.punchBall.scale.set(0.42);
    this.punchBall.position.set(0, -98);
    this.punchBagRig.addChild(this.punchBall);

    this.drawSpringRod(0);
  }

  public triggerPrimaryAction(): void {
    this.killTimelines();
    this.comboCount += 1;
    this.intensity = Math.min(1, this.intensity + 0.35);

    this.fsm.setState('anticipation', true);
    this.expressions.set('shout');
    this.bellyCtrl.impulse(-2.0);
    this.antennaCtrl.impulse(5.0);

    const tl = this.trackTimeline(gsap.timeline());
    // 1. Anticipation wind-up (pull back right & coil torso)
    tl.to(this.punchAnim, {
      bodyX: 38,
      bodyRot: 0.14,
      punchX: -8,
      punchY: -2,
      punchScale: 0.94,
      duration: 0.08,
      ease: 'power2.out',
    });

    // 2. Strike toward punching ball!
    tl.call(() => {
      this.fsm.setState('action', true);
    });
    tl.to(this.punchAnim, {
      bodyX: 10,
      bodyRot: -0.18,
      punchX: -54,
      punchY: -12,
      punchScale: 1.18,
      duration: 0.075,
      ease: 'power3.in',
    });

    // 3. Visible glove-to-ball contact & spring impulse!
    tl.call(() => {
      this.incrementRep();
      const power = 1 + Math.min(0.6, (this.comboCount % 4) * 0.15);
      this.ballSpring.impulse(-880 * power);
      this.bellyCtrl.impulse(2.8);
      this.antennaCtrl.impulse(-7.5);
      this.ctx.sound.playPunch(power);

      const g = this.punchBagRig.toGlobal({ x: this.ballSpring.value, y: -98 });
      this.ctx.particles.emitImpactStars(g.x, g.y, 5);
      this.ctx.particles.emitSpeedLines(g.x + 28, g.y, -1, 2);
    });

    // 4. Follow-through & retract
    tl.to(this.punchAnim, {
      bodyX: 28,
      bodyRot: 0,
      punchX: -22,
      punchY: -4,
      punchScale: 1,
      duration: 0.24,
      ease: 'back.out(1.6)',
    });

    tl.call(() => {
      this.fsm.setState('idle', true);
      if (this.comboCount % 6 === 0) {
        this.triggerCelebration(1.1);
      } else {
        this.expressions.set('idle');
      }
    });
  }

  private drawSpringRod(ballX: number): void {
    const ballY = -98 + Math.abs(ballX) * 0.18;
    const ctrlX = ballX * 0.22;
    const ctrlY = -44;

    this.springRod.clear();
    // Dark outline
    this.springRod
      .moveTo(0, 0)
      .quadraticCurveTo(ctrlX, ctrlY, ballX, ballY)
      .stroke({ color: 0x292530, width: 14, cap: 'round' });
    // Silver metallic shaft
    this.springRod
      .moveTo(0, 0)
      .quadraticCurveTo(ctrlX, ctrlY, ballX, ballY)
      .stroke({ color: 0xd8dce6, width: 7, cap: 'round' });
    // Specular highlight
    this.springRod
      .moveTo(-1.5, -2)
      .quadraticCurveTo(ctrlX - 1.5, ctrlY, ballX - 1.5, ballY)
      .stroke({ color: 0xffffff, width: 2.2, alpha: 0.78, cap: 'round' });

    this.punchBall.position.set(ballX, ballY);
    this.punchBall.rotation = ballX * 0.008;
  }

  protected onUpdate(dt: number): void {
    this.intensity = Math.max(0, this.intensity - dt * 0.65);

    // Damped spring simulation for punching ball
    const ballX = this.ballSpring.update(dt);
    this.drawSpringRod(ballX);

    // Rhythmic boxer bounce in idle
    const idleBounce = this.fsm.state === 'idle' ? Math.abs(Math.sin(this.time * 4.2)) * 4.5 : 0;
    const guardBob = Math.sin(this.time * 4.2) * 4;

    this.buuBody.position.set(this.punchAnim.bodyX, 22 - idleBounce);
    this.buuBody.rotation = this.punchAnim.bodyRot;

    this.punchArm.position.set(this.punchAnim.punchX, this.punchAnim.punchY + guardBob * 0.4);
    this.punchArm.scale.set(this.punchAnim.punchScale);
    this.guardArm.position.set(this.punchAnim.guardX, this.punchAnim.guardY - guardBob * 0.5);

    // Belly jiggle
    const jiggle = this.bellyCtrl.update(dt, 1 + Math.sin(this.time * 4.2) * 0.025);
    this.torsoSprite.scale.set(0.37 * jiggle.scaleX, 0.37 * jiggle.scaleY);

    // Antenna inertia
    this.antennaSprite.rotation = this.antennaCtrl.update(
      dt,
      this.buuBody.x,
      this.buuBody.y - 48,
      this.time,
      0.15 + this.intensity * 0.6,
    );
  }

  protected onReset(): void {
    this.comboCount = 0;
    this.ballSpring.reset(0);
    this.punchAnim.bodyX = 28;
    this.punchAnim.bodyRot = 0;
    this.punchAnim.punchX = -22;
    this.punchAnim.punchY = -4;
    this.punchAnim.punchScale = 1;
    this.drawSpringRod(0);
  }
}
