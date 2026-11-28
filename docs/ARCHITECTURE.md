# BUU GYM — Architecture & Developer Guide

## 1. Tech Stack & Separation of Concerns

- **PixiJS v8 (`src/engine/renderer/PixiAppManager.ts`)**: Primary WebGL/WebGPU 2D rendering engine, ticker loop, DPR capping (`min(devicePixelRatio, 2)`), `ResizeObserver` layout updates, and `visibilitychange` pausing.
- **GSAP (`src/characters/*.ts`)**: Authored timelines for anticipation, strike/pull, recovery, and comedic exhaustion reactions. All timelines are tracked in `BaseCharacter.timelines` and killed cleanly on interruption or unmount.
- **React (`src/app/App.tsx`, `src/components/MinimalHud.tsx`)**: Hosts the full-screen canvas container via `useRef` and renders minimal edge controls (`BUU GYM` wordmark, sound toggle, reset, accessible station pills). **Zero per-frame React state updates.**
- **Web Audio API (`src/audio/SoundEngine.ts`)**: Procedural cartoon sound synthesis, muted until explicitly enabled by the user.

---

## 2. Character Rig Architecture

Every character extends `BaseCharacter` (`src/characters/BaseCharacter.ts`) and mounts into:

```text
root (interactive hit container, shadow, hover ring, rep badge)
 └── stageGroup (equipment + articulated character)
      ├── Equipment back layers (bases, posts, treadmill belt, bench pad)
      ├── bodyRig / buuBody / buuRunner (torso, trousers, legs, head container)
      │    └── headContainer (head_base, modular face sprite, antenna)
      ├── 2-Bone IK arm layers (arm_upper, arm_forearm, glove_grip)
      └── Equipment front layers (barbell, treadmill frame, spring punching ball)
```

### Joint Constraints & Inverse Kinematics
- **`solveTwoBoneIK` (`src/engine/animation/JointConstraint.ts`)**: Analytical 2-bone 2D IK solver keeps Pull-up Buu's hands locked on the horizontal bar and Bench Press Buu's hands locked onto the unified barbell across all vertical positions and barbell tilts.
- **Rotation convention**: Arm capsule sprites point downward along `+Y`, so solver angles (relative to `+X`) map via `sprite.rotation = angle - Math.PI / 2`.

### State Machine (`src/engine/animation/StateMachine.ts`)
Each character owns an explicit `AnimationStateMachine` managing valid transitions across:
`idle`, `anticipation`, `action`, `effort`, `recovery`, `celebration`, and `exhausted`.

---

## 3. Physics & Secondary Motion Parameters

- **Damped Springs (`src/engine/physics/Spring.ts`)**: Semi-implicit Euler integration with `dt <= 0.05s` clamping and substepping.
  - **Boxing Punching Ball (`BoxingBuu.ts`)**: `stiffness: 260, damping: 5.2` (lively multi-bounce reflex oscillation).
  - **Bench Barbell (`BenchBuu.ts`)**: `stiffness: 170, damping: 18` (heavy weight feel).
  - **Antenna Inertia (`SecondaryMotion.ts`)**: `stiffness: 190, damping: 11` driven by head velocity.
  - **Belly Jiggle (`SecondaryMotion.ts`)**: Area-preserving squash/stretch spring (`stiffness: 220, damping: 10`).
- **Pointer Velocity (`PointerVelocityTracker.ts`)**: Exponentially smoothed pointer speed (`maxReferenceSpeed = 1450 px/s`) with `exp(-3.4 * dt)` decay.

---

## 4. Replacing or Improving Artwork

1. All sprites live under `public/assets/` and are registered in `ASSET_MANIFEST` (`src/engine/assets/AssetManager.ts`).
2. Modular PNG parts in `public/assets/characters/` and `public/assets/equipment/treadmill_frame.png` were extracted from generated cel-shaded sprite sheets via `scripts/extract_sprites.py`.
3. Vector parts (`head_base.svg`, `antenna.svg`, `face_*.svg`, `bench_body.svg`, `boot_sole.svg`, equipment & comic VFX) are loaded by PixiJS at `resolution: 2` with matching `#292530` charcoal outlines.
4. To swap any sprite, replace the corresponding PNG/SVG file keeping its anchor proportions, then inspect `http://localhost:5173/?preview=1` to verify alignment.

---

## 5. Adding a New Exercise Station

1. Add a new `StationId` union member in `src/types/gym.ts`.
2. Create `src/characters/MyNewBuu.ts` extending `BaseCharacter`, implementing `triggerPrimaryAction()`, `onUpdate(dt)`, and `onReset()`.
3. Register the station in `GymScene.ts` (`characters`, `orderedList`, `hints`, and responsive `layout()` coordinates) and add an accessible shortcut button in `MinimalHud.tsx` and `App.tsx`.

---

## 6. Known Limitations

- **Audio unlock**: Browser autoplay policies require clicking the upper-right sound toggle before Web Audio synthesis starts.
- **Asset pipeline**: Four of the six planned `image-generator` sheets hit API capacity limits (`HTTP 429`), so the project pairs extracted PNGs from the two generated sprite kits with custom cel-shaded Bezier SVG assets matched to the same outline weight and palette.
- **Headless / reduced-motion**: Under `prefers-reduced-motion: reduce`, continuous idle speed and parallax are attenuated while interactive state transitions remain functional.
