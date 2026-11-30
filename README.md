# BUU GYM — Interactive Toys

A playful two-layer digital collection of interactive Majin Buu gym figurines, inspired by [daniwell's AIDN](https://aidn.jp/contents/).

- **Layer A — The Collection (`#/`)**: A calm, warm editorial grid of continuously animated figurine previews (`Pull-up`, `Boxing`, `Bench Press`, `Cardio`, `Candy`, and `?` Surprise).
- **Layer B — Individual Experiments (`#/toy/<id>`)**: Full-screen **PixiJS v8 + GSAP** interactive playgrounds, each bathed in its own flat pastel stage with only a minimal `←` back arrow and a circular sound toggle.

---

## Quick Start

```bash
npm install
npm run dev      # http://localhost:5173/
npm test         # Vitest unit tests (springs, 2-bone IK, state machine)
npm run typecheck
npm run build
```

> **Windows PowerShell:** Use `npm.cmd` / `npx.cmd` if `npm.ps1` execution policy is restricted.

---

## The Toys

| Toy | Route | Interaction |
|---|---|---|
| **Pull-up Buu** | `#/toy/pullup` | Grab & drag Buu upward or click/`Space` to pull up; belly compresses, boots swing, antenna whips, and repeated effort triggers comedic refusal. |
| **Boxing Buu** | `#/toy/boxing` | Click/`Space` to wind up and punch the purple reflex ball; visible elastic ball squash deformation, white impact slashes, rhythm rings, and damped spring recoil. |
| **Bench Press Buu** | `#/toy/bench` | Press & hold (or hold `Space`) to fight the heavy barbell upward; dynamic barbell flex, vibrating IK arms, kicking boots, and exhausted recovery every 5 reps. |
| **Cardio Buu** | `#/toy/cardio` | Move cursor horizontally (or swipe/tap/`Space`) to drive treadmill speed, cape flutter, `"O"` huffing expression, speed lines, and overdrive stumble. |
| **Candy Buu** | `#/toy/candy` | Click/`Space` to wave the lollipop, curl his antenna, and pop bouncing wrapped Majin candies. |

Audio is optional and muted by default; toggle the upper-right icon inside any experiment to enable synthesized Web Audio API sound effects.

With sound on, Buu also reacts with voice lines (`public/assets/voice/`). `src/data/voiceMap.ts` maps each toy action to a pool of clips, and `src/audio/VoiceDirector.ts` decides when he talks: random pick with no repeats, per-action chance and cooldown, and one line at a time, where big moments cut off small ones.

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for architecture, asset notes, and customization details.
