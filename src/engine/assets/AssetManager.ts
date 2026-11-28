import { Assets, Texture } from 'pixi.js';

export const ASSET_MANIFEST = {
  // Shared modular character parts
  head_base: '/assets/characters/shared/head_base.svg',
  antenna: '/assets/characters/shared/antenna.svg',
  face_idle: '/assets/characters/shared/face_idle.svg',
  face_effort: '/assets/characters/shared/face_effort.svg',
  face_desperate: '/assets/characters/shared/face_desperate.svg',
  face_shout: '/assets/characters/shared/face_shout.svg',
  face_celebrate: '/assets/characters/shared/face_celebrate.svg',
  face_exhausted: '/assets/characters/shared/face_exhausted.svg',

  torso_bare: '/assets/characters/shared/torso_bare.png',
  trousers: '/assets/characters/shared/trousers.png',
  arm_upper: '/assets/characters/shared/arm_upper.png',
  arm_forearm: '/assets/characters/shared/arm_forearm.png',
  glove_grip: '/assets/characters/shared/glove_grip.png',
  leg_boot: '/assets/characters/shared/leg_boot.png',

  // Station-specific character parts
  torso_vest: '/assets/characters/cardio/torso_vest.png',
  cape_left: '/assets/characters/cardio/cape_left.png',
  cape_right: '/assets/characters/cardio/cape_right.png',
  cape_knot: '/assets/characters/cardio/cape_knot.png',

  bench_body: '/assets/characters/bench/bench_body.svg',
  boot_sole: '/assets/characters/bench/boot_sole.svg',
  glove_boxing: '/assets/characters/boxing/glove_boxing.png',

  // Equipment
  treadmill_frame: '/assets/equipment/treadmill_frame.png',
  bench_pad: '/assets/equipment/bench_pad.svg',
  weight_plate_stack: '/assets/equipment/weight_plate_stack.svg',
  pullup_post: '/assets/equipment/pullup_post.svg',
  base_rect: '/assets/equipment/base_rect.svg',
  base_circle: '/assets/equipment/base_circle.svg',
  base_purple: '/assets/equipment/base_purple.svg',
  punch_ball: '/assets/equipment/punch_ball.svg',

  // Effects
  fx_sweat: '/assets/effects/sweat.svg',
  fx_impact_star: '/assets/effects/impact_star.svg',
  fx_sparkle: '/assets/effects/sparkle.svg',
  fx_candy: '/assets/effects/candy.svg',
  fx_lollipop: '/assets/effects/lollipop.svg',
  fx_anger: '/assets/effects/anger.svg',
  fx_zzz: '/assets/effects/zzz.svg',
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
        const isSvg = url.endsWith('.svg');
        const tex = await Assets.load<Texture>({
          src: url,
          data: isSvg ? { resolution: 2 } : undefined,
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
