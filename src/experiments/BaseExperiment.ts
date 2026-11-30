import { Container, Graphics, Sprite } from 'pixi.js';
import type { SoundEngine } from '../audio/SoundEngine';
import type { VoicePlayer } from '../audio/VoicePlayer';
import {
  AntennaController,
  BellyJiggleController,
  ExpressionController,
} from '../engine/animation/SecondaryMotion';
import { AnimationStateMachine } from '../engine/animation/StateMachine';
import type { AssetManager } from '../engine/assets/AssetManager';
import type {
  AnimationState,
  ExperimentDebugSnapshot,
  ExpressionId,
  ToyId,
} from '../types/gym';

interface RhythmRing {
  active: boolean;
  x: number;
  y: number;
  progress: number;
  duration: number;
  maxRadius: number;
  lineWidth: number;
}

export interface ExperimentContext {
  assets: AssetManager;
  sound: SoundEngine;
  voice: VoicePlayer;
  stage: Container;
}

/** Seconds of no input in `idle` before Buu says a bored line. */
const IDLE_VOICE_AFTER = 12;

export abstract class BaseExperiment {
  public readonly id: ToyId;
  public readonly root = new Container();
  protected readonly bgRings = new Graphics();
  protected readonly stageGroup = new Container();
  protected readonly shadow = new Graphics();
  protected readonly fgGraphics = new Graphics();

  public readonly fsm = new AnimationStateMachine('idle');
  protected readonly antennaCtrl = new AntennaController();
  protected readonly bellyCtrl = new BellyJiggleController();
  protected expressions!: ExpressionController;

  protected readonly ctx: ExperimentContext;
  protected readonly timelines = new Set<gsap.core.Timeline>();
  private readonly rings: RhythmRing[] = [];

  protected width = 1280;
  protected height = 800;
  protected time = 0;
  protected reps = 0;
  protected intensity = 0;
  protected exhaustion = 0;
  protected reducedMotion = false;
  protected pointerGlobalX = 0;
  protected pointerGlobalY = 0;
  private idleTime = 0;

  constructor(id: ToyId, ctx: ExperimentContext) {
    this.id = id;
    this.ctx = ctx;

    this.root.addChild(this.bgRings, this.stageGroup, this.fgGraphics);

    // Subtle soft contact shadow grounded below each toy
    this.shadow.ellipse(0, 114, 128, 22).fill({ color: 0x281c2a, alpha: 0.13 });
    this.stageGroup.addChild(this.shadow);

    this.bindStageEvents();
  }

  private bindStageEvents(): void {
    const { stage } = this.ctx;
    stage.on('pointerdown', (e) => {
      this.noteInput();
      const local = this.stageGroup.toLocal(e.global);
      this.onPointerDown(local.x, local.y, e.global.x, e.global.y);
    });
    stage.on('pointermove', (e) => {
      this.pointerGlobalX = e.global.x;
      this.pointerGlobalY = e.global.y;
      const local = this.stageGroup.toLocal(e.global);
      this.onPointerMove(local.x, local.y, e.global.x, e.global.y);
    });
    stage.on('pointerup', () => this.onPointerUp());
    stage.on('pointerupoutside', () => this.onPointerUp());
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

  /**
   * Emits a clean AIDN-style concentric white rhythm ring behind the character.
   */
  protected emitRhythmRing(
    localX = 0,
    localY = 0,
    maxRadius = 310,
    duration = 0.72,
    lineWidth = 4,
  ): void {
    const global = this.stageGroup.toGlobal({ x: localX, y: localY });
    const slot = this.rings.find((r) => !r.active);
    if (slot) {
      slot.active = true;
      slot.x = global.x;
      slot.y = global.y;
      slot.progress = 0;
      slot.duration = duration;
      slot.maxRadius = maxRadius;
      slot.lineWidth = lineWidth;
    } else if (this.rings.length < 10) {
      this.rings.push({
        active: true,
        x: global.x,
        y: global.y,
        progress: 0,
        duration,
        maxRadius,
        lineWidth,
      });
    }
  }

  public layout(width: number, height: number): void {
    this.width = width;
    this.height = height;

    const isMobile = width < 700;
    const scale = isMobile
      ? Math.min(width / 320, height / 460, 1.18)
      : Math.min(width / 460, height / 410, 1.72);

    this.stageGroup.position.set(width * 0.5, height * 0.53);
    this.stageGroup.scale.set(scale);
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  public update(dt: number): void {
    const step = this.reducedMotion ? dt * 0.25 : dt;
    this.time += step;
    this.fsm.update(step);
    this.updateIdleVoice(dt);
    this.updateRings(step);
    this.onUpdate(step);
  }

  private updateRings(dt: number): void {
    this.bgRings.clear();
    const scaleFactor = this.stageGroup.scale.x || 1;
    for (const r of this.rings) {
      if (!r.active) continue;
      r.progress += dt / r.duration;
      if (r.progress >= 1) {
        r.active = false;
        continue;
      }
      const easeOut = 1 - Math.pow(1 - r.progress, 2.4);
      const radius = (55 + easeOut * r.maxRadius) * scaleFactor;
      const alpha = (1 - r.progress) * 0.52;
      this.bgRings.circle(r.x, r.y, radius).stroke({
        color: 0xffffff,
        width: r.lineWidth * (1 - r.progress * 0.5),
        alpha,
      });
    }
  }

  /** Any user input resets the idle timer. */
  public noteInput(): void {
    this.idleTime = 0;
  }

  private updateIdleVoice(dt: number): void {
    if (this.fsm.state !== 'idle') {
      this.idleTime = 0;
      return;
    }
    this.idleTime += dt;
    if (this.idleTime >= IDLE_VOICE_AFTER) {
      this.idleTime = 0;
      this.ctx.voice.say('toy.idle');
    }
  }

  public abstract triggerKeyAction(down: boolean): void;
  protected abstract onPointerDown(localX: number, localY: number, globalX: number, globalY: number): void;
  protected onPointerMove(_localX: number, _localY: number, _globalX: number, _globalY: number): void {}
  protected onPointerUp(): void {}
  protected abstract onUpdate(dt: number): void;

  public getSnapshot(fps: number): ExperimentDebugSnapshot {
    return {
      toyId: this.id,
      fps,
      state: this.fsm.state as AnimationState,
      expression: this.expressions.expression as ExpressionId,
      reps: this.reps,
      intensity: Number(this.intensity.toFixed(2)),
      soundEnabled: this.ctx.sound.isEnabled,
      texturesLoaded: this.ctx.assets.count,
    };
  }

  public destroy(): void {
    this.killTimelines();
    this.ctx.stage.removeAllListeners();
    this.root.destroy({ children: true });
  }
}
