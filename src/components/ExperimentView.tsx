import React, { useEffect, useRef, useState } from 'react';
import type { SoundEngine } from '../audio/SoundEngine';
import type { VoicePlayer } from '../audio/VoicePlayer';
import { getToyById } from '../data/toys';
import { sharedAssets, type AssetManager } from '../engine/assets/AssetManager';
import { PixiAppManager } from '../engine/renderer/PixiAppManager';
import type { BaseExperiment } from '../experiments/BaseExperiment';
import { BenchExperiment } from '../experiments/BenchExperiment';
import { BoxingExperiment } from '../experiments/BoxingExperiment';
import { CandyExperiment } from '../experiments/CandyExperiment';
import { CardioExperiment } from '../experiments/CardioExperiment';
import { PullupExperiment } from '../experiments/PullupExperiment';
import type { ExperimentDebugSnapshot, ToyId } from '../types/gym';

declare global {
  interface Window {
    __BUU_GYM_DEBUG__?: () => ExperimentDebugSnapshot | null;
  }
}

interface ExperimentViewProps {
  toyId: ToyId;
  sound: SoundEngine;
  voice: VoicePlayer;
  /** Opened from the `?` Surprise tile. */
  surprise?: boolean;
  soundEnabled: boolean;
  reducedMotion: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onReady?: () => void;
}

function createExperiment(
  toyId: ToyId,
  assets: AssetManager,
  sound: SoundEngine,
  voice: VoicePlayer,
  pixi: PixiAppManager,
): BaseExperiment {
  const ctx = { assets, sound, voice, stage: pixi.app.stage };
  switch (toyId) {
    case 'boxing':
      return new BoxingExperiment(ctx);
    case 'pullup':
      return new PullupExperiment(ctx);
    case 'cardio':
      return new CardioExperiment(ctx);
    case 'bench':
      return new BenchExperiment(ctx);
    case 'candy':
      return new CandyExperiment(ctx);
  }
}

export const ExperimentView: React.FC<ExperimentViewProps> = ({
  toyId,
  sound,
  voice,
  surprise = false,
  soundEnabled,
  reducedMotion,
  onToggleSound,
  onBack,
  onReady,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const expRef = useRef<BaseExperiment | null>(null);
  const [ready, setReady] = useState(false);

  const descriptor = getToyById(toyId);
  const stageColor = descriptor?.stageColor ?? '#F6D776';

  useEffect(() => {
    expRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    setReady(false);
    let pixi: PixiAppManager | null = null;
    let exp: BaseExperiment | null = null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onBack();
      } else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        if (document.activeElement?.tagName === 'BUTTON') return;
        e.preventDefault();
        exp?.noteInput();
        exp?.triggerKeyAction(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        exp?.triggerKeyAction(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    voice.resetVisit();
    voice.preload([`${toyId}.`, 'toy.', 'surprise.']);
    let greetTimer: number | undefined;

    (async () => {
      await sharedAssets.loadAll();
      if (cancelled) return;

      pixi = new PixiAppManager({
        host,
        onResize: (w, h) => exp?.layout(w, h),
        onTick: (dt) => exp?.update(dt),
      });
      await pixi.init(stageColor);
      if (cancelled) {
        pixi.destroy();
        return;
      }

      exp = createExperiment(toyId, sharedAssets, sound, voice, pixi);
      exp.setReducedMotion(reducedMotion);
      expRef.current = exp;
      pixi.app.stage.addChild(exp.root);
      exp.layout(pixi.app.screen.width, pixi.app.screen.height);

      window.__BUU_GYM_DEBUG__ = () => exp?.getSnapshot(pixi?.fps ?? 0) ?? null;
      setReady(true);
      onReady?.();
      greetTimer = window.setTimeout(() => voice.say(surprise ? 'surprise.open' : 'toy.enter'), 400);
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(greetTimer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      delete window.__BUU_GYM_DEBUG__;
      exp?.destroy();
      pixi?.destroy();
      expRef.current = null;
    };
  }, [toyId, stageColor, sound, voice, surprise, onBack, onReady]);

  return (
    <main className="experiment-stage" style={{ backgroundColor: stageColor }}>
      <div ref={hostRef} className="pixi-canvas-host" />

      {/* ONLY two minimal corner controls matching sketch #2 */}
      <button
        type="button"
        className="exp-back-btn"
        aria-label="Back to collection"
        onClick={onBack}
      >
        <svg
          viewBox="0 0 28 24"
          width="26"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="25" y1="12" x2="3" y2="12" />
          <polyline points="11 4 3 12 11 20" />
        </svg>
      </button>

      <button
        type="button"
        className="exp-sound-btn"
        aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
        aria-pressed={soundEnabled}
        onClick={onToggleSound}
      >
        {soundEnabled ? (
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
            <line x1="22" y1="9" x2="16" y2="15" />
            <line x1="16" y1="9" x2="22" y2="15" />
          </svg>
        )}
      </button>

      {!ready && <div className="exp-loading" aria-live="polite" />}
    </main>
  );
};
