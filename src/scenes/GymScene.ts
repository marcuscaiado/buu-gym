import { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { SoundEngine } from '../audio/SoundEngine';
import type { BaseCharacter } from '../characters/BaseCharacter';
import { BenchBuu } from '../characters/BenchBuu';
import { BoxingBuu } from '../characters/BoxingBuu';
import { CardioBuu } from '../characters/CardioBuu';
import { PullupBuu } from '../characters/PullupBuu';
import { ParticleSystem } from '../effects/ParticleSystem';
import type { AssetManager } from '../engine/assets/AssetManager';
import type { GymDebugSnapshot, StationId, StationStatusSnapshot } from '../types/gym';

export class GymScene {
  public readonly root = new Container();
  private readonly floorLayer = new Container();
  private readonly ambientLayer = new Container();
  private readonly stationLayer = new Container();
  private readonly particles: ParticleSystem;

  private readonly floorGraphics = new Graphics();
  private readonly centerEmblem = new Graphics();
  private readonly ambientDots: { sprite: Sprite; baseX: number; baseY: number; phase: number; speed: number }[] = [];

  private readonly characters: Record<StationId, BaseCharacter>;
  private readonly orderedList: BaseCharacter[];
  private readonly hintTexts: Record<StationId, Text>;

  private readonly assets: AssetManager;
  private readonly sound: SoundEngine;
  private readonly errors: string[] = [];

  private width = 1280;
  private height = 800;
  private time = 0;
  private totalReps = 0;
  private lastCandyMilestone = 0;
  private reducedMotion = false;
  private activeHoldStation: BaseCharacter | null = null;
  private pointerNormX = 0;
  private pointerNormY = 0;
  private stageEl: Container | null = null;

  constructor(assets: AssetManager, sound: SoundEngine, stage: Container) {
    this.assets = assets;
    this.sound = sound;
    this.stageEl = stage;
    this.particles = new ParticleSystem(assets);

    this.root.addChild(this.floorLayer, this.ambientLayer, this.stationLayer, this.particles.container);
    this.floorLayer.addChild(this.floorGraphics, this.centerEmblem);

    // Ambient floating pastel sparkles
    for (let i = 0; i < 9; i++) {
      const s = new Sprite(assets.get('fx_sparkle'));
      s.anchor.set(0.5);
      s.alpha = 0.25;
      s.scale.set(0.22 + (i % 3) * 0.08);
      this.ambientLayer.addChild(s);
      this.ambientDots.push({
        sprite: s,
        baseX: 0.1 + ((i * 0.11) % 0.85),
        baseY: 0.15 + ((i * 0.17) % 0.7),
        phase: i * 1.1,
        speed: 0.6 + (i % 4) * 0.2,
      });
    }

    const onRepComplete = (_station: StationId) => {
      this.totalReps += 1;
      if (this.totalReps >= this.lastCandyMilestone + 15) {
        this.lastCandyMilestone = this.totalReps;
        this.triggerGlobalCandyParty();
      }
    };

    const ctx = { assets, particles: this.particles, sound, onRepComplete };
    const pullup = new PullupBuu(ctx);
    const cardio = new CardioBuu(ctx);
    const bench = new BenchBuu(ctx);
    const boxing = new BoxingBuu(ctx);

    this.characters = { pullup, cardio, bench, boxing };
    this.orderedList = [pullup, boxing, cardio, bench];

    const hints: Record<StationId, string> = {
      pullup: 'tap to pull',
      cardio: 'swipe fast',
      bench: 'press & hold',
      boxing: 'punch ball',
    };

    this.hintTexts = {} as Record<StationId, Text>;
    for (const char of this.orderedList) {
      this.stationLayer.addChild(char.root);
      this.bindCharacterInput(char);

      const hint = new Text({
        text: hints[char.id],
        style: {
          fontFamily: 'Fredoka, M PLUS Rounded 1c, sans-serif',
          fontSize: 12,
          fontWeight: '600',
          fill: '#8265C0',
          letterSpacing: 0.6,
        },
      });
      hint.anchor.set(0.5);
      hint.alpha = 0.62;
      this.hintTexts[char.id] = hint;
      this.stationLayer.addChild(hint);
    }

    // Global stage pointer release & awareness
    stage.on('pointermove', (e) => {
      this.pointerNormX = (e.global.x / Math.max(1, this.width) - 0.5) * 2;
      this.pointerNormY = (e.global.y / Math.max(1, this.height) - 0.5) * 2;
      for (const c of this.orderedList) {
        c.setPointerAwareness(e.global.x, e.global.y);
      }
      // Also feed Cardio pointer velocity when moving over cardio station
      const cardioLocal = this.characters.cardio.root.toLocal(e.global);
      if (Math.abs(cardioLocal.x) < 175 && Math.abs(cardioLocal.y) < 165) {
        this.characters.cardio.handlePointerMove(cardioLocal.x, cardioLocal.y);
      }
    });

    stage.on('pointerup', () => this.releaseHold());
    stage.on('pointerupoutside', () => this.releaseHold());
  }

  private bindCharacterInput(char: BaseCharacter): void {
    char.root.on('pointerdown', (e) => {
      e.stopPropagation();
      const local = char.root.toLocal(e.global);
      this.activeHoldStation = char;
      char.handlePointerDown(local.x, local.y);
      this.hintTexts[char.id].alpha = 0.25;
    });

    char.root.on('pointermove', (e) => {
      const local = char.root.toLocal(e.global);
      char.handlePointerMove(local.x, local.y);
    });

    char.root.on('pointerup', () => {
      char.handlePointerUp();
      if (this.activeHoldStation === char) {
        this.activeHoldStation = null;
      }
    });
  }

  private releaseHold(): void {
    if (this.activeHoldStation) {
      this.activeHoldStation.handlePointerUp();
      this.activeHoldStation = null;
    }
  }

  public triggerStation(id: StationId): void {
    this.characters[id].triggerPrimaryAction();
    this.hintTexts[id].alpha = 0.25;
  }

  public holdStation(id: StationId, down: boolean): void {
    if (down) {
      this.characters[id].handlePointerDown(0, 0);
      this.hintTexts[id].alpha = 0.25;
    } else {
      this.characters[id].handlePointerUp();
    }
  }

  private triggerGlobalCandyParty(): void {
    this.sound.playCelebration();
    this.particles.emitCandy(this.width * 0.5, this.height * 0.32);
    this.particles.emitSparkles(this.width * 0.5, this.height * 0.45, 12);
    for (const c of this.orderedList) {
      c.triggerCelebration(1.5);
    }
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    for (const c of this.orderedList) {
      c.setReducedMotion(reduced);
    }
  }

  public layout(width: number, height: number): void {
    this.width = width;
    this.height = height;

    this.floorGraphics.clear();
    this.centerEmblem.clear();

    const isMobile = width < 820;
    const horizonY = isMobile ? height * 0.14 : height * 0.2;

    // Subtle warm diorama floor zone
    this.floorGraphics
      .rect(0, 0, width, horizonY)
      .fill({ color: 0xfff8ef });
    this.floorGraphics
      .rect(0, horizonY, width, height - horizonY)
      .fill({ color: 0xf9efe2, alpha: 0.72 });
    this.floorGraphics
      .moveTo(0, horizonY)
      .lineTo(width, horizonY)
      .stroke({ color: 0x292530, width: 1.5, alpha: 0.08 });

    // Subtle embossed Majin "M" floor watermark in center of gym
    const mx = width * 0.5;
    const my = isMobile ? height * 0.54 : height * 0.57;
    const mr = Math.min(width, height) * (isMobile ? 0.14 : 0.11);
    this.centerEmblem
      .circle(mx, my, mr)
      .fill({ color: 0xaa91df, alpha: 0.09 })
      .stroke({ color: 0x8265c0, width: 2, alpha: 0.12 });
    this.centerEmblem
      .moveTo(mx - mr * 0.48, my + mr * 0.28)
      .lineTo(mx - mr * 0.28, my - mr * 0.3)
      .lineTo(mx, my + mr * 0.1)
      .lineTo(mx + mr * 0.28, my - mr * 0.3)
      .lineTo(mx + mr * 0.48, my + mr * 0.28)
      .stroke({ color: 0x8265c0, width: 5, alpha: 0.14, cap: 'round', join: 'round' });

    if (isMobile) {
      // 2x2 coherent mobile layout with zero horizontal overflow
      const scale = Math.min(width / 560, height / 760, 0.88);
      const positions: Record<StationId, { x: number; y: number }> = {
        pullup: { x: width * 0.27, y: height * 0.31 },
        boxing: { x: width * 0.73, y: height * 0.31 },
        cardio: { x: width * 0.27, y: height * 0.71 },
        bench: { x: width * 0.73, y: height * 0.71 },
      };

      for (const id of Object.keys(positions) as StationId[]) {
        const p = positions[id];
        this.drawMat(p.x, p.y + 106 * scale, 118 * scale, 34 * scale);
        this.characters[id].root.position.set(p.x, p.y);
        this.characters[id].root.scale.set(scale);
        this.hintTexts[id].position.set(p.x, p.y + 150 * scale);
      }
    } else {
      // Staggered 4-station desktop diorama (upper back row + lower front row)
      const scaleBack = Math.min(width / 1200, height / 760, 1.05) * 0.92;
      const scaleFront = Math.min(width / 1200, height / 760, 1.05) * 1.02;

      const positions: Record<StationId, { x: number; y: number; s: number }> = {
        pullup: { x: width * 0.26, y: height * 0.34, s: scaleBack },
        boxing: { x: width * 0.74, y: height * 0.35, s: scaleBack },
        cardio: { x: width * 0.24, y: height * 0.71, s: scaleFront },
        bench: { x: width * 0.76, y: height * 0.71, s: scaleFront },
      };

      for (const id of Object.keys(positions) as StationId[]) {
        const p = positions[id];
        this.drawMat(p.x, p.y + 112 * p.s, 146 * p.s, 40 * p.s);
        this.characters[id].root.position.set(p.x, p.y);
        this.characters[id].root.scale.set(p.s);
        this.hintTexts[id].position.set(p.x, p.y + 160 * p.s);
      }
    }
  }

  private drawMat(x: number, y: number, rx: number, ry: number): void {
    this.floorGraphics
      .ellipse(x, y, rx, ry)
      .fill({ color: 0xaa91df, alpha: 0.14 })
      .stroke({ color: 0x8265c0, width: 2, alpha: 0.16 });
  }

  public update(dt: number): void {
    this.time += dt;

    // Gentle pointer-driven diorama parallax
    if (!this.reducedMotion) {
      const targetParallaxX = -this.pointerNormX * 6;
      const targetParallaxY = -this.pointerNormY * 4;
      this.floorLayer.position.x += (targetParallaxX * 0.5 - this.floorLayer.position.x) * Math.min(1, dt * 5);
      this.floorLayer.position.y += (targetParallaxY * 0.5 - this.floorLayer.position.y) * Math.min(1, dt * 5);
      this.stationLayer.position.x += (targetParallaxX - this.stationLayer.position.x) * Math.min(1, dt * 5);
      this.stationLayer.position.y += (targetParallaxY - this.stationLayer.position.y) * Math.min(1, dt * 5);
    }

    // Ambient floating sparkles
    for (const dot of this.ambientDots) {
      dot.sprite.position.set(
        dot.baseX * this.width + Math.sin(this.time * dot.speed + dot.phase) * 14,
        dot.baseY * this.height + Math.cos(this.time * dot.speed * 0.8 + dot.phase) * 10,
      );
      dot.sprite.alpha = 0.16 + (Math.sin(this.time * 1.4 + dot.phase) + 1) * 0.12;
    }

    for (const c of this.orderedList) {
      c.update(dt);
    }
    this.particles.update(dt);
  }

  public reset(): void {
    this.totalReps = 0;
    this.lastCandyMilestone = 0;
    this.particles.clear();
    for (const c of this.orderedList) {
      c.reset();
      this.hintTexts[c.id].alpha = 0.62;
    }
  }

  public recordError(msg: string): void {
    this.errors.push(msg);
  }

  public getDebugSnapshot(fps: number): GymDebugSnapshot {
    const stations = {} as Record<StationId, StationStatusSnapshot>;
    for (const c of this.orderedList) {
      stations[c.id] = c.getSnapshot();
    }
    return {
      fps,
      totalReps: this.totalReps,
      soundEnabled: this.sound.isEnabled,
      reducedMotion: this.reducedMotion,
      texturesLoaded: this.assets.count,
      stations,
      errors: [...this.errors],
    };
  }

  public destroy(): void {
    if (this.stageEl) {
      this.stageEl.removeAllListeners();
      this.stageEl = null;
    }
    for (const c of this.orderedList) {
      c.destroy();
    }
    this.particles.destroy();
    this.root.destroy({ children: true });
  }
}
