import { Application, Ticker } from 'pixi.js';

export interface PixiAppOptions {
  host: HTMLElement;
  background?: string;
  onResize?: (width: number, height: number) => void;
  onTick?: (dt: number) => void;
}

export class PixiAppManager {
  public readonly app: Application;
  private resizeObserver: ResizeObserver | null = null;
  private readonly host: HTMLElement;
  private readonly onResize?: (width: number, height: number) => void;
  private readonly onTick?: (dt: number) => void;
  private tickCallback: ((ticker: Ticker) => void) | null = null;
  private visibilityHandler: (() => void) | null = null;
  private destroyed = false;

  // Rolling FPS measurement
  private frameTimes: number[] = [];
  private measuredFps = 60;

  constructor(options: PixiAppOptions) {
    this.app = new Application();
    this.host = options.host;
    this.onResize = options.onResize;
    this.onTick = options.onTick;
  }

  public async init(background = '#FFF8EF'): Promise<void> {
    const width = Math.max(320, this.host.clientWidth || window.innerWidth);
    const height = Math.max(320, this.host.clientHeight || window.innerHeight);

    await this.app.init({
      width,
      height,
      background,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      powerPreference: 'high-performance',
    });

    if (this.destroyed) return;

    this.app.canvas.style.display = 'block';
    this.app.canvas.style.width = '100%';
    this.app.canvas.style.height = '100%';
    this.app.canvas.style.touchAction = 'none';
    this.host.appendChild(this.app.canvas);

    this.app.stage.eventMode = 'static';
    this.app.stage.hitArea = this.app.screen;

    this.tickCallback = (ticker: Ticker) => {
      const dt = Math.min(ticker.deltaMS / 1000, 0.05);
      this.recordFrame(ticker.deltaMS);
      this.onTick?.(dt);
    };
    this.app.ticker.add(this.tickCallback);

    this.resizeObserver = new ResizeObserver(() => {
      this.handleResize();
    });
    this.resizeObserver.observe(this.host);

    this.visibilityHandler = () => {
      if (document.hidden) {
        this.app.ticker.stop();
      } else {
        this.app.ticker.start();
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);

    this.handleResize();
  }

  private handleResize(): void {
    if (this.destroyed) return;
    const width = Math.max(320, this.host.clientWidth || window.innerWidth);
    const height = Math.max(320, this.host.clientHeight || window.innerHeight);
    this.app.renderer.resize(width, height);
    this.app.stage.hitArea = this.app.screen;
    this.onResize?.(width, height);
  }

  private recordFrame(deltaMs: number): void {
    if (deltaMs <= 0) return;
    this.frameTimes.push(deltaMs);
    if (this.frameTimes.length > 45) {
      this.frameTimes.shift();
    }
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.measuredFps = Math.round(1000 / Math.max(1, avg));
  }

  public get fps(): number {
    return this.measuredFps;
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;

    if (this.tickCallback) {
      this.app.ticker.remove(this.tickCallback);
      this.tickCallback = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    this.app.destroy(true, { children: true });
  }
}
