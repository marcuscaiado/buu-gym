import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { AssetManager } from '../engine/assets/AssetManager';

interface Particle {
  display: Sprite | Graphics;
  active: boolean;
  vx: number;
  vy: number;
  gravity: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  fadeOut: boolean;
}

export class ParticleSystem {
  public readonly container = new Container();
  private readonly spritePool: Particle[] = [];
  private readonly linePool: Particle[] = [];
  private readonly assets: AssetManager;

  constructor(assets: AssetManager) {
    this.assets = assets;
    this.container.eventMode = 'none';
  }

  private acquireSprite(texture: Texture): Particle {
    const found = this.spritePool.find((p) => !p.active);
    if (found) {
      (found.display as Sprite).texture = texture;
      found.display.visible = true;
      found.active = true;
      return found;
    }

    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5);
    this.container.addChild(sprite);
    const p: Particle = {
      display: sprite,
      active: true,
      vx: 0,
      vy: 0,
      gravity: 0,
      rotSpeed: 0,
      life: 0,
      maxLife: 0.6,
      startScale: 1,
      endScale: 0.5,
      fadeOut: true,
    };
    this.spritePool.push(p);
    return p;
  }

  private acquireLine(): Particle {
    const found = this.linePool.find((p) => !p.active);
    if (found) {
      found.display.visible = true;
      found.active = true;
      return found;
    }

    const g = new Graphics();
    g.roundRect(-18, -2, 36, 4, 2).fill({ color: 0x292530, alpha: 0.55 });
    this.container.addChild(g);
    const p: Particle = {
      display: g,
      active: true,
      vx: 0,
      vy: 0,
      gravity: 0,
      rotSpeed: 0,
      life: 0,
      maxLife: 0.35,
      startScale: 1,
      endScale: 0.8,
      fadeOut: true,
    };
    this.linePool.push(p);
    return p;
  }

  public emitSweat(x: number, y: number, count = 2): void {
    const tex = this.assets.get('fx_sweat');
    for (let i = 0; i < count; i++) {
      const p = this.acquireSprite(tex);
      const dir = i % 2 === 0 ? -1 : 1;
      p.display.position.set(x + dir * (12 + Math.random() * 14), y - 6);
      p.display.rotation = dir * 0.45;
      p.vx = dir * (45 + Math.random() * 65);
      p.vy = -80 - Math.random() * 60;
      p.gravity = 320;
      p.rotSpeed = dir * 1.8;
      p.life = 0;
      p.maxLife = 0.55 + Math.random() * 0.25;
      p.startScale = 0.36 + Math.random() * 0.14;
      p.endScale = 0.14;
      p.fadeOut = true;
    }
  }

  public emitImpactStars(x: number, y: number, count = 4): void {
    const tex = this.assets.get('fx_impact_star');
    for (let i = 0; i < count; i++) {
      const p = this.acquireSprite(tex);
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 110 + Math.random() * 90;
      p.display.position.set(x, y);
      p.display.rotation = Math.random() * Math.PI;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 30;
      p.gravity = 180;
      p.rotSpeed = (Math.random() - 0.5) * 8;
      p.life = 0;
      p.maxLife = 0.42 + Math.random() * 0.16;
      p.startScale = 0.45;
      p.endScale = 0.1;
      p.fadeOut = true;
    }
  }

  public emitSparkles(x: number, y: number, count = 5): void {
    const tex = this.assets.get('fx_sparkle');
    for (let i = 0; i < count; i++) {
      const p = this.acquireSprite(tex);
      p.display.position.set(x + (Math.random() - 0.5) * 70, y + (Math.random() - 0.5) * 40);
      p.display.rotation = Math.random() * 0.5;
      p.vx = (Math.random() - 0.5) * 45;
      p.vy = -50 - Math.random() * 55;
      p.gravity = -10;
      p.rotSpeed = (Math.random() - 0.5) * 3;
      p.life = 0;
      p.maxLife = 0.65 + Math.random() * 0.3;
      p.startScale = 0.32 + Math.random() * 0.2;
      p.endScale = 0.05;
      p.fadeOut = true;
    }
  }

  public emitSpeedLines(x: number, y: number, direction = -1, count = 2): void {
    for (let i = 0; i < count; i++) {
      const p = this.acquireLine();
      p.display.position.set(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 60);
      p.display.rotation = 0;
      p.vx = direction * (240 + Math.random() * 140);
      p.vy = (Math.random() - 0.5) * 20;
      p.gravity = 0;
      p.rotSpeed = 0;
      p.life = 0;
      p.maxLife = 0.24 + Math.random() * 0.12;
      p.startScale = 0.8 + Math.random() * 0.5;
      p.endScale = 0.2;
      p.fadeOut = true;
    }
  }

  public emitAnger(x: number, y: number): void {
    const p = this.acquireSprite(this.assets.get('fx_anger'));
    p.display.position.set(x, y);
    p.display.rotation = 0.15;
    p.vx = 0;
    p.vy = -14;
    p.gravity = 0;
    p.rotSpeed = 0.4;
    p.life = 0;
    p.maxLife = 0.9;
    p.startScale = 0.42;
    p.endScale = 0.52;
    p.fadeOut = true;
  }

  public emitZzz(x: number, y: number): void {
    const p = this.acquireSprite(this.assets.get('fx_zzz'));
    p.display.position.set(x, y);
    p.display.rotation = -0.1;
    p.vx = 18;
    p.vy = -26;
    p.gravity = -4;
    p.rotSpeed = 0.18;
    p.life = 0;
    p.maxLife = 1.4;
    p.startScale = 0.38;
    p.endScale = 0.62;
    p.fadeOut = true;
  }

  public emitCandy(x: number, y: number): void {
    const p = this.acquireSprite(this.assets.get('fx_candy'));
    p.display.position.set(x, y);
    p.display.rotation = -0.3;
    p.vx = (Math.random() - 0.5) * 80;
    p.vy = -180;
    p.gravity = 380;
    p.rotSpeed = 3.2;
    p.life = 0;
    p.maxLife = 1.3;
    p.startScale = 0.65;
    p.endScale = 0.55;
    p.fadeOut = true;
  }

  public update(dt: number): void {
    const clamped = Math.min(dt, 0.05);
    const step = (list: Particle[]) => {
      for (const p of list) {
        if (!p.active) continue;
        p.life += clamped;
        if (p.life >= p.maxLife) {
          p.active = false;
          p.display.visible = false;
          continue;
        }
        const t = p.life / p.maxLife;
        p.vy += p.gravity * clamped;
        p.display.x += p.vx * clamped;
        p.display.y += p.vy * clamped;
        p.display.rotation += p.rotSpeed * clamped;
        const scale = p.startScale + (p.endScale - p.startScale) * t;
        p.display.scale.set(scale);
        p.display.alpha = p.fadeOut ? 1 - t * t : 1;
      }
    };
    step(this.spritePool);
    step(this.linePool);
  }

  public clear(): void {
    for (const p of this.spritePool) {
      p.active = false;
      p.display.visible = false;
    }
    for (const p of this.linePool) {
      p.active = false;
      p.display.visible = false;
    }
  }

  public destroy(): void {
    this.clear();
    this.container.destroy({ children: true });
  }
}
