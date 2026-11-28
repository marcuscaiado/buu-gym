import { Container, Graphics, Rectangle } from 'pixi.js';
import type { SoundEngine } from '../audio/SoundEngine';
import type { BaseCharacter } from '../characters/BaseCharacter';
import { BenchBuu } from '../characters/BenchBuu';
import { BoxingBuu } from '../characters/BoxingBuu';
import { CardioBuu } from '../characters/CardioBuu';
import { PullupBuu } from '../characters/PullupBuu';
import { ParticleSystem } from '../effects/ParticleSystem';
import type { AssetManager } from '../engine/assets/AssetManager';
import type { GymDebugSnapshot, StationId, StationStatusSnapshot } from '../types/gym';

interface KineticWave {
  active: boolean;
  progress: number;
  duration: number;
  power: number;
  kind: 'normal' | 'exhausted' | 'hold';
}

interface TileRig {
  id: StationId;
  bgColor: number;
  accentColor: number;
  container: Container;
  bgGraphic: Graphics;
  dotGrid: Graphics;
  kineticGraphic: Graphics;
  maskGraphic: Graphics;
  hoverVeil: Graphics;
  rect: { x: number; y: number; w: number; h: number };
  waves: KineticWave[];
  hoverAlpha: number;
}

const TILE_PALETTE: Record<StationId, { bg: number; accent: number }> = {
  pullup: { bg: 0xf5f2ed, accent: 0xf39ab7 },
  boxing: { bg: 0xffd44f, accent: 0x18151d },
  cardio: { bg: 0xf39ab7, accent: 0xfff8ef },
  bench: { bg: 0xaa91df, accent: 0xffd44f },
};

export class GymScene {
  public readonly root = new Container();
  private readonly tilesLayer = new Container();
  private readonly particles: ParticleSystem;

  private readonly characters: Record<StationId, BaseCharacter>;
  private readonly orderedList: BaseCharacter[];
  private readonly tiles: Record<StationId, TileRig>;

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
  private stageEl: Container | null = null;
  private holdPulseCooldown = 0;

  constructor(assets: AssetManager, sound: SoundEngine, stage: Container) {
    this.assets = assets;
    this.sound = sound;
    this.stageEl = stage;
    this.particles = new ParticleSystem(assets);

    this.root.addChild(this.tilesLayer, this.particles.container);

    const onRepComplete = () => {
      this.totalReps += 1;
      if (this.totalReps >= this.lastCandyMilestone + 15) {
        this.lastCandyMilestone = this.totalReps;
        this.triggerGlobalCandyParty();
      }
    };

    const onKineticPulse = (
      station: StationId,
      power: number,
      kind: 'normal' | 'exhausted' | 'hold' = 'normal',
    ) => {
      this.spawnTileWave(station, power, kind);
    };

    const ctx = { assets, particles: this.particles, sound, onRepComplete, onKineticPulse };
    const pullup = new PullupBuu(ctx);
    const cardio = new CardioBuu(ctx);
    const bench = new BenchBuu(ctx);
    const boxing = new BoxingBuu(ctx);

    this.characters = { pullup, boxing, cardio, bench };
    this.orderedList = [pullup, boxing, cardio, bench];

    this.tiles = {} as Record<StationId, TileRig>;
    for (const char of this.orderedList) {
      const pal = TILE_PALETTE[char.id];
      const container = new Container();
      const bgGraphic = new Graphics();
      const dotGrid = new Graphics();
      const kineticGraphic = new Graphics();
      const maskGraphic = new Graphics();
      const hoverVeil = new Graphics();

      container.mask = maskGraphic;
      container.eventMode = 'static';
      container.cursor = 'pointer';

      container.addChild(
        bgGraphic,
        dotGrid,
        kineticGraphic,
        hoverVeil,
        char.root,
        char.counterText,
        maskGraphic,
      );
      this.tilesLayer.addChild(container);

      const tile: TileRig = {
        id: char.id,
        bgColor: pal.bg,
        accentColor: pal.accent,
        container,
        bgGraphic,
        dotGrid,
        kineticGraphic,
        maskGraphic,
        hoverVeil,
        rect: { x: 0, y: 0, w: 300, h: 300 },
        waves: [],
        hoverAlpha: 0,
      };
      this.tiles[char.id] = tile;
      this.bindTileInput(tile, char);
    }

    stage.on('pointermove', (e) => {
      for (const c of this.orderedList) {
        c.setPointerAwareness(e.global.x, e.global.y);
      }
    });
    stage.on('pointerup', () => this.releaseHold());
    stage.on('pointerupoutside', () => this.releaseHold());
  }

