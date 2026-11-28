import gsap from 'gsap';
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { SoundEngine } from '../audio/SoundEngine';
import type { ParticleSystem } from '../effects/ParticleSystem';
import {
  AntennaController,
  BellyJiggleController,
  ExpressionController,
} from '../engine/animation/SecondaryMotion';
import { AnimationStateMachine } from '../engine/animation/StateMachine';
import type { AssetManager } from '../engine/assets/AssetManager';
import type {
  AnimationState,
  ExpressionId,
  StationId,
  StationStatusSnapshot,
} from '../types/gym';

export interface CharacterContext {
  assets: AssetManager;
  particles: ParticleSystem;
  sound: SoundEngine;
  onRepComplete?: (station: StationId, totalStationReps: number) => void;
  onKineticPulse?: (station: StationId, power: number, kind?: 'normal' | 'exhausted' | 'hold') => void;
}

export abstract class BaseCharacter {
  public readonly id: StationId;
  public readonly root = new Container();
  public readonly stageGroup = new Container();
  protected readonly bodyRig = new Container();
  protected readonly shadow = new Graphics();
  protected readonly repText: Text;

  public readonly fsm = new AnimationStateMachine('idle');
  protected readonly antennaCtrl = new AntennaController();
  protected readonly bellyCtrl = new BellyJiggleController();
  protected expressions!: ExpressionController;

  protected readonly ctx: CharacterContext;
  protected readonly timelines = new Set<gsap.core.Timeline>();

  protected time = Math.random() * 10;
  protected reps = 0;
  protected exhaustion = 0;
  protected intensity = 0;
  protected reducedMotion = false;
  protected pointerLocalX = 0;
  protected pointerLocalY = 0;
  protected pointerOver = false;
  protected zzzCooldown = 8 + Math.random() * 6;

  constructor(id: StationId, ctx: CharacterContext) {
    this.id = id;
    this.ctx = ctx;

    this.root.eventMode = 'static';
    this.root.cursor = 'pointer';

    // Subtle grounded contact shadow directly under character/base
    this.shadow.ellipse(0, 114, 114, 18).fill({ color: 0x141418, alpha: 0.1 });
    this.root.addChild(this.shadow);

    this.root.addChild(this.stageGroup);
    this.stageGroup.addChild(this.bodyRig);

    // Deadpan tracked-out monospace counter (positioned cleanly by GymScene in tile corner)
    this.repText = new Text({
      text: '00',
      style: {
        fontFamily: 'Space Grotesk, monospace, sans-serif',
        fontSize: 13,
        fontWeight: '700',
        fill: '#292530',
        letterSpacing: 3,
      },
    });
    this.repText.alpha = 0.55;
    this.repText.anchor.set(1, 1);
    this.repText.visible = false;

    this.setupBasePointerEvents();
  }

  public get counterText(): Text {
    return this.repText;
  }

  public getIntensity(): number {
    return this.intensity;
  }

  protected createExpressionController(sprite: Sprite): ExpressionController {
    return new ExpressionController(sprite, {
      idle: this.ctx.assets.get('face_idle'),
      effort: this.ctx.assets.get('face_effort'),
      desperate: this.ctx.assets.get('face_desperate'),
      shout: this.ctx.assets.get('face_shout'),
      celebrate: this.ctx.assets.get('face_celebrate'),
      exhausted: this.ctx.assets.get('face_exhausted'),
    });
  }

  protected trackTimeline(tl: gsap.core.Timeline): gsap.core.Timeline {
    this.timelines.add(tl);
    tl.eventCallback('onComplete', () => {
      this.timelines.delete(tl);
    });
    return tl;
  }

  protected killTimelines(): void {
    for (const tl of this.timelines) {
      tl.kill();
    }
    this.timelines.clear();
  }

  private setupBasePointerEvents(): void {
    this.root.on('pointerover', () => {
      this.pointerOver = true;
    });
    this.root.on('pointerout', () => {
      this.pointerOver = false;
    });
  }

  public setPointerAwareness(globalX: number, globalY: number): void {
    const local = this.root.toLocal({ x: globalX, y: globalY });
    this.pointerLocalX = local.x;
    this.pointerLocalY = local.y;
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  protected incrementRep(): void {
    this.reps += 1;
    this.repText.text = String(this.reps).padStart(2, '0');
    this.repText.visible = true;
    this.ctx.onRepComplete?.(this.id, this.reps);
  }

  public triggerCelebration(duration = 1.4): void {
    if (this.fsm.state === 'exhausted') return;
    this.expressions.set('celebrate');
    this.fsm.setState('celebration', true);
    this.bellyCtrl.impulse(2.8);
    this.antennaCtrl.impulse(6);

    const worldPos = this.root.getGlobalPosition();
    this.ctx.particles.emitSparkles(worldPos.x, worldPos.y - 50, 6);

    const tl = this.trackTimeline(gsap.timeline());
    tl.to(this.bodyRig.scale, {
      x: 1.06,
      y: 0.94,
      duration: 0.14,
      yoyo: true,
      repeat: 3,
      ease: 'sine.inOut',
    });
    tl.call(
      () => {
        if (this.fsm.state === 'celebration') {
          this.fsm.setState('idle', true);
          this.expressions.set('idle');
        }
      },
      undefined,
      `+=${Math.max(0.2, duration - 0.56)}`,
    );
  }

  public update(dt: number): void {
    const step = this.reducedMotion ? dt * 0.25 : dt;
    this.time += step;
    this.fsm.update(step);

    if (this.fsm.state === 'idle' && this.intensity < 0.08 && !this.pointerOver) {
      this.zzzCooldown -= step;
      if (this.zzzCooldown <= 0) {
        this.zzzCooldown = 12 + Math.random() * 8;
        const g = this.root.getGlobalPosition();
        this.ctx.particles.emitZzz(g.x + 34 * this.root.scale.x, g.y - 86 * this.root.scale.y);
      }
    } else {
      this.zzzCooldown = 7 + Math.random() * 5;
    }

    this.onUpdate(step);
  }

  public abstract triggerPrimaryAction(): void;
  public handlePointerDown(_localX: number, _localY: number): void {
    this.triggerPrimaryAction();
  }
  public handlePointerMove(_localX: number, _localY: number): void {}
  public handlePointerUp(): void {}

  protected abstract onUpdate(dt: number): void;

  public reset(): void {
    this.killTimelines();
    this.reps = 0;
    this.exhaustion = 0;
    this.intensity = 0;
    this.repText.text = '00';
    this.repText.visible = false;
    this.fsm.setState('idle', true);
    this.expressions.reset();
    this.antennaCtrl.reset();
    this.bellyCtrl.reset();
    this.bodyRig.scale.set(1);
    this.onReset();
  }

  protected abstract onReset(): void;

  public getSnapshot(): StationStatusSnapshot {
    const b = this.root.getBounds();
    return {
      id: this.id,
      state: this.fsm.state as AnimationState,
      expression: this.expressions.expression as ExpressionId,
      reps: this.reps,
      intensity: Number(this.intensity.toFixed(2)),
      exhaustion: Number(this.exhaustion.toFixed(2)),
      bounds: {
        x: Math.round(b.x),
        y: Math.round(b.y),
        width: Math.round(b.width),
        height: Math.round(b.height),
      },
    };
  }

  public destroy(): void {
    this.killTimelines();
    this.repText.destroy();
    this.root.destroy({ children: true });
  }
}
