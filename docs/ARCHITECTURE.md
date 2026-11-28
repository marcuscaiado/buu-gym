# BUU GYM — Architecture & Asset Notes

## 1. Two-Layer Architecture

- **Layer A (`CollectionView.tsx`, `ToyThumbnail.tsx`, `src/data/toys.ts`)**:
  - Semantic HTML + CSS gallery inspired by `https://aidn.jp/contents/`.
  - Lightweight Canvas 2D animated thumbnails reuse the exact character assets in continuous idle loops without spawning multiple WebGL contexts.
  - Supports `#F7F5F0` light default and `#13161A` dark mode via the bottom-right half-circle toggle.
- **Layer B (`ExperimentView.tsx`, `src/experiments/*.ts`)**:
  - Dedicated full-screen PixiJS v8 `Application` (`PixiAppManager.ts`) per active experiment with GSAP authored timelines (`BaseExperiment.ts`), damped springs (`Spring.ts`), analytical 2-bone IK (`JointConstraint.ts`), and continuous cel-shaded limbs (`CartoonLimb.ts`).
  - Hash routing (`#/` ↔ `#/toy/<id>`) with a `0.28s` pastel curtain transition (`App.tsx`), `Escape` back navigation, and browser history support.

## 2. Asset Pipeline & Transparency Note

- **Generated sprite sheets (succeeded via `image-generator`):**
  - `torso_bare.png`, `trousers.png`, `glove_grip.png`, `glove_boxing.png`, `leg_boot.png`, `torso_vest.png`, `cape_left.png`, `cape_right.png`, `cape_knot.png`, `treadmill_frame.png` (extracted via `scripts/extract_sprites.py`).
- **Missing sheets due to `image-generator` quota exhaustion (`HTTP 429 RESOURCE_EXHAUSTED`):**
  - The head/expressions, bench view, equipment posts/bases/ball, and candy/lollipop stickers hit quota limits during generation and were authored in `public/assets/` as custom cel-shaded SVGs calibrated to the exact sampled colors (`#F8A0B4`, `#CC547C`, `#F8C842`, `#7058A8`, `#F2F0E8`) and `#281C2A` ink weight of the generated PNGs.
