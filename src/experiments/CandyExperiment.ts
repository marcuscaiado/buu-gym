import gsap from 'gsap';
import { Container, Graphics, Sprite } from 'pixi.js';
import { CartoonLimb } from '../engine/animation/CartoonLimb';
import { BaseExperiment, type ExperimentContext } from './BaseExperiment';

interface PopCandy {
  sprite: Sprite;
  vx: number;
  vy: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
}

export class CandyExperiment extends BaseExperiment {
  private readonly buuBody = new Container();
  private readonly headContainer = new Container();
  private readonly antennaSprite: Sprite;
  private readonly faceSprite: Sprite;
  private readonly torsoSprite: Sprite;
  private readonly leftArmLimb = new CartoonLimb({ outerWidth: 23, innerWidth: 15 });
  private readonly rightArmLimb = new CartoonLimb({ outerWidth: 23, innerWidth: 15 });
  private readonly wandArm = new Container();
  private readonly leftGlove: Sprite;
  private readonly rightGlove: Sprite;
  private readonly lollipop: Sprite;
  private readonly beamGraphic = new Graphics();
  private readonly candyLayer = new Container();

  private readonly candies: PopCandy[] = [];
  private readonly anim = {
    bodyY: 22,
    bodyScaleX: 1,
    bodyScaleY: 1,
    wandAngle: -0.25,
    antennaZap: 0,
    beamAlpha: 0,
  };

  constructor(ctx: ExperimentContext) {
    super('candy', ctx);
    const { assets } = ctx;

    this.shadow.position.set(0, -14);
    this.shadow.scale.set(0.9, 1);

    const base = new Sprite(assets.get('base_purple'));
    base.anchor.set(0.5);
    base.scale.set(0.76);
    base.position.set(0, 92);
    this.stageGroup.addChild(base);

    this.stageGroup.addChild(this.candyLayer, this.beamGraphic);

    this.buuBody.position.set(0, 22);
    this.stageGroup.addChild(this.buuBody);

    const leftLeg = new Sprite(assets.get('leg_boot'));
    leftLeg.anchor.set(0.5, 0.14);
    leftLeg.scale.set(-0.33, 0.33);
    leftLeg.position.set(-18, 34);
    this.buuBody.addChild(leftLeg);

    const rightLeg = new Sprite(assets.get('leg_boot'));
    rightLeg.anchor.set(0.5, 0.14);
    rightLeg.scale.set(0.33, 0.33);
    rightLeg.position.set(18, 34);
    this.buuBody.addChild(rightLeg);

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

    // Right arm resting on hip
    this.buuBody.addChild(this.rightArmLimb);
    this.rightGlove = new Sprite(assets.get('glove_grip'));
    this.rightGlove.anchor.set(0.5);
    this.rightGlove.scale.set(0.21);
    this.rightGlove.position.set(42, 4);
    this.buuBody.addChild(this.rightGlove);

    // Head + Face + Antenna
    this.headContainer.position.set(0, -48);
    this.buuBody.addChild(this.headContainer);

    this.antennaSprite = new Sprite(assets.get('antenna'));
    this.antennaSprite.anchor.set(0.42, 0.92);
    this.antennaSprite.scale.set(0.42);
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

    // Left arm waving the red lollipop (matching 5th figurine in group photo!)
    this.buuBody.addChild(this.leftArmLimb);
    this.wandArm.position.set(-48, -28);
    this.buuBody.addChild(this.wandArm);

    this.lollipop = new Sprite(assets.get('fx_lollipop'));
    this.lollipop.anchor.set(0.5, 0.88);
    this.lollipop.scale.set(0.55);
    this.lollipop.position.set(0, -4);
    this.wandArm.addChild(this.lollipop);

    this.leftGlove = new Sprite(assets.get('glove_grip'));
    this.leftGlove.anchor.set(0.5);
    this.leftGlove.scale.set(-0.22, 0.22);
    this.leftGlove.position.set(0, 0);
    this.wandArm.addChild(this.leftGlove);

    this.updateArms();
  }

  protected onPointerDown(): void {
    this.castCandyBeam();
  }

  public triggerKeyAction(down: boolean): void {
    if (down) this.castCandyBeam();
  }

