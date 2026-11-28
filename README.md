# BUU GYM — The World's Least Serious Gym

An interactive Japanese experimental web toy inspired by [daniwell's AIDN](https://aidn.jp/contents/), built with **PixiJS v8**, **GSAP**, **React**, **TypeScript**, and **Vite**. Four miniature Fat Majin Buu characters exercise inside a living, full-screen animated diorama—each with articulated limbs, secondary spring physics, reactive expressions, and playful physics.

---

## Quick Start

```bash
# Install dependencies
npm install

# Start development server (http://localhost:5173/)
npm run dev

# Inspect the 4-character asset & rig preview sheet
# Open http://localhost:5173/?preview=1

# Run unit tests (physics springs, 2-bone IK, animation state machine)
npm test

# Typecheck and production build
npm run typecheck
npm run build
```

> **Windows PowerShell note:** If `npm.ps1` is blocked by execution policy, invoke `npm.cmd` and `npx.cmd`.

---

## Interactive Stations

| # | Station | Mouse / Touch | Keyboard | Mechanics |
|---|---------|---------------|----------|-----------|
| **01** | **Pull-up Buu** | Click / Tap | `1` or pill button | 2-bone IK arms lock hands to the bar; belly jiggles; antenna reacts to momentum; repeated reps build fatigue until a comedic refusal & recovery. |
| **02** | **Cardio Buu** | Move cursor horizontally / Swipe (tap to boost) | `2` or pill button | Pointer velocity drives treadmill speed, scrolling belt stripes, leg stride, billowing cape, sweat drops, speed lines, and sustained-sprint exhaustion. |
| **03** | **Bench Press Buu** | Press & Hold (release to lower) | Hold `3` or hold Bench pill | Unified barbell + weight plates rise under spring resistance; 2-bone IK elbows extend; arm vibration & effort grow; feet wiggle on strain. |
| **04** | **Boxing Buu** | Click / Tap punching ball or Buu | `4` or pill button | Wind-up anticipation, impact strike with stars & speed lines, and damped spring physics oscillating the purple punching ball and silver rod. |

### Global Living Gym & Easter Eggs
- **Pointer Awareness & Parallax**: Characters subtly glance toward your cursor and the diorama shifts gently with depth.
- **Idle Life**: Inactive characters gently breathe, bounce, or drift into brief `Zzz` naps.
- **Candy Celebration**: Every 15 combined reps drops a wrapped Majin candy bonbon and triggers a synchronized celebration across all four Buus.
- **Optional Audio**: Muted by default; toggle the upper-right speaker button to enable synthesized Web Audio API cartoon SFX.

---

## Documentation

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for:
- Character rig hierarchies and joint constraints
- Replacing or regenerating sprite assets
- Modifying GSAP timelines and secondary physics
- Adding new exercise stations
- Known limitations
