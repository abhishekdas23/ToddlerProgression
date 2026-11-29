# 🦕 Dino Discovery Island (`ToddlerProgression`)

An interactive, zero-word mathematics & intuitive physics PWA built for a 3.5-year-old who already masters single-digit addition and is advancing into **bridging 10, teen sums (11–20), subtraction across 10, double-digit place value, and intuitive 2D physics**.

## GitHub Pages Deployment
In **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**. Once the workflow completes, the app publishes to `abhishekdas23.github.io/ToddlerProgression/`.

## What's Inside Prototype v1
- **Hop-Line Canyon:** Parabolic gravity arcs across numbered boulders with **Golden 10-Stones**, Baby Dino (`+1`, `+2`, `−1`) & Mega T-Rex (`+5`, `+10`) jump pads, plus non-punitive physicalized hints.
- **Volcano Seesaw:** Real fixed-timestep rotational torque physics (`60 Hz`), **dual-input magnetic drag-and-drop AND tap-to-place**, and **Snap-to-Ten fusion** (10 single pebbles physically fuse into a Golden `10`-Boulder!).
- **Dino Physics Sandbox:** Free-play bouncy eggs, heavy `10`-boulders, jumping raptors, and an **Earth vs. Moon low-gravity** toggle.
- **Toddler-Proof Parent Gate:** Hold `⚙️` (top-left, clear of the bottom wrist-rest dead zone) for ~2 seconds to switch across all **6 Months of Progression**, toggle voice/SFX/scaffolds, or launch the **Live Visual Self-Test Loop** (`?autotest=1`).
- **Automated Functional & UI Test Gate:** Every push runs TypeScript checks, Vitest headless physics/curriculum fuzzing (600+ seeded rounds), and Playwright real-browser functional & UI invariant testing across both tablet (`1280×800`) and phone (`915×412`) viewports before deploying to GitHub Pages.

## Local Development & Verification Loop
```bash
npm install
npm run dev       # Instant phone/tablet testing over local Wi-Fi via Vite --host
npm run verify    # Runs: typecheck -> vitest -> build -> playwright E2E
```