  private bindTileInput(tile: TileRig, char: BaseCharacter): void {
    tile.container.on('pointerover', () => {
      tile.hoverAlpha = 1;
    });
    tile.container.on('pointerout', () => {
      tile.hoverAlpha = 0;
    });
    tile.container.on('pointerdown', (e) => {
      e.stopPropagation();
      const local = char.root.toLocal(e.global);
      this.activeHoldStation = char;
      char.handlePointerDown(local.x, local.y);
      this.spawnTileWave(char.id, 0.55, 'normal');
    });
    tile.container.on('pointermove', (e) => {
      const local = char.root.toLocal(e.global);
      char.handlePointerMove(local.x, local.y);
    });
    tile.container.on('pointerup', () => {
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

  private spawnTileWave(
    id: StationId,
    power: number,
    kind: 'normal' | 'exhausted' | 'hold' = 'normal',
  ): void {
    const tile = this.tiles[id];
    const slot = tile.waves.find((w) => !w.active);
    if (slot) {
      slot.active = true;
      slot.progress = 0;
      slot.duration = kind === 'exhausted' ? 0.72 : 0.52;
      slot.power = power;
      slot.kind = kind;
    } else if (tile.waves.length < 10) {
      tile.waves.push({
        active: true,
        progress: 0,
        duration: kind === 'exhausted' ? 0.72 : 0.52,
        power,
        kind,
      });
    }
  }

  public triggerStation(id: StationId): void {
    this.characters[id].triggerPrimaryAction();
    this.spawnTileWave(id, 0.65, 'normal');
  }

  public holdStation(id: StationId, down: boolean): void {
    if (down) {
      this.characters[id].handlePointerDown(0, 0);
      this.spawnTileWave(id, 0.6, 'hold');
    } else {
      this.characters[id].handlePointerUp();
    }
  }

  private triggerGlobalCandyParty(): void {
    this.sound.playCelebration();
    this.particles.emitCandy(this.width * 0.5, this.height * 0.34);
    this.particles.emitSparkles(this.width * 0.5, this.height * 0.5, 14);
    for (const c of this.orderedList) {
      c.triggerCelebration(1.5);
      this.spawnTileWave(c.id, 1.1, 'normal');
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

    const isMobile = width < 760;
    const headerH = isMobile ? 48 : 54;
    const gutter = 6;

    const availW = Math.max(240, width - gutter * 3);
    const availH = Math.max(240, height - headerH - gutter * 2);
    const tileW = Math.floor(availW / 2);
    const tileH = Math.floor(availH / 2);

    const gridOrder: { id: StationId; col: number; row: number }[] = [
      { id: 'pullup', col: 0, row: 0 },
      { id: 'boxing', col: 1, row: 0 },
      { id: 'cardio', col: 0, row: 1 },
      { id: 'bench', col: 1, row: 1 },
    ];

    for (const item of gridOrder) {
      const tx = gutter + item.col * (tileW + gutter);
      const ty = headerH + item.row * (tileH + gutter);
      const tile = this.tiles[item.id];
      tile.rect = { x: tx, y: ty, w: tileW, h: tileH };
      tile.container.position.set(tx, ty);
      tile.container.hitArea = new Rectangle(0, 0, tileW, tileH);

      tile.bgGraphic.clear().rect(0, 0, tileW, tileH).fill({ color: tile.bgColor });
      tile.maskGraphic.clear().rect(0, 0, tileW, tileH).fill({ color: 0xffffff });
      tile.hoverVeil.clear().rect(0, 0, tileW, tileH).fill({ color: 0xffffff, alpha: 0.08 });
      tile.hoverVeil.alpha = 0;

      // Subtle AIDN dot-grid paper texture
      tile.dotGrid.clear();
      const step = isMobile ? 16 : 20;
      for (let gy = step * 0.5; gy < tileH; gy += step) {
        for (let gx = step * 0.5; gx < tileW; gx += step) {
          tile.dotGrid.circle(gx, gy, 1.1).fill({ color: 0x141418, alpha: 0.07 });
        }
      }

      const char = this.characters[item.id];
      // Confident generous scale inside each clipped tile
      const scale = isMobile
        ? Math.min(tileW / 245, tileH / 265, 0.96)
        : Math.min(tileW / 320, tileH / 275, 1.24);

      char.root.position.set(tileW * 0.5, tileH * 0.52);
      char.root.scale.set(scale);
      char.counterText.position.set(tileW - 14, tileH - 12);
    }
  }

  public update(dt: number): void {
    this.time += dt;

    // Periodic pulse while holding bench press
    const benchState = this.characters.bench.fsm.state;
    if (benchState === 'effort') {
      this.holdPulseCooldown -= dt;
      if (this.holdPulseCooldown <= 0) {
        this.holdPulseCooldown = 0.24;
        this.spawnTileWave('bench', 0.45 + this.characters.bench.getIntensity() * 0.5, 'hold');
      }
    } else {
      this.holdPulseCooldown = 0;
    }

    for (const char of this.orderedList) {
      char.update(dt);
      const tile = this.tiles[char.id];
      tile.hoverVeil.alpha += (tile.hoverAlpha - tile.hoverVeil.alpha) * Math.min(1, dt * 10);
      this.renderTileKinetics(tile, char, dt);
    }

    this.particles.update(dt);
  }

  private renderTileKinetics(tile: TileRig, char: BaseCharacter, dt: number): void {
    const g = tile.kineticGraphic;
    g.clear();
    const { w, h } = tile.rect;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.hypot(w, h) * 0.52;

    // Continuous Cardio speed-grid + AIDN-style audio waveform bars
    if (char.id === 'cardio') {
      const intensity = char.getIntensity();
      const barCount = 22;
      const barSpan = w / barCount;
      const baseAmp = 10 + intensity * 58;
      const scroll = this.time * (3.2 + intensity * 12);

      for (let i = 0; i < barCount; i++) {
        const wave =
          Math.abs(Math.sin(scroll + i * 0.55) * Math.cos(scroll * 0.45 + i * 0.25)) * baseAmp +
          6;
        g.rect(i * barSpan + 2, h - wave, Math.max(2, barSpan - 4), wave).fill({
          color: 0xfff8ef,
          alpha: 0.22 + intensity * 0.28,
        });
      }

      if (intensity > 0.16) {
        const lineCount = 6;
        for (let i = 0; i < lineCount; i++) {
          const ly = ((i + 0.5) / lineCount) * h;
          const lx = ((w - ((this.time * (260 + intensity * 540) + i * 110) % (w + 160))) + w) % w;
          g.rect(lx - 50, ly, 90 + intensity * 70, 2.5).fill({
            color: 0x292530,
            alpha: 0.12 + intensity * 0.2,
          });
        }
      }
    }

    // Discrete expanding rings, rays & warning stripes on actions
    for (const wv of tile.waves) {
      if (!wv.active) continue;
      wv.progress += dt / wv.duration;
      if (wv.progress >= 1) {
        wv.active = false;
        continue;
      }

      const t = wv.progress;
      const easeOut = 1 - (1 - t) * (1 - t);
      const alpha = (1 - t) * 0.55;

      if (wv.kind === 'exhausted') {
        // Bold AIDN diagonal alert bars
        const stripes = 6;
        const stripeW = w / stripes;
        for (let i = 0; i < stripes; i += 2) {
          g.rect(i * stripeW, 0, stripeW * 0.65, h).fill({
            color: 0x292530,
            alpha: alpha * 0.22,
          });
        }
      } else if (tile.id === 'boxing') {
        // Radial comic rays + expanding shockwave ring from punching ball side
        const bx = cx - w * 0.14;
        const by = cy - h * 0.04;
        const r = 24 + easeOut * maxR * 0.85;
        g.circle(bx, by, r).stroke({ color: 0xffffff, width: 6 * (1 - t), alpha: alpha * 1.1 });
        g.circle(bx, by, r * 0.72).stroke({ color: 0x18151d, width: 3 * (1 - t), alpha });

        const rayCount = 10;
        for (let i = 0; i < rayCount; i++) {
          const ang = (Math.PI * 2 * i) / rayCount + 0.18;
          const r0 = 28 + easeOut * maxR * 0.45;
          const r1 = r0 + 26 * (1 - t);
          g.moveTo(bx + Math.cos(ang) * r0, by + Math.sin(ang) * r0)
            .lineTo(bx + Math.cos(ang) * r1, by + Math.sin(ang) * r1)
            .stroke({ color: 0x18151d, width: 3.5, alpha: alpha * 0.9, cap: 'round' });
        }
      } else {
        // Expanding geometric ring + pop-square pulse
        const r = 26 + easeOut * maxR * 0.8;
        g.circle(cx, cy, r).stroke({
          color: tile.accentColor,
          width: 7 * (1 - t) + 1.5,
          alpha,
        });
      }
    }
  }

  public reset(): void {
    this.totalReps = 0;
    this.lastCandyMilestone = 0;
    this.particles.clear();
    for (const c of this.orderedList) {
      c.reset();
      this.tiles[c.id].waves.forEach((w) => {
        w.active = false;
      });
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
