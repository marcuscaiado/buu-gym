import gsap from 'gsap';
import { Container, Graphics, Sprite } from 'pixi.js';
import { Spring1D } from '../engine/physics/Spring';
import { BaseExperiment, type ExperimentContext } from './BaseExperiment';

interface ImpactSlash {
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
  private readonly bodySprite: Sprite;
  private readonly leftShoe: Sprite;
  private readonly rightShoe: Sprite;
  private readonly guardGlove: Sprite;
  private readonly punchGlove: Sprite;

  private readonly punchBagRig = new Container();
  private readonly springRod = new Graphics();
  private readonly punchBall: Sprite;
  private readonly impactGraphics = new Graphics();

  // Ball springs to the right (+X) when punched from the left, matching sketch #2!
  private readonly ballSpring = new Spring1D(0, {
    stiffness: 250,
    damping: 4.8,
    min: -64,
    max: 96,
  });
  private readonly ballSquashSpring = new Spring1D(0, {
    stiffness: 320,
    damping: 11,
    min: -0.45,
    max: 0.45,
  });

  private readonly punchAnim = {
    bodyX: -28,
    bodyY: 16,
    bodyRot: 0,
    bodyScaleX: 1,
    bodyScaleY: 1,
    punchX: 46,
    punchY: 2,
    punchScale: 1,
    guardX: -52,
    guardY: 12,
  };

  private readonly slashes: ImpactSlash[] = [];
  private comboCount = 0;

