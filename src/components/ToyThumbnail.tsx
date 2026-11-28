import React, { useEffect, useRef } from 'react';
import { ASSET_MANIFEST, type AssetKey } from '../engine/assets/AssetManager';
import type { ToyDescriptor } from '../data/toys';

// Shared HTMLImageElement cache for zero-overhead Canvas 2D animated thumbnails
const imageCache = new Map<AssetKey, Promise<HTMLImageElement>>();

function loadHtmlImage(key: AssetKey): Promise<HTMLImageElement> {
  const existing = imageCache.get(key);
  if (existing) return existing;

  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = ASSET_MANIFEST[key];
  });
  imageCache.set(key, p);
  return p;
}

const PREVIEW_KEYS: AssetKey[] = [
  'head_base',
  'antenna',
  'face_idle',
  'face_effort',
  'face_celebrate',
  'torso_bare',
  'torso_vest',
  'trousers',
  'glove_grip',
  'glove_boxing',
  'leg_boot',
  'cape_left',
  'cape_right',
  'cape_knot',
  'treadmill_frame',
  'bench_body',
  'boot_sole',
  'bench_pad',
  'weight_plate_stack',
  'pullup_post',
  'base_rect',
  'base_circle',
  'base_purple',
  'punch_ball',
  'fx_lollipop',
  'fx_candy',
];

