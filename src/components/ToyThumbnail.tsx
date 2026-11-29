import React, { useEffect, useRef } from 'react';
import { ASSET_MANIFEST, type AssetKey } from '../engine/assets/AssetManager';
import type { ToyDescriptor } from '../data/toys';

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

const PREVIEW_KEYS = Object.keys(ASSET_MANIFEST) as AssetKey[];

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
  ctx.strokeStyle = '#3A2E3D';
  ctx.lineWidth = width + 9;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.strokeStyle = '#F38EB1';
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
        ctx.translate(w * 0.5, h * 0.56);
        ctx.scale(0.68, 0.68);

        // Clean soft contact shadow under toy
        ctx.fillStyle = 'rgba(58, 46, 61, 0.11)';
        ctx.beginPath();
        ctx.ellipse(0, 92, 92, 14, 0, 0, Math.PI * 2);
        ctx.fill();

        const g = (k: AssetKey) => loaded.get(k)!;

        if (toy.id === 'pullup') {
          const pull = (Math.sin(t * 2.4) + 1) * 0.5;
          const bodyY = 16 - pull * 44;

          // Clean flat-kawaii rack
          ctx.fillStyle = '#9D85D3';
          ctx.strokeStyle = '#3A2E3D';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.roundRect(-114, -110, 22, 206, 11);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.roundRect(92, -110, 22, 206, 11);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#E8EBF2';
          ctx.beginPath();
          ctx.roundRect(-118, -105, 236, 14, 7);
          ctx.fill();
          ctx.stroke();

          drawLimb(ctx, -40, bodyY - 6, -58, bodyY - 54, -62, -94);
          drawLimb(ctx, 40, bodyY - 6, 58, bodyY - 54, 62, -94);

          drawCentered(ctx, g('shoe'), -22, bodyY + 72, 0.46, 0.46, -0.1 + pull * 0.22);
          drawCentered(ctx, g('shoe'), 22, bodyY + 72, 0.46, 0.46, 0.1 - pull * 0.22);
          drawCentered(ctx, g('body_pants'), 0, bodyY + 14, 0.62 * (1 + pull * 0.05), 0.62 * (1 - pull * 0.05));
          drawCentered(ctx, g('antenna'), 0, bodyY - 72, 0.56, 0.56, Math.sin(t * 2.4 - 0.5) * 0.16, 0.42, 0.9);
          drawCentered(ctx, g('head_base'), 0, bodyY - 38, 0.54);
          drawCentered(ctx, g(pull > 0.65 ? 'face_effort' : 'face_idle'), 0, bodyY - 34, 0.52);
          drawCentered(ctx, g('mitten'), -62, -98, 0.44);
          drawCentered(ctx, g('mitten'), 62, -98, 0.44);
        } else if (toy.id === 'boxing') {
          const cycle = (t * 1.15) % 1;
          const strike = cycle < 0.2 ? Math.sin((cycle / 0.2) * Math.PI) : 0;
          const ballX = cycle >= 0.1 ? Math.sin((cycle - 0.1) * 16) * Math.exp(-(cycle - 0.1) * 4.5) * 48 : 0;
          const bounce = Math.abs(Math.sin(t * 4.2)) * 4;

          // Rod + purple punching ball on right (matches sketch #2!)
          ctx.beginPath();
          ctx.moveTo(82, 92);
          ctx.quadraticCurveTo(82 + ballX * 0.24, 44, 82 + ballX, -12 + Math.abs(ballX) * 0.15);
          ctx.strokeStyle = '#3A2E3D';
          ctx.lineWidth = 14;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.strokeStyle = '#6E5A8A';
          ctx.lineWidth = 7;
          ctx.stroke();

          drawCentered(ctx, g('punch_ball'), 82 + ballX, -12 + Math.abs(ballX) * 0.15, 0.56 * (1 - strike * 0.16), 0.56 * (1 + strike * 0.14));

          const bx = -28 + strike * 16;
          const by = 16 - bounce;
          drawCentered(ctx, g('shoe'), bx - 22, by + 74, 0.48);
          drawCentered(ctx, g('shoe'), bx + 22, by + 74, 0.48);
          drawCentered(ctx, g('body_pants'), bx, by + 14, 0.64);
          drawCentered(ctx, g('boxing_glove'), bx - 52, by + 12, -0.44, 0.44);
          drawCentered(ctx, g('antenna'), bx, by - 74, 0.58, 0.58, Math.sin(t * 4.2) * 0.12 + strike * 0.25, 0.42, 0.9);
          drawCentered(ctx, g('head_base'), bx, by - 40, 0.56);
          drawCentered(ctx, g(strike > 0.25 ? 'face_effort' : 'face_idle'), bx, by - 36, 0.54);
          drawCentered(ctx, g('boxing_glove'), bx + 46 + strike * 34, by + 2 - strike * 8, 0.46 * (1 + strike * 0.12));
        } else if (toy.id === 'bench') {
          const lift = (Math.sin(t * 2.2) + 1) * 0.5;
          const barY = 2 - lift * 32;
          const shake = lift > 0.7 ? Math.sin(t * 36) * 2 : 0;

          ctx.fillStyle = '#3A2E3D';
          ctx.beginPath();
          ctx.roundRect(-62, 84, 124, 20, 8);
          ctx.fill();
          ctx.fillStyle = '#FFFDF9';
          ctx.strokeStyle = '#3A2E3D';
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          ctx.roundRect(-58, -94, 116, 182, 34);
          ctx.fill();
          ctx.stroke();

          drawCentered(ctx, g('antenna'), 6, -98, 0.5, 0.5, 0.35 + Math.sin(t * 2.2) * 0.1, 0.42, 0.9);
          drawCentered(ctx, g('head_base'), 0, -68, 0.48);
          drawCentered(ctx, g(lift > 0.65 ? 'face_effort' : 'face_idle'), 0, -64, 0.46);
          drawCentered(ctx, g('body_pants'), 0, 6, 0.56 * (1 + lift * 0.04), 0.56 * (1 - lift * 0.04));
          drawCentered(ctx, g('shoe'), -24, 62, 0.44, 0.44, -0.2 + Math.sin(t * 6) * 0.08);
          drawCentered(ctx, g('shoe'), 24, 62, 0.44, 0.44, 0.2 - Math.sin(t * 6) * 0.08);

          drawLimb(ctx, -40, -16, -54, (barY - 16) * 0.5 + 6, -56 + shake, barY);
          drawLimb(ctx, 40, -16, 54, (barY - 16) * 0.5 + 6, 56 + shake, barY);

          ctx.fillStyle = '#E8EBF2';
          ctx.strokeStyle = '#3A2E3D';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.roundRect(-94 + shake, barY - 5, 188, 10, 5);
          ctx.fill();
          ctx.stroke();

          drawCentered(ctx, g('weight_plate'), -68 + shake, barY, 0.6, 0.6, 0, 0.95, 0.5);
          drawCentered(ctx, g('weight_plate'), 68 + shake, barY, -0.6, 0.6, 0, 0.95, 0.5);
          drawCentered(ctx, g('mitten'), -56 + shake, barY, 0.42);
          drawCentered(ctx, g('mitten'), 56 + shake, barY, 0.42);
        } else if (toy.id === 'cardio') {
          const s = Math.sin(t * 8.5);
          const bounce = Math.abs(Math.cos(t * 8.5)) * 5;
          const by = -4 - bounce;

          // Treadmill back belt
          ctx.fillStyle = '#3A2E3D';
          ctx.beginPath();
          ctx.roundRect(-84, 52, 168, 48, 18);
          ctx.fill();

          drawCentered(ctx, g('cape_wing'), -24, by - 18, 0.75, 0.75, -0.05 + Math.sin(t * 9) * 0.14, 0.9, 0.2);
          drawCentered(ctx, g('cape_wing'), 24, by - 18, -0.75, 0.75, 0.05 - Math.sin(t * 9) * 0.14, 0.9, 0.2);
          drawCentered(ctx, g('shoe'), -22, by + 66 - Math.max(0, s) * 10, 0.45, 0.45, s * 0.25);
          drawCentered(ctx, g('shoe'), 22, by + 66 - Math.max(0, -s) * 10, 0.45, 0.45, -s * 0.25);
          drawCentered(ctx, g('body_vest'), 0, by + 12, 0.6);
          drawCentered(ctx, g('antenna'), 0, by - 74, 0.55, 0.55, Math.sin(t * 8.5) * 0.15, 0.42, 0.9);
          drawCentered(ctx, g('head_base'), 0, by - 40, 0.54);
          drawCentered(ctx, g('face_idle'), 0, by - 36, 0.52);

          // Minimal white treadmill front frame
          ctx.fillStyle = '#FFFDF9';
          ctx.strokeStyle = '#3A2E3D';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.roundRect(-78, 12, 14, 72, 7);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.roundRect(64, 12, 14, 72, 7);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.roundRect(-88, 76, 176, 26, 12);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#3A2E3D';
          ctx.beginPath();
          ctx.roundRect(-80, 10, 160, 13, 6.5);
          ctx.fill();

          drawLimb(ctx, -36, by - 4, -48, by + 8, -54, 14);
          drawLimb(ctx, 36, by - 4, 48, by + 8, 54, 14);
          drawCentered(ctx, g('mitten'), -54, 14, 0.4);
          drawCentered(ctx, g('mitten'), 54, 14, 0.4);
        } else if (toy.id === 'candy') {
          const bob = Math.sin(t * 3.1) * 4;
          const wave = -0.22 + Math.sin(t * 3.1) * 0.22;
          const by = 16 + bob;

          drawCentered(ctx, g('shoe'), -22, by + 74, 0.48);
          drawCentered(ctx, g('shoe'), 22, by + 74, 0.48);
          drawCentered(ctx, g('body_pants'), 0, by + 14, 0.64);
          drawLimb(ctx, 38, by - 4, 54, by + 8, 50, by + 22);
          drawCentered(ctx, g('mitten'), 52, by + 22, 0.42);
          drawLimb(ctx, -38, by - 4, -56, by - 2, -64, by - 18);
          drawCentered(ctx, g('lollipop'), -64, by - 18, 0.64, 0.64, wave, 0.5, 0.88);
          drawCentered(ctx, g('mitten'), -64, by - 18, 0.44);
          drawCentered(ctx, g('antenna'), 0, by - 74, 0.58, 0.58, Math.sin(t * 3.1) * 0.14, 0.42, 0.9);
          drawCentered(ctx, g('head_base'), 0, by - 40, 0.56);
          drawCentered(ctx, g('face_celebrate'), 0, by - 36, 0.54);
          drawCentered(ctx, g('candy'), 74, -44 + Math.sin(t * 2.6) * 8, 0.52, 0.52, Math.sin(t * 2) * 0.2);
        } else {
          // Random '?' Surprise Toy tile
          const hop = Math.abs(Math.sin(t * 3.4)) * 12;
          const sq = hop < 2 ? 1.08 : 0.96;
          drawCentered(ctx, g('antenna'), 0, -44 - hop, 0.62, 0.62, Math.sin(t * 3.4) * 0.2, 0.42, 0.9);
          drawCentered(ctx, g('head_base'), 0, -6 - hop, 0.62 * sq, 0.62 / sq);
          drawCentered(ctx, g('face_celebrate'), 0, -2 - hop, 0.6 * sq, 0.6 / sq);

          ctx.fillStyle = '#3A2E3D';
          ctx.font = '700 44px Poppins, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('?', 76, -34 + Math.cos(t * 3.4) * 6);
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