  constructor(ctx: ExperimentContext) {
    super('boxing', ctx);
    const { assets } = ctx;

    this.shadow.position.set(14, -20);
    this.shadow.scale.set(1.15, 0.95);

    this.buuBody.position.set(this.punchAnim.bodyX, this.punchAnim.bodyY);
    this.stageGroup.addChild(this.buuBody);

    // Cute pill shoes grounded cleanly under pants
    this.leftShoe = new Sprite(assets.get('shoe'));
    this.leftShoe.anchor.set(0.5);
    this.leftShoe.scale.set(0.48);
    this.leftShoe.position.set(-22, 74);
    this.buuBody.addChild(this.leftShoe);

    this.rightShoe = new Sprite(assets.get('shoe'));
    this.rightShoe.anchor.set(0.5);
    this.rightShoe.scale.set(0.48);
    this.rightShoe.position.set(22, 74);
    this.buuBody.addChild(this.rightShoe);

    // Unified gap-free belly + white pants
    this.bodySprite = new Sprite(assets.get('body_pants'));
    this.bodySprite.anchor.set(0.5);
    this.bodySprite.scale.set(0.64);
    this.bodySprite.position.set(0, 14);
    this.buuBody.addChild(this.bodySprite);

    // Guard glove on left hip/side
    this.guardGlove = new Sprite(assets.get('boxing_glove'));
    this.guardGlove.anchor.set(0.5);
    this.guardGlove.scale.set(-0.44, 0.44);
    this.guardGlove.position.set(this.punchAnim.guardX, this.punchAnim.guardY);
    this.buuBody.addChild(this.guardGlove);

    // Head + Face + Antenna
    this.headContainer.position.set(0, -40);
    this.buuBody.addChild(this.headContainer);

    this.antennaSprite = new Sprite(assets.get('antenna'));
    this.antennaSprite.anchor.set(0.42, 0.9);
    this.antennaSprite.scale.set(0.58);
    this.antennaSprite.position.set(0, -34);
    this.headContainer.addChild(this.antennaSprite);

    const head = new Sprite(assets.get('head_base'));
    head.anchor.set(0.5);
    head.scale.set(0.56);
    this.headContainer.addChild(head);

    this.faceSprite = new Sprite(assets.get('face_idle'));
    this.faceSprite.anchor.set(0.5);
    this.faceSprite.scale.set(0.54);
    this.faceSprite.position.set(0, 4);
    this.headContainer.addChild(this.faceSprite);
    this.expressions = this.createExpressionController(this.faceSprite);

    // Front punching boxing glove on right side facing the purple ball
    this.punchGlove = new Sprite(assets.get('boxing_glove'));
    this.punchGlove.anchor.set(0.5);
    this.punchGlove.scale.set(0.46);
    this.punchGlove.position.set(this.punchAnim.punchX, this.punchAnim.punchY);
    this.buuBody.addChild(this.punchGlove);

    // Purple reflex punching ball on flexible rod at right (matches sketch #2!)
    this.punchBagRig.position.set(82, 92);
    this.stageGroup.addChild(this.punchBagRig);

    this.punchBagRig.addChild(this.springRod);

    this.punchBall = new Sprite(assets.get('punch_ball'));
    this.punchBall.anchor.set(0.5);
    this.punchBall.scale.set(0.56);
    this.punchBall.position.set(0, -104);
    this.punchBagRig.addChild(this.punchBall);

    this.stageGroup.addChild(this.impactGraphics);
    this.drawSpringRod(0, 0);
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
    if (isHaymaker) this.ctx.voice.say('boxing.haymaker');
    this.bellyCtrl.impulse(-2.0);
    this.antennaCtrl.impulse(-5.5);

    const tl = this.trackTimeline(gsap.timeline());
    // 1. Anticipation coil (pull left & squash)
    tl.to(this.punchAnim, {
      bodyX: isHaymaker ? -46 : -38,
      bodyRot: isHaymaker ? -0.18 : -0.11,
      bodyScaleX: 1.07,
      bodyScaleY: 0.93,
      punchX: isHaymaker ? 18 : 30,
      punchY: 6,
      punchScale: 0.92,
      duration: isHaymaker ? 0.13 : 0.08,
      ease: 'power2.out',
    });

    // 2. Strike right toward the punching ball!
    tl.call(() => {
      this.fsm.setState('action', true);
      if (isHaymaker) this.expressions.set('shout');
    });
    tl.to(this.punchAnim, {
      bodyX: -8,
      bodyRot: 0.16,
      bodyScaleX: 0.94,
      bodyScaleY: 1.07,
      punchX: 82,
      punchY: -8,
      punchScale: isHaymaker ? 1.24 : 1.15,
      duration: 0.075,
      ease: 'power3.in',
    });

    // 3. Impact contact: elastic ball squash + white slashes + concentric white rings!
    tl.call(() => {
      this.reps += 1;
      const power = isHaymaker ? 1.55 : 1 + (this.comboCount % 3) * 0.14;
      this.ballSpring.impulse(890 * power);
      this.ballSquashSpring.value = -0.34 * Math.min(1.2, power);
      this.bellyCtrl.impulse(2.8);
      this.antennaCtrl.impulse(8.0);
      this.ctx.sound.playPunch(power);
      if (!isHaymaker) this.ctx.voice.say('boxing.punch');

      this.emitRhythmRing(16, -6, isHaymaker ? 350 : 280, 0.74, isHaymaker ? 5.5 : 4);
      if (isHaymaker) {
        this.emitRhythmRing(16, -6, 210, 0.52, 3);
      }
      this.spawnImpactSlashes(86, -12);
    });

    // 4. Follow-through & retract
    tl.to(this.punchAnim, {
      bodyX: -28,
      bodyRot: 0,
      bodyScaleX: 1,
      bodyScaleY: 1,
      punchX: 46,
      punchY: 2,
      punchScale: 1,
      duration: 0.25,
      ease: 'back.out(1.7)',
    });

    tl.call(() => {
      if (isHaymaker) {
        this.expressions.set('celebrate');
        this.fsm.setState('celebration', true);
        this.ctx.voice.say('boxing.celebrate');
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
    const angles = [-1.9, -1.1, -0.4];
    for (const ang of angles) {
      this.slashes.push({
        x: x + Math.cos(ang) * 32,
        y: y + Math.sin(ang) * 32,
        angle: ang,
        progress: 0,
      });
    }
  }

  private drawSpringRod(ballX: number, squash: number): void {
    const ballY = -104 + Math.abs(ballX) * 0.16;
    const ctrlX = ballX * 0.24;
    const ctrlY = -48;

    this.springRod.clear();
    this.springRod
      .moveTo(0, 0)
      .quadraticCurveTo(ctrlX, ctrlY, ballX, ballY)
      .stroke({ color: 0x3a2e3d, width: 14, cap: 'round' });
    this.springRod
      .moveTo(0, 0)
      .quadraticCurveTo(ctrlX, ctrlY, ballX, ballY)
      .stroke({ color: 0x6e5a8a, width: 7, cap: 'round' });

    this.punchBall.position.set(ballX, ballY);
    this.punchBall.rotation = ballX * 0.008;
    const sx = 0.56 * (1 + squash);
    const sy = 0.56 * (1 - squash * 0.85);
    this.punchBall.scale.set(Math.max(0.3, sx), Math.max(0.3, sy));
  }

  protected onUpdate(dt: number): void {
    this.intensity = Math.max(0, this.intensity - dt * 0.65);

    const ballX = this.ballSpring.update(dt);
    const squash = this.ballSquashSpring.update(dt);
    this.drawSpringRod(ballX, squash);

    const idleBounce = this.fsm.state === 'idle' ? Math.abs(Math.sin(this.time * 4.2)) * 4.5 : 0;
    const guardBob = Math.sin(this.time * 4.2) * 3.5;

    this.buuBody.position.set(this.punchAnim.bodyX, this.punchAnim.bodyY - idleBounce);
    this.buuBody.rotation = this.punchAnim.bodyRot;
    this.buuBody.scale.set(this.punchAnim.bodyScaleX, this.punchAnim.bodyScaleY);

    this.punchGlove.position.set(this.punchAnim.punchX, this.punchAnim.punchY + guardBob * 0.4);
    this.punchGlove.scale.set(0.46 * this.punchAnim.punchScale);
    this.guardGlove.position.set(this.punchAnim.guardX, this.punchAnim.guardY - guardBob * 0.4);

    const jiggle = this.bellyCtrl.update(dt, 1 + Math.sin(this.time * 4.2) * 0.025);
    this.bodySprite.scale.set(0.64 * jiggle.scaleX, 0.64 * jiggle.scaleY);

    this.antennaSprite.rotation = this.antennaCtrl.update(
      dt,
      this.buuBody.x,
      this.buuBody.y - 40,
      this.time,
      0.15 + this.intensity * 0.6,
    );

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