  private castCandyBeam(): void {
    this.killTimelines();
    this.reps += 1;
    this.intensity = 1;
    this.fsm.setState('action', true);
    this.expressions.set('celebrate');
    this.ctx.sound.playCandyMagic();
    this.bellyCtrl.impulse(2.6);
    this.antennaCtrl.impulse(-7);

    const tl = this.trackTimeline(gsap.timeline());
    tl.to(this.anim, {
      bodyScaleX: 1.09,
      bodyScaleY: 0.91,
      wandAngle: -0.68,
      antennaZap: -0.55,
      duration: 0.1,
      ease: 'power2.out',
    });
    tl.call(() => {
      this.anim.beamAlpha = 1;
      this.emitRhythmRing(0, -40, 320, 0.78, 4);
      this.spawnCandyBurst();
    });
    tl.to(this.anim, {
      bodyScaleX: 0.95,
      bodyScaleY: 1.06,
      wandAngle: 0.15,
      antennaZap: 0.25,
      beamAlpha: 0,
      duration: 0.28,
      ease: 'back.out(2)',
    });
    tl.to(this.anim, {
      bodyScaleX: 1,
      bodyScaleY: 1,
      wandAngle: -0.25,
      antennaZap: 0,
      duration: 0.24,
      ease: 'sine.out',
    });
    tl.call(() => {
      this.fsm.setState('idle', true);
      this.expressions.set('idle');
    });
  }

  private spawnCandyBurst(): void {
    const tex = this.ctx.assets.get('fx_candy');
    for (let i = 0; i < 4; i++) {
      const sp = new Sprite(tex);
      sp.anchor.set(0.5);
      sp.scale.set(0.58);
      sp.position.set(0, -90);
      this.candyLayer.addChild(sp);
      const ang = -Math.PI * 0.8 + (i / 3) * Math.PI * 0.6;
      this.candies.push({
        sprite: sp,
        vx: Math.cos(ang) * (95 + Math.random() * 55),
        vy: Math.sin(ang) * (120 + Math.random() * 40) - 40,
        rotSpeed: (Math.random() - 0.5) * 6,
        life: 0,
        maxLife: 1.25,
      });
    }
  }

  private updateArms(): void {
    const shL = { x: -32, y: -14 };
    const wrL = { x: this.wandArm.x + 2, y: this.wandArm.y + 4 };
    const elL = { x: (shL.x + wrL.x) * 0.5 - 8, y: Math.max(shL.y, wrL.y) + 8 };
    this.leftArmLimb.updatePose(shL, elL, wrL);

    const shR = { x: 32, y: -14 };
    const wrR = { x: this.rightGlove.x - 4, y: this.rightGlove.y };
    const elR = { x: (shR.x + wrR.x) * 0.5 + 10, y: (shR.y + wrR.y) * 0.5 };
    this.rightArmLimb.updatePose(shR, elR, wrR);
  }

  protected onUpdate(dt: number): void {
    this.intensity = Math.max(0, this.intensity - dt * 1.1);

    const idleBob = this.fsm.state === 'idle' ? Math.sin(this.time * 3.1) * 3 : 0;
    this.buuBody.position.set(0, this.anim.bodyY + idleBob);
    this.buuBody.scale.set(this.anim.bodyScaleX, this.anim.bodyScaleY);

    this.wandArm.rotation = this.anim.wandAngle + Math.sin(this.time * 3.1) * 0.14;
    this.updateArms();

    const jiggle = this.bellyCtrl.update(dt, 1 + Math.sin(this.time * 3.1) * 0.025);
    this.torsoSprite.scale.set(0.37 * jiggle.scaleX, 0.37 * jiggle.scaleY);

    this.antennaSprite.rotation =
      this.anim.antennaZap +
      this.antennaCtrl.update(dt, 0, this.buuBody.y - 48, this.time, 0.12 + this.intensity * 0.6);

    // Magic beam swirl when casting
    this.beamGraphic.clear();
    if (this.anim.beamAlpha > 0.02) {
      this.beamGraphic
        .moveTo(8, -90)
        .bezierCurveTo(-40, -135, 50, -145, 0, -170)
        .stroke({ color: 0xffffff, width: 5, alpha: this.anim.beamAlpha * 0.75, cap: 'round' });
    }

    // Popping bouncing candies
    for (let i = this.candies.length - 1; i >= 0; i--) {
      const c = this.candies[i];
      c.life += dt;
      if (c.life >= c.maxLife) {
        c.sprite.destroy();
        this.candies.splice(i, 1);
        continue;
      }
      c.vy += 320 * dt;
      c.sprite.x += c.vx * dt;
      c.sprite.y += c.vy * dt;
      if (c.sprite.y > 78 && c.vy > 0) {
        c.sprite.y = 78;
        c.vy *= -0.55;
      }
      c.sprite.rotation += c.rotSpeed * dt;
      c.sprite.alpha = c.life > c.maxLife * 0.7 ? (1 - c.life / c.maxLife) * 3.3 : 1;
    }
  }
}