function drawCentered(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  scaleX: number,
  scaleY = scaleX,
  rot = 0,
  anchorX = 0.5,
  anchorY = 0.5,
): void {
  ctx.save();
  ctx.translate(x, y);
  if (rot !== 0) ctx.rotate(rot);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(img, -img.width * anchorX, -img.height * anchorY);
  ctx.restore();
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  width = 16,
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.strokeStyle = '#281C2A';
  ctx.lineWidth = width + 7;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.strokeStyle = '#F8A0B4';
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

interface ToyThumbnailProps {
  toy: ToyDescriptor;
  reducedMotion: boolean;
  onSelect: (toy: ToyDescriptor) => void;
}

export const ToyThumbnail: React.FC<ToyThumbnailProps> = ({ toy, reducedMotion, onSelect }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoveredRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;
    const loaded = new Map<AssetKey, HTMLImageElement>();

    Promise.all(
      PREVIEW_KEYS.map(async (k) => {
        const img = await loadHtmlImage(k);
        loaded.set(k, img);
      }),
    ).then(() => {
      if (cancelled) return;
      let t = Math.random() * 6;
      let last = performance.now();

      const renderFrame = (now: number) => {
        if (cancelled) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const speedMul = reducedMotion ? 0.15 : hoveredRef.current ? 1.85 : 1;
        t += dt * speedMul;

        const w = 360;
        const h = 225;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = toy.tileColor;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.translate(w * 0.5, h * 0.54);
        ctx.scale(0.68, 0.68);

        // Soft contact shadow
        ctx.fillStyle = 'rgba(40, 28, 42, 0.12)';
        ctx.beginPath();
        ctx.ellipse(0, 112, 108, 17, 0, 0, Math.PI * 2);
        ctx.fill();

        const g = (k: AssetKey) => loaded.get(k)!;

        if (toy.id === 'pullup') {
          const pull = (Math.sin(t * 2.4) + 1) * 0.5;
          const bodyY = 6 - pull * 42;
          drawCentered(ctx, g('base_rect'), 0, 108, 0.62);
          drawCentered(ctx, g('pullup_post'), -106, 94, 0.78, 0.78, 0, 0.5, 1);
          drawCentered(ctx, g('pullup_post'), 106, 94, 0.78, 0.78, 0, 0.5, 1);

          // Bar
          ctx.fillStyle = '#D8DCE6';
          ctx.strokeStyle = '#281C2A';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(-110, -109, 220, 12, 6);
          ctx.fill();
          ctx.stroke();

          drawLimb(ctx, -34, bodyY - 18, -56, bodyY - 62, -60, -100);
          drawLimb(ctx, 34, bodyY - 18, 56, bodyY - 62, 60, -100);

          drawCentered(ctx, g('leg_boot'), -14, bodyY + 42, -0.33, 0.33, -0.1 + pull * 0.25, 0.5, 0.15);
          drawCentered(ctx, g('leg_boot'), 14, bodyY + 40, 0.33, 0.33, 0.2 - pull * 0.2, 0.5, 0.15);
          drawCentered(ctx, g('trousers'), 0, bodyY + 17, 0.36);
          drawCentered(ctx, g('torso_bare'), 0, bodyY - 6, 0.35 * (1 + pull * 0.06), 0.35 * (1 - pull * 0.06));
          drawCentered(ctx, g('antenna'), -2, bodyY - 78, 0.4, 0.4, Math.sin(t * 2.4 - 0.5) * 0.16, 0.42, 0.92);
          drawCentered(ctx, g('head_base'), 0, bodyY - 46, 0.39);
          drawCentered(ctx, g(pull > 0.65 ? 'face_effort' : 'face_idle'), 0, bodyY - 42, 0.37);
          drawCentered(ctx, g('glove_grip'), -60, -102, -0.22, 0.22);
          drawCentered(ctx, g('glove_grip'), 60, -102, 0.22, 0.22);
        } else if (toy.id === 'boxing') {
          const cycle = (t * 1.15) % 1;
          const strike = cycle < 0.2 ? Math.sin((cycle / 0.2) * Math.PI) : 0;
          const ballX = cycle >= 0.1 ? Math.sin((cycle - 0.1) * 16) * Math.exp(-(cycle - 0.1) * 4.5) * -46 : 0;
          const bounce = Math.abs(Math.sin(t * 4.2)) * 4;

          drawCentered(ctx, g('base_circle'), 0, 96, 0.76);
          // Spring rod & purple ball
          ctx.beginPath();
          ctx.moveTo(-74, 92);
          ctx.quadraticCurveTo(-74 + ballX * 0.25, 44, -74 + ballX, -6 + Math.abs(ballX) * 0.16);
          ctx.strokeStyle = '#281C2A';
          ctx.lineWidth = 14;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.strokeStyle = '#D8DCE6';
          ctx.lineWidth = 7;
          ctx.stroke();

          drawCentered(ctx, g('punch_ball'), -74 + ballX, -6 + Math.abs(ballX) * 0.16, 0.42 * (1 - strike * 0.16), 0.42 * (1 + strike * 0.14));

          const bx = 30 - strike * 18;
          const by = 22 - bounce;
          drawLimb(ctx, bx + 28, by - 12, bx + 42, by + 2, bx + 42, by + 10);
          drawCentered(ctx, g('glove_boxing'), bx + 42, by + 10, 0.25);
          drawCentered(ctx, g('leg_boot'), bx - 16, by + 34, -0.32, 0.32, 0, 0.5, 0.14);
          drawCentered(ctx, g('leg_boot'), bx + 16, by + 36, 0.32, 0.32, 0, 0.5, 0.14);
          drawCentered(ctx, g('trousers'), bx, by + 16, 0.36);
          drawCentered(ctx, g('torso_bare'), bx, by - 8, 0.35);
          drawCentered(ctx, g('antenna'), bx - 2, by - 80, 0.4, 0.4, Math.sin(t * 4.2) * 0.12 - strike * 0.25, 0.42, 0.92);
          drawCentered(ctx, g('head_base'), bx, by - 48, 0.39);
          drawCentered(ctx, g(strike > 0.25 ? 'face_effort' : 'face_idle'), bx, by - 44, 0.37);

          const gx = bx - 26 - strike * 46;
          drawLimb(ctx, bx - 28, by - 14, (bx - 28 + gx) * 0.5, by + 8, gx + 10, by - 2);
          drawCentered(ctx, g('glove_boxing'), gx, by - 4, -0.27 * (1 + strike * 0.15), 0.27 * (1 + strike * 0.15));
        } else if (toy.id === 'bench') {
          const lift = (Math.sin(t * 2.2) + 1) * 0.5;
          const barY = -14 - lift * 36;
          const shake = lift > 0.7 ? Math.sin(t * 36) * 2 : 0;

          drawCentered(ctx, g('bench_pad'), 0, 12, 0.62);
          drawCentered(ctx, g('antenna'), 4, -94, 0.37, 0.37, 0.35 + Math.sin(t * 2.2) * 0.1, 0.42, 0.92);
          drawCentered(ctx, g('head_base'), 0, -68, 0.37);
          drawCentered(ctx, g(lift > 0.65 ? 'face_effort' : 'face_idle'), 0, -64, 0.35);
          drawCentered(ctx, g('bench_body'), 0, 14, 0.53 * (1 + lift * 0.04), 0.53 * (1 - lift * 0.04));
          drawCentered(ctx, g('boot_sole'), -34, 62, 0.41, 0.41, -0.18 + Math.sin(t * 6) * 0.08, 0.5, 0.7);
          drawCentered(ctx, g('boot_sole'), 34, 62, -0.41, 0.41, 0.18 - Math.sin(t * 6) * 0.08, 0.5, 0.7);

          drawLimb(ctx, -40, -22, -52, (barY - 22) * 0.5 + 8, -54 + shake, barY);
          drawLimb(ctx, 40, -22, 52, (barY - 22) * 0.5 + 8, 54 + shake, barY);

          ctx.fillStyle = '#D8DCE6';
          ctx.strokeStyle = '#281C2A';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(-94 + shake, barY - 5, 188, 10, 5);
          ctx.fill();
          ctx.stroke();

          drawCentered(ctx, g('weight_plate_stack'), -66 + shake, barY, 0.5, 0.5, 0, 0.95, 0.5);
          drawCentered(ctx, g('weight_plate_stack'), 66 + shake, barY, -0.5, 0.5, 0, 0.95, 0.5);
          drawCentered(ctx, g('glove_grip'), -54 + shake, barY, -0.22, 0.22);
          drawCentered(ctx, g('glove_grip'), 54 + shake, barY, 0.22, 0.22);
        } else if (toy.id === 'cardio') {
          const s = Math.sin(t * 8.5);
          const bounce = Math.abs(Math.cos(t * 8.5)) * 5;
          const by = -24 - bounce;

          // Treadmill belt
          ctx.fillStyle = '#281C2A';
          ctx.beginPath();
          ctx.moveTo(-28, 42);
          ctx.lineTo(54, 34);
          ctx.lineTo(72, 102);
          ctx.lineTo(-26, 112);
          ctx.closePath();
          ctx.fill();

          drawCentered(ctx, g('cape_left'), -16, by - 18, 0.31, 0.31, -0.06 + Math.sin(t * 9) * 0.14, 0.92, 0.22);
          drawCentered(ctx, g('cape_right'), 12, by - 18, 0.31, 0.31, 0.06 - Math.sin(t * 9) * 0.14, 0.08, 0.22);
          drawCentered(ctx, g('leg_boot'), -16, by + 30 - Math.max(0, s) * 10, 0.3, 0.3, s * 0.3, 0.5, 0.14);
          drawCentered(ctx, g('leg_boot'), 12, by + 30 - Math.max(0, -s) * 10, 0.3, 0.3, -s * 0.3, 0.5, 0.14);
          drawCentered(ctx, g('trousers'), -4, by + 18, 0.32);
          drawCentered(ctx, g('torso_vest'), -4, by - 4, 0.35);
          drawCentered(ctx, g('cape_knot'), -4, by - 23, 0.33);
          drawCentered(ctx, g('antenna'), -6, by - 74, 0.38, 0.38, Math.sin(t * 8.5) * 0.15, 0.42, 0.92);
          drawCentered(ctx, g('head_base'), -4, by - 44, 0.36);
          drawCentered(ctx, g('face_idle'), -4, by - 40, 0.34);
          drawCentered(ctx, g('treadmill_frame'), 10, 56, 0.52);

          drawLimb(ctx, -34, by - 10, -44, by + 6, -40, 14);
          drawLimb(ctx, 28, by - 10, 38, by + 6, 30, 20);
          drawCentered(ctx, g('glove_grip'), -42, 12, -0.2, 0.2);
          drawCentered(ctx, g('glove_grip'), 32, 18, 0.2, 0.2);
        } else if (toy.id === 'candy') {
          const bob = Math.sin(t * 3.1) * 4;
          const wave = -0.25 + Math.sin(t * 3.1) * 0.24;
          const by = 22 + bob;

          drawCentered(ctx, g('base_purple'), 0, 92, 0.74);
          drawCentered(ctx, g('leg_boot'), -18, by + 34, -0.32, 0.32, 0, 0.5, 0.14);
          drawCentered(ctx, g('leg_boot'), 18, by + 34, 0.32, 0.32, 0, 0.5, 0.14);
          drawCentered(ctx, g('trousers'), 0, by + 16, 0.36);
          drawCentered(ctx, g('torso_bare'), 0, by - 8, 0.35);
          drawLimb(ctx, 30, by - 14, 46, by - 4, 40, by + 4);
          drawCentered(ctx, g('glove_grip'), 40, by + 4, 0.2);
          drawCentered(ctx, g('antenna'), -2, by - 80, 0.4, 0.4, Math.sin(t * 3.1) * 0.14, 0.42, 0.92);
          drawCentered(ctx, g('head_base'), 0, by - 48, 0.39);
          drawCentered(ctx, g('face_celebrate'), 0, by - 44, 0.37);

          drawLimb(ctx, -30, by - 14, -48, by - 10, -48, by - 28);
          drawCentered(ctx, g('fx_lollipop'), -48 + Math.sin(wave) * 6, by - 32, 0.52, 0.52, wave, 0.5, 0.88);
          drawCentered(ctx, g('glove_grip'), -48, by - 28, -0.21, 0.21);
          drawCentered(ctx, g('fx_candy'), 74, -40 + Math.sin(t * 2.6) * 8, 0.45, 0.45, Math.sin(t * 2) * 0.2);
        } else {
          // Random '?' Surprise Toy tile
          const hop = Math.abs(Math.sin(t * 3.4)) * 12;
          const sq = hop < 2 ? 1.08 : 0.96;
          drawCentered(ctx, g('antenna'), 0, -42 - hop, 0.46, 0.46, Math.sin(t * 3.4) * 0.2, 0.42, 0.92);
          drawCentered(ctx, g('head_base'), 0, -8 - hop, 0.48 * sq, 0.48 / sq);
          drawCentered(ctx, g('face_celebrate'), 0, -4 - hop, 0.45 * sq, 0.45 / sq);

          ctx.fillStyle = '#281C2A';
          ctx.font = '700 44px Poppins, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('?', 72, -32 + Math.cos(t * 3.4) * 6);
        }

        ctx.restore();
        rafId = requestAnimationFrame(renderFrame);
      };

      rafId = requestAnimationFrame(renderFrame);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [toy, reducedMotion]);

  return (
    <button
      type="button"
      className="collection-tile"
      style={{ '--tile-color': toy.tileColor } as React.CSSProperties}
      aria-label={toy.ariaLabel}
      onClick={() => onSelect(toy)}
      onMouseEnter={() => {
        hoveredRef.current = true;
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
      }}
    >
      <canvas ref={canvasRef} className="collection-tile-canvas" aria-hidden="true" />
    </button>
  );
};
