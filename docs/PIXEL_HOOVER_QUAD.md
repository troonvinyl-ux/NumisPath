# Pixel Hoover Quad — independent Studio experiment

Route: `/studio/pixel-hoover`. Version: `pixel-hoover-quad-1.0.0`.

## Preserved foundation

The supplied four-robot Pixel Hoover rules remain the cleaning engine: one robot per quadrant, corner starts, the original HSV saturation/brightness collision rule, axis bounces, bounded velocity variation, circular brush consumption and a shared removal mask. Robot centres cannot leave their quadrants. The brush may overlap quadrant boundaries, and all robots use the same mask, so a divider is never reserved as a visible seam. Original RGB pixels and retained alpha are never changed.

## Completing the experiment

- An exterior-connected safety gate is computed once on the ORIGINAL full-resolution image. Four-neighbour traversal admits only original threshold-matching pixels and existing transparency connected to the canvas border. This gate does not remove anything; only robot brushes write the removal mask. Enclosed matching details cannot be consumed, even when a large brush overlaps the coin.
- Each robot remembers repeated coarse bounce cells, skips already-consumed shared pixels and switches from bouncing to directed coverage when a path repeats or exceeds its exploration budget.
- Directed coverage uses a memorised four-neighbour depth-first walk over permitted exterior cells within that robot's quadrant. Traversal follows adjacent pixels and backtracks without going through protected coin pixels. Disconnected quadrant pockets are safely redeployed into permitted exterior-connected cells; this is explicitly counted, not presented as motion through the coin.
- Brush radius decreases with the total remaining fraction: 8 px above 50%, 4 px above 15%, 2 px above 2%, then 1 px. The chosen starting radius is an upper limit.
- Completion requires exactly ZERO exterior-connected opaque candidate pixels remaining. Random-path stagnation is never treated as success. Missing background candidates and no surviving foreground produce explicit non-success states with no automatic cutout.
- Four robots are advanced cooperatively over one worker's shared image and mask. They are simultaneous agents, not four threads copying separate masks. Production mode runs the identical engine without animation waits, yielding only to process browser control messages.

## Interface and exports

Upload JPEG/PNG/WebP, choose a real euro test photograph or run the clearly labelled synthetic yellow control. Start, pause, resume and restart; set speed, brush radius and saturation/brightness thresholds. Toggle robots, quadrant guides and automatic download. Inspect zoomable original-colour canvas, per-robot counts, remaining candidates, protected enclosed pixels and elapsed/CPU timers.

Finished output: full-resolution transparent PNG, original-size-detail cropped/centred transparent PNG and cropped/centred white-canvas PNG. White is composited only for its separate preview; transparent output retains original RGB. Robot overlays never enter the pixels or exports. Automatic transparent-PNG download is attempted once; browsers may require manual Export PNG. PNG encoding uses the existing local canvas utility (also compatible without worker OffscreenCanvas).

Images are capped at 12 megapixels to bound worker/mask memory; centred canvases at 32 million pixels. Photograph resolution is never silently reduced. Only live diagnostic previews are downsampled. Changing detection rules requires a fresh run. Speed/pause changes do not change classification or reset the shared mask.

## Important physical-boundary limitation

HSV identifies bright saturated exterior pixels, NOT the physical identity of every coin. Enclosed yellow details behind a protected rim are preserved. Bright saturated coin material connected directly to an equally bright saturated background can still be consumed; a dark or neutral background may not match at all. No accuracy percentage or commercial-readiness claim follows from complete candidate coverage. Inspect coin material, irregular flans, patina, rim and attached background against the original. This experiment cannot guarantee fidelity on arbitrary backgrounds with these rules alone.

## Scope

No AI, external processing API, paid service, server upload, authentication, database, inventory, identification, valuation, subscriptions, TracePath or existing photo pipeline changes. The experimental route and Studio link are added; the SWISH build-profile copier includes the independent module without changing backend behaviour. No original single-robot experiment is replaced.

## Verification and current evidence

The original yellow-background coin photograph is NOT present in this repository. The initial demo is synthetic and must not be reported as a successful real-photo test. The remaining real photographs are the existing `/studio/samples/01.jpg`–`10.jpg` collection, with no verified reference masks for this algorithm.

This editor has no shell or interactive browser execution tool. Regression scripts and browser tests have been added, but their results, real-photo fidelity, published-site operation and physical mobile-device acceptance have not been measured here. No benchmark times or accuracy percentages are invented.

### Run locally / CI

```sh
node --test scripts/test/pixelhoover.test.mjs
npx tsc --noEmit -p tsconfig.app.json
npx vite build
npx playwright test --config scripts/pixelhoover-playwright.config.mjs
```

Browser tests require `@playwright/test` and installed Chromium/WebKit browsers. They check desktop Chromium and mobile WebKit EMULATION, which is not a physical mobile device. The core regression suite is picked up by the existing `scripts/test/*.test.mjs` workflow.

### Original photo and published-site acceptance

```sh
PIXEL_HOOVER_ORIGINAL=/absolute/path/original-yellow-coin.jpg \
PIXEL_HOOVER_BASE_URL=https://numispath.com \
npx playwright test --config scripts/pixelhoover-playwright.config.mjs
```

The original-photo test explicitly skips when the actual file is absent. It checks exact completion and PNG creation and saves a screenshot, not independently verified rim accuracy. After publishing, first run that actual yellow photograph, then the other backgrounds; record browser/device, image dimensions, thresholds, elapsed time, CPU time, removed/remaining/protected counts, attached background and any removed material. Test a physical mobile browser separately. Export the diagnostic JSON and all three PNGs. Human inspection is mandatory before accepting a result as a usable coin photograph.
