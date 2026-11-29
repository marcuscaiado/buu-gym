import gsap from 'gsap';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SoundEngine } from '../audio/SoundEngine';
import { VoicePlayer } from '../audio/VoicePlayer';
import { CollectionView } from '../components/CollectionView';
import { ExperimentView } from '../components/ExperimentView';
import { getToyById, PLAYABLE_TOY_IDS, type ToyDescriptor } from '../data/toys';
import { sharedAssets } from '../engine/assets/AssetManager';
import { PixiAppManager } from '../engine/renderer/PixiAppManager';
import { PreviewScene } from '../scenes/PreviewScene';
import type { ToyId } from '../types/gym';
import { COLLECTION_HASH, parseToyHash, toyHash } from '../utils/routing';

function parseHashRoute(): ToyId | null {
  if (typeof window === 'undefined') return null;
  return parseToyHash(window.location.hash, PLAYABLE_TOY_IDS);
}

export const App: React.FC = () => {
  const isPreviewMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('preview') === '1';

  const [activeToy, setActiveToy] = useState<ToyId | null>(() => parseHashRoute());
  const [darkMode, setDarkMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  const soundRef = useRef<SoundEngine | null>(null);
  if (!soundRef.current) {
    soundRef.current = new SoundEngine();
  }
  const voiceRef = useRef<VoicePlayer | null>(null);
  if (!voiceRef.current) {
    voiceRef.current = new VoicePlayer(soundRef.current);
  }
  const [openedBySurprise, setOpenedBySurprise] = useState(false);
  const curtainRef = useRef<HTMLDivElement | null>(null);
  const previewHostRef = useRef<HTMLDivElement | null>(null);
  const fadeCurtainOutRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onHash = () => setActiveToy(parseHashRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    // Warm up PixiJS texture cache in the background while viewing Collection
    void sharedAssets.loadAll();
    return () => {
      voiceRef.current?.destroy();
      soundRef.current?.destroy();
    };
  }, []);

  // Keep ?preview=1 asset sheet inspection available
  useEffect(() => {
    if (!isPreviewMode || !previewHostRef.current) return;
    let cancelled = false;
    const host = previewHostRef.current;
    let pixi: PixiAppManager | null = null;
    let preview: PreviewScene | null = null;

    (async () => {
      await sharedAssets.loadAll();
      if (cancelled) return;
      pixi = new PixiAppManager({
        host,
        onResize: (w, h) => preview?.layout(w, h),
        onTick: (dt) => preview?.update(dt),
      });
      await pixi.init('#F7F5F0');
      if (cancelled) {
        pixi.destroy();
        return;
      }
      preview = new PreviewScene(sharedAssets, soundRef.current!);
      pixi.app.stage.addChild(preview.root);
      preview.layout(pixi.app.screen.width, pixi.app.screen.height);
    })();

    return () => {
      cancelled = true;
      preview?.destroy();
      pixi?.destroy();
    };
  }, [isPreviewMode]);

  const navigateWithCurtain = useCallback(
    (targetHash: string, curtainColor: string, nextToy: ToyId | null) => {
      const curtain = curtainRef.current;
      if (!curtain || reducedMotion) {
        window.location.hash = targetHash;
        setActiveToy(nextToy);
        return;
      }

      gsap.killTweensOf(curtain);
      curtain.style.backgroundColor = curtainColor;
      curtain.style.pointerEvents = 'auto';

      const tl = gsap.timeline();
      tl.fromTo(curtain, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'power2.out' });
      tl.call(() => {
        if (nextToy) {
          fadeCurtainOutRef.current = () => {
            gsap.to(curtain, {
              opacity: 0,
              duration: 0.2,
              ease: 'power2.out',
              onComplete: () => {
                curtain.style.pointerEvents = 'none';
              },
            });
          };
        }
        window.location.hash = targetHash;
        setActiveToy(nextToy);
        if (!nextToy) {
          gsap.to(curtain, {
            opacity: 0,
            duration: 0.2,
            delay: 0.03,
            ease: 'power2.out',
            onComplete: () => {
              curtain.style.pointerEvents = 'none';
            },
          });
        }
      });
    },
    [reducedMotion],
  );

  const handleSelectToy = useCallback(
    (toy: ToyDescriptor) => {
      const chosenId: ToyId =
        toy.id === 'random'
          ? PLAYABLE_TOY_IDS[Math.floor(Math.random() * PLAYABLE_TOY_IDS.length)]
          : toy.id;
      const resolved = getToyById(chosenId);
      setOpenedBySurprise(toy.id === 'random');
      navigateWithCurtain(toyHash(chosenId), resolved?.stageColor ?? toy.stageColor, chosenId);
    },
    [navigateWithCurtain],
  );

  const handleBack = useCallback(() => {
    voiceRef.current?.say('toy.leave');
    navigateWithCurtain(COLLECTION_HASH, darkMode ? '#13161A' : '#F7F5F0', null);
  }, [darkMode, navigateWithCurtain]);

  const handleToggleSound = useCallback(() => {
    const next = soundRef.current?.toggle() ?? false;
    setSoundEnabled(next);
    if (next) voiceRef.current?.say('toy.enter');
  }, []);

  const handleExperimentReady = useCallback(() => {
    fadeCurtainOutRef.current?.();
    fadeCurtainOutRef.current = null;
  }, []);

  if (isPreviewMode) {
    return <div ref={previewHostRef} className="pixi-canvas-host" />;
  }

  return (
    <>
      {activeToy ? (
        <ExperimentView
          toyId={activeToy}
          sound={soundRef.current}
          voice={voiceRef.current}
          surprise={openedBySurprise}
          soundEnabled={soundEnabled}
          reducedMotion={reducedMotion}
          onToggleSound={handleToggleSound}
          onBack={handleBack}
          onReady={handleExperimentReady}
        />
      ) : (
        <CollectionView
          darkMode={darkMode}
          reducedMotion={reducedMotion}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onSelectToy={handleSelectToy}
        />
      )}
      <div ref={curtainRef} className="transition-curtain" aria-hidden="true" />
    </>
  );
};
