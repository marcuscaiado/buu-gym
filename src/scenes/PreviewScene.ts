import { Container, Graphics, Text } from 'pixi.js';
import type { SoundEngine } from '../audio/SoundEngine';
import type { BaseCharacter } from '../characters/BaseCharacter';
import { BenchBuu } from '../characters/BenchBuu';
import { BoxingBuu } from '../characters/BoxingBuu';
import { CardioBuu } from '../characters/CardioBuu';
import { PullupBuu } from '../characters/PullupBuu';
import { ParticleSystem } from '../effects/ParticleSystem';
import type { AssetManager } from '../engine/assets/AssetManager';

export class PreviewScene {
  public readonly root = new Container();
  private readonly particles: ParticleSystem;
  private readonly characters: BaseCharacter[] = [];
  private readonly labels: Text[] = [];
  private readonly frames = new Graphics();

  constructor(assets: AssetManager, sound: SoundEngine) {
    this.particles = new ParticleSystem(assets);
    this.root.addChild(this.frames);

    const ctx = { assets, particles: this.particles, sound };
    this.characters.push(
      new PullupBuu(ctx),
      new CardioBuu(ctx),
      new BenchBuu(ctx),
      new BoxingBuu(ctx),
    );

    const titles = ['01. PULL-UP BUU', '02. CARDIO BUU', '03. BENCH BUU', '04. BOXING BUU'];
    this.characters.forEach((char, idx) => {
      this.root.addChild(char.root);
      char.root.on('pointerdown', (e) => {
        const local = char.root.toLocal(e.global);
        char.handlePointerDown(local.x, local.y);
      });
      char.root.on('pointermove', (e) => {
        const local = char.root.toLocal(e.global);
        char.handlePointerMove(local.x, local.y);
      });
      char.root.on('pointerup', () => char.handlePointerUp());
      char.root.on('pointerupoutside', () => char.handlePointerUp());

      const label = new Text({
        text: titles[idx],
        style: {
          fontFamily: 'Fredoka, M PLUS Rounded 1c, sans-serif',
          fontSize: 15,
          fontWeight: '700',
          fill: '#292530',
          letterSpacing: 1.2,
        },
      });
      label.anchor.set(0.5);
      this.labels.push(label);
      this.root.addChild(label);
    });

    this.root.addChild(this.particles.container);
  }

  public layout(width: number, height: number): void {
    this.frames.clear();
    const cols = width >= 920 ? 4 : 2;
    const rows = Math.ceil(4 / cols);
    const cellW = width / cols;
    const cellH = (height - 70) / rows;
    const scale = Math.min(cellW / 310, cellH / 320, 1.18);

    this.characters.forEach((char, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const cx = (c + 0.5) * cellW;
      const cy = 54 + (r + 0.5) * cellH;

      this.frames
        .roundRect(c * cellW + 16, 54 + r * cellH + 14, cellW - 32, cellH - 28, 22)
        .fill({ color: 0xf5f2ed, alpha: 0.7 })
        .stroke({ color: 0x292530, width: 1.5, alpha: 0.14 });

      char.root.position.set(cx, cy);
      char.root.scale.set(scale);
      this.labels[idx].position.set(cx, 54 + r * cellH + cellH - 30);
    });
  }

  public update(dt: number): void {
    for (const c of this.characters) {
      c.update(dt);
    }
    this.particles.update(dt);
  }

  public destroy(): void {
    for (const c of this.characters) {
      c.destroy();
    }
    this.particles.destroy();
    this.root.destroy({ children: true });
  }
}
