import React, { useEffect, useRef, useState } from 'react';
import { SoundEngine } from '../audio/SoundEngine';
import { MinimalHud } from '../components/MinimalHud';
import { AssetManager } from '../engine/assets/AssetManager';
import { PixiAppManager } from '../engine/renderer/PixiAppManager';
import { GymScene } from '../scenes/GymScene';
import { PreviewScene } from '../scenes/PreviewScene';
import type { GymDebugSnapshot, StationId } from '../types/gym';

declare global {
  interface Window {
    __BUU_GYM_DEBUG__?: () => GymDebugSnapshot | null;
  }
}

export const App: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const gymRef = useRef<GymScene | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const isPreviewMode =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview') === '1';

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    const assets = new AssetManager();
    const sound = new SoundEngine();
    soundRef.current = sound;

    let pixi: PixiAppManager | null = null;
    let gymScene: GymScene | null = null;
    let previewScene: PreviewScene | null = null;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const applyReducedMotion = () => {
      gymScene?.setReducedMotion(mediaQuery.matches);
    };
    mediaQuery.addEventListener('change', applyReducedMotion);

    const onKeyDown = (e: KeyboardEvent) => {
      if (!gymScene) return;
      if (e.key === '1') gymScene.triggerStation('pullup');
      else if (e.key === '2') gymScene.triggerStation('cardio');
      else if (e.key === '3' && !e.repeat) gymScene.holdStation('bench', true);
      else if (e.key === '4') gymScene.triggerStation('boxing');
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (!gymScene) return;
      if (e.key === '3') gymScene.holdStation('bench', false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    (async () => {
      try {
        await assets.loadAll();
        if (cancelled) return;

        pixi = new PixiAppManager({
          host,
          onResize: (w, h) => {
            gymScene?.layout(w, h);
            previewScene?.layout(w, h);
          },
          onTick: (dt) => {
            gymScene?.update(dt);
            previewScene?.update(dt);
          },
        });
        await pixi.init(isPreviewMode ? '#FFF8EF' : '#141418');
        if (cancelled) {
          pixi.destroy();
          return;
        }

        if (isPreviewMode) {
          previewScene = new PreviewScene(assets, sound);
          pixi.app.stage.addChild(previewScene.root);
          previewScene.layout(pixi.app.screen.width, pixi.app.screen.height);
        } else {
          gymScene = new GymScene(assets, sound, pixi.app.stage);
          gymRef.current = gymScene;
          gymScene.setReducedMotion(mediaQuery.matches);
          pixi.app.stage.addChild(gymScene.root);
          gymScene.layout(pixi.app.screen.width, pixi.app.screen.height);
          window.__BUU_GYM_DEBUG__ = () => gymScene?.getDebugSnapshot(pixi?.fps ?? 0) ?? null;
        }

        setReady(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!cancelled) {
          setLoadError(msg);
          gymScene?.recordError(msg);
        }
      }
    })();

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      mediaQuery.removeEventListener('change', applyReducedMotion);
      delete window.__BUU_GYM_DEBUG__;
      gymScene?.destroy();
      previewScene?.destroy();
      pixi?.destroy();
      assets.destroy();
      sound.destroy();
      gymRef.current = null;
      soundRef.current = null;
    };
  }, [isPreviewMode]);

  const handleToggleSound = () => {
    const next = soundRef.current?.toggle() ?? false;
    setSoundEnabled(next);
  };

  const handleReset = () => {
    gymRef.current?.reset();
  };

  const handleStationTap = (id: StationId) => {
    gymRef.current?.triggerStation(id);
  };

  const handleBenchHold = (down: boolean) => {
    gymRef.current?.holdStation('bench', down);
  };

  return (
    <main className="buu-gym-shell">
      <div ref={hostRef} className="pixi-canvas-host" />
      {!isPreviewMode && (
        <MinimalHud
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          onReset={handleReset}
          onStationTap={handleStationTap}
          onBenchHold={handleBenchHold}
        />
      )}
      {!ready && !loadError && (
        <div className="loading-veil" aria-live="polite">
          Warming up Buu...
        </div>
      )}
      {loadError && (
        <div className="error-veil" role="alert">
          Could not load BUU GYM: {loadError}
        </div>
      )}
    </main>
  );
};
