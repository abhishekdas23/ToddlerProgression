# 🦕 Dino Discovery Island (`ToddlerProgression`)

An interactive, storybook-illustrated mathematics & intuitive physics PWA built for a 3.5–4.5-year-old advancing beyond single-digit addition into **hands-on splitting & sharing, bridging 10, teen sums, subtraction across 10, double-digit place value, and intuitive 2D physics**.

## Live URL (GitHub Pages)
Published automatically via GitHub Actions to `abhishekdas23.github.io/ToddlerProgression/`.

## What's Inside Prototype v2
- **🍊 Dino's Orange Picnic (Mid-Screen Touch & Drag Game):** Starts with 10 juicy oranges in a woven picnic basket on the left and Dino's backpack on the right—touch and drag (or tap-to-fly) 5 oranges into Dino's bag so 5 remain on each side! Scales across Months 1–6 into teen splits, bridging 10, and fair sharing up to 20.
- **🦖 Hop-Line Canyon:** Parabolic gravity arcs across numbered stones with **Golden 10-Stones**, glowing dangling fruit targets, and Baby Dino / Mega T-Rex jump pads.
- **⚖️ Volcano Seesaw:** Snappy 60 Hz lever torque physics with a storybook 3-horned Triceratops, **Snap-to-Ten fusion** (10 single pebbles fuse into a Golden `10`-Boulder), and dual-input drag-and-drop or tap-to-place.
- **🌙 Dino Physics Sandbox:** Free-play bouncy oranges, heavy `10`-boulders, kickable raptors, and **Earth vs. Moon** low-gravity mode.
- **Storybook Graphics & Joyful Celebrations:** Multi-layered valley with swaying palm trees, shaded blinking dinosaurs, animated victory confetti, celebratory banners, and warm spoken congratulations whenever a goal is reached.
- **Human-Like Phrased Voice + One-Tap Global Mute:** Automatically selects the most natural human voice available on the device, inserts natural breathing pauses between sentences/commas, and provides a permanent top-right **`🔊 / 🔇`** mute toggle on every screen.
- **Automated Verification Gate:** Every push runs TypeScript strict checking, 900+ Vitest curriculum/physics/speech tests, production Vite bundling, and Playwright real-browser E2E testing across tablet (`1280×800`) and phone (`915×412`) viewports before deploying.

## Local Development & Verification Loop
```bash
npm install
npm run dev       # Instant phone/tablet testing over local Wi-Fi via Vite --host
npm run verify    # Runs: typecheck -> vitest -> build -> playwright E2E
```
