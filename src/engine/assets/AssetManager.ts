import { Assets, Texture } from 'pixi.js';

export const ASSET_MANIFEST = {
  head_base: '/assets/kawaii/head.svg',
  antenna: '/assets/kawaii/antenna.svg',
  face_idle: '/assets/kawaii/face_idle.svg',
  face_effort: '/assets/kawaii/face_effort.svg',
  face_desperate: '/assets/kawaii/face_desperate.svg',
  face_shout: '/assets/kawaii/face_shout.svg',
  face_celebrate: '/assets/kawaii/face_celebrate.svg',
  face_exhausted: '/assets/kawaii/face_exhausted.svg',

  body_pants: '/assets/kawaii/body_pants.svg',
  body_vest: '/assets/kawaii/body_vest.svg',
  shoe: '/assets/kawaii/shoe.svg',
  mitten: '/assets/kawaii/mitten.svg',
  boxing_glove: '/assets/kawaii/boxing_glove.svg',
  cape_wing: '/assets/kawaii/cape_wing.svg',
  punch_ball: '/assets/kawaii/punch_ball.svg',
  weight_plate: '/assets/kawaii/weight_plate.svg',
  lollipop: '/assets/kawaii/lollipop.svg',
  candy: '/assets/kawaii/candy.svg',
} as const;

export type AssetKey = keyof typeof ASSET_MANIFEST;

export class AssetManager {
  private readonly textures = new Map<AssetKey, Texture>();
  private loadPromise: Promise<void> | null = null;
  private loaded = false;

  public async loadAll(): Promise<void> {
    if (this.loaded) return;
    if (this.loadPromise) return this.loadPromise;

    const entries = Object.entries(ASSET_MANIFEST) as [AssetKey, string][];
    this.loadPromise = Promise.all(
      entries.map(async ([key, url]) => {
        const tex = await Assets.load<Texture>({
          src: url,
          data: { resolution: 2 },
        });
        this.textures.set(key, tex);
      }),
    ).then(() => {
      this.loaded = true;
    });

    return this.loadPromise;
  }

  public get(key: AssetKey): Texture {
    const tex = this.textures.get(key);
    if (!tex) {
      throw new Error(`AssetManager: Texture "${key}" not loaded`);
    }
    return tex;
  }

  public get count(): number {
    return this.textures.size;
  }

  public destroy(): void {
    this.textures.clear();
    this.loadPromise = null;
    this.loaded = false;
  }
}

export const sharedAssets = new AssetManager();
