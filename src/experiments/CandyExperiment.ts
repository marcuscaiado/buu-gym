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
  private readonly bodySprite: Sprite;
  private readonly leftArmLimb = new CartoonLimb({ outerWidth: 25, innerWidth: 16 });
  private readonly rightArmLimb = new CartoonLimb({ outerWidth: 25, innerWidth: 16 });
  private readonly wandContainer = new Container();
  private readonly leftMitten: Sprite;
  private readonly rightMitten: Sprite;
  private readonly beamGraphic = new Graphics();
  private readonly candyLayer = new Container();

  private readonly candies: PopCandy[] = [];
  private lastWaveAt = -Infinity;
  private readonly anim = {
    bodyY: 16,
    bodyScaleX: 1,
    bodyScaleY: 1,
    wandAngle: -0.22,
    antennaZap: 0,
    beamAlpha: 0,
  };

  constructor(ctx: ExperimentContext) {
    super('candy', ctx);
    const { assets } = ctx;

    // Clean soft contact shadow directly under his boots — NO purple disc!
    this.shadow.position.set(0, -18);
    this.shadow.scale.set(0.86, 0.9);

    this.stageGroup.addChild(this.candyLayer, this.beamGraphic);

    this.buuBody.position.set(0, this.anim.bodyY);
    this.stageGroup.addChild(this.buuBody);

    // Grounded cute pill shoes
    const leftShoe = new Sprite(assets.get('shoe'));
    leftShoe.anchor.set(0.5);
    leftShoe.scale.set(0.48);
    leftShoe.position.set(-22, 74);
    this.buuBody.addChild(leftShoe);

    const rightShoe = new Sprite(assets.get('shoe'));
    rightShoe.anchor.set(0.5);
    rightShoe.scale.set(0.48);
    rightShoe.position.set(22, 74);
    this.buuBody.addChild(rightShoe);

    // Unified gap-free belly + white pants
    this.bodySprite = new Sprite(assets.get('body_pants'));
    this.bodySprite.anchor.set(0.5);
    this.bodySprite.scale.set(0.64);
    this.bodySprite.position.set(0, 14);
    this.buuBody.addChild(this.bodySprite);

    // Right arm & mitten resting cleanly at his right hip
    this.buuBody.addChild(this.rightArmLimb);
    this.rightMitten = new Sprite(assets.get('mitten'));
    this.rightMitten.anchor.set(0.5);
    this.rightMitten.scale.set(0.42);
    this.rightMitten.position.set(52, 22);
    this.buuBody.addChild(this.rightMitten);

    // Left arm visibly reaching from shoulder to the mitten holding the lollipop!
    this.buuBody.addChild(this.leftArmLimb);
    this.wandContainer.position.set(-64, -18);
    this.buuBody.addChild(this.wandContainer);

    const lollipop = new Sprite(assets.get('lollipop'));
    lollipop.anchor.set(0.5, 0.88);
    lollipop.scale.set(0.64);
    lollipop.position.set(0, 0);
    this.wandContainer.addChild(lollipop);

    this.leftMitten = new Sprite(assets.get('mitten'));
    this.leftMitten.anchor.set(0.5);
    this.leftMitten.scale.set(0.44);
    this.leftMitten.position.set(0, 0);
    this.wandContainer.addChild(this.leftMitten);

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

    this.updateArms();
  }

  protected onPointerDown(): void {
    this.castCandyBeam();
  }

  public triggerKeyAction(down: boolean): void {
    if (down) this.castCandyBeam();
  }

  private sayWave(): void {
    const voice = this.ctx.voice;
    // Real time, not the animation clock: mashing speed is about the user's clicks.
    const now = performance.now() / 1000;
    const sinceLast = now - this.lastWaveAt;
    this.lastWaveAt = now;
    if (this.reps === 1) voice.say('candy.first');
    else if (this.reps % 20 === 0) voice.say('candy.every20');
    else if (this.reps % 5 === 0) voice.say('candy.every5');
    else if (sinceLast < 0.4) voice.say('candy.spam');
    else voice.say('candy.wave');
  }

  private castCandyBeam(): void {
    this.killTimelines();
    this.reps += 1;
    this.sayWave();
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
      wandAngle: -0.64,
      antennaZap: -0.5,
      duration: 0.1,
      ease: 'power2.out',
    });
    tl.call(() => {
      this.anim.beamAlpha = 1;
      this.emitRhythmRing(0, -34, 310, 0.78, 4);
      this.spawnCandyBurst();
    });
    tl.to(this.anim, {
      bodyScaleX: 0.95,
      bodyScaleY: 1.06,
      wandAngle: 0.12,
      antennaZap: 0.22,
      beamAlpha: 0,
      duration: 0.28,
      ease: 'back.out(2)',
    });
    tl.to(this.anim, {
      bodyScaleX: 1,
      bodyScaleY: 1,
      wandAngle: -0.22,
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
    const tex = this.ctx.assets.get('candy');
    for (let i = 0; i < 4; i++) {
      const sp = new Sprite(tex);
      sp.anchor.set(0.5);
      sp.scale.set(0.6);
      sp.position.set(0, -94);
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
    const shL = { x: -38, y: -4 };
    const wrL = { x: this.wandContainer.x + 2, y: this.wandContainer.y + 2 };
    const elL = { x: (shL.x + wrL.x) * 0.5 - 8, y: Math.max(shL.y, wrL.y) + 10 };
    this.leftArmLimb.updatePose(shL, elL, wrL);

    const shR = { x: 38, y: -4 };
    const wrR = { x: this.rightMitten.x - 2, y: this.rightMitten.y };
    const elR = { x: (shR.x + wrR.x) * 0.5 + 10, y: (shR.y + wrR.y) * 0.5 - 4 };
    this.rightArmLimb.updatePose(shR, elR, wrR);
  }

  protected onUpdate(dt: number): void {
    this.intensity = Math.max(0, this.intensity - dt * 1.1);

    const idleBob = this.fsm.state === 'idle' ? Math.sin(this.time * 3.1) * 3 : 0;
    this.buuBody.position.set(0, this.anim.bodyY + idleBob);
    this.buuBody.scale.set(this.anim.bodyScaleX, this.anim.bodyScaleY);

    this.wandContainer.rotation = this.anim.wandAngle + Math.sin(this.time * 3.1) * 0.12;
    this.updateArms();

    const jiggle = this.bellyCtrl.update(dt, 1 + Math.sin(this.time * 3.1) * 0.025);
    this.bodySprite.scale.set(0.64 * jiggle.scaleX, 0.64 * jiggle.scaleY);

    this.antennaSprite.rotation =
      this.anim.antennaZap +
      this.antennaCtrl.update(dt, 0, this.buuBody.y - 40, this.time, 0.12 + this.intensity * 0.6);

    this.beamGraphic.clear();
    if (this.anim.beamAlpha > 0.02) {
      this.beamGraphic
        .moveTo(8, -86)
        .bezierCurveTo(-40, -130, 50, -140, 0, -166)
        .stroke({ color: 0xffffff, width: 5, alpha: this.anim.beamAlpha * 0.75, cap: 'round' });
    }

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
      if (c.sprite.y > 76 && c.vy > 0) {
        c.sprite.y = 76;
        c.vy *= -0.55;
      }
      c.sprite.rotation += c.rotSpeed * dt;
      c.sprite.alpha = c.life > c.maxLife * 0.7 ? (1 - c.life / c.maxLife) * 3.3 : 1;
    }
  }
}
