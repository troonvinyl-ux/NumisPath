# Pixel Hoover Quad — independent Studio experiment

Route: `/studio/pixel-hoover`. Version: `pixel-hoover-quad-1.2.0`.

## Default: irregular contour + separate foreground sweep

The latest mode no longer assumes a circle. It implements local TypeScript equivalents of LAB conversion, Gaussian blur, Otsu thresholding, morphological closing, external contour extraction and Douglas–Peucker approximation. No OpenCV runtime download, network image processing or paid API is required. The original HSV background experiment remains selectable in **Detection method**; its operation is documented separately below.

1. Conservatively trim near-solid black/white top and bottom bars (including sparse status icons), only when they end in a broad abrupt transition to a photo. A normal white photographic margin is kept. Non-neutral toolbars and heavily decorated status bars may require manual cropping; no claim of universal screenshot recognition is made.
2. Sample the remaining original photograph's outer 10 px border in CIE LAB/D65, using robust channel medians. Calculate pixel/background colour distance on an analytical image capped at 1024 px on its longest side. The original RGB array is immutable.
3. Apply a separable 5×5 Gaussian, adaptive Otsu threshold, gentle 3×3 closing, central connected-component selection and external-boundary tracing. Fill only enclosed holes; exterior-connected indentations remain part of the boundary. Select the largest near-central component; never substitute a circle, ellipse or convex hull. Approximation tolerance is 0.55 analytical pixels, with a simple-polygon check and unsmoothed fallback. Very fine features below analytical resolution remain a limitation, not verified preservation.
4. Save ordered polygon vertices in original and cropped coordinate systems, original bounding box, centroid, screenshot offsets, LAB sample, Otsu threshold and warnings. Clipped, absent and invalid contours fail explicitly. Low contrast and multiple plausible objects generate visible warnings; a plausible outline is not proof of physical accuracy.
5. Rasterise the polygon at original resolution with a binary pixel-centre scanline mask. Every exterior pixel has alpha exactly zero. Retained original RGB/alpha bytes are unchanged in the raster. Display a tight bounding-box crop with up to 20 original pixels of padding, respecting the trimmed photo edges. Full-resolution PNG retains the original screenshot dimensions with removed bars transparent; centred outputs are separate.
6. Divide motion at the polygon's **true floating-point centroid**. Grid ownership follows pixel centres, with no unowned divider pixels. The four robots operate inside the coin's opaque alpha mask, reflecting velocity using the nearest polygon edge normal (`v − 2(v·n)n`) and axis-normal reflection at centroid dividers. Subpixel swept collision checks prevent tunnelling; memory-backed adjacent traversal and explicitly counted reseeds provide complete coverage of disconnected quadrant pockets.
7. The robot mask is a **separate dust/sweep mask**, not a photographic removal mask. Brushes can overlap dividers but never change coin RGB or alpha. The original alpha-enabled canvas and independently cleared dust canvas are separate DOM layers. Toggle the sweep overlay to inspect the already-isolated coin. Completion requires zero unswept foreground dust pixels, not a stagnation timeout.
8. Export PNG through a clean HTML canvas with `{ alpha: true }`, binary mask and `globalCompositeOperation = 'source-in'`. No solid background is drawn into transparent exports. Dust, robot and guide layers never enter exports. A separately labelled white-canvas export deliberately composites only its own preview.

LAB/Otsu cannot guarantee separation of all patina, shadows and similar-coloured/textured backgrounds. Inspect the detected rim against the unchanged original. Dust completion is not a background-removal accuracy score. Real-photo and physical mobile acceptance remain unverified in this editor.

## Protected perimeter (experimental comparison)
 
Select **Protected perimeter · bridge narrow gaps (experimental)**, then Apply cleaning rules and Start cleaning. The original LAB/Otsu and HSV methods remain available; the default is unchanged.
 
After selecting the central component, an additive morphological closing bridges narrow contour breaks caused by background-like coin material. The radius is 4% of the narrower detected coin dimension, at most 32 analytical pixels, using a square kernel; broad notches are not deliberately filled and no ideal circle or hull is imposed. The original provisional foreground is retained, newly enclosed regions are filled, and a proposed expansion above 15% of the provisional area fails explicitly. The final closed polygon exclusively determines transparent alpha; the original photographic pixels inside it are used without inpainting or enhancement. Telemetry reports the radius and added analytical pixels, not a verified accuracy score. The four dust-sweep robots cannot modify the saved mask.
 
This deliberately trades possible retained background or bridged genuine narrow chips for reduced loss of coin material. Check the original photograph beside the output; it cannot reconstruct pixels from an already-transparent export. Not yet validated against the supplied real coin photograph. The two Pixel Hoover unit suites were executed on a local copy of the pinned source using Node 24 native TypeScript stripping instead of the normal TypeScript loader: 30 passed. Browser and full production build remain to be checked. The centroid-divider ownership mismatch and the missing detection-panel component in the prior revision were corrected so the comparison can run and report its diagnostics.
 
## Preserved HSV comparison foundation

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
node --test scripts/test/pixelhoover.test.mjs scripts/test/pixelhoover-contour.test.mjs
npx tsc --noEmit -p tsconfig.app.json
npx vite build
npx playwright test --config scripts/pixelhoover-playwright.config.mjs
```

Browser tests require `@playwright/test` and installed Chromium/WebKit browsers. They check desktop Chromium and mobile WebKit EMULATION, which is not a physical mobile device. Both core suites are picked up by the existing `scripts/test/*.test.mjs` workflow. New contour regression cases cover LAB neutrality, conservative screenshot trimming, irregular chips, enclosed highlights/shadows, white/black/yellow backgrounds, coordinate transforms, exact exterior alpha, immutable photograph/dust separation, centroid ownership, normal reflection and fast/incremental parity. Tests were authored but not executed here; these synthetic fixtures are not evidence of real-photo reliability.

### Original photo and published-site acceptance

```sh
PIXEL_HOOVER_ORIGINAL=/absolute/path/original-yellow-coin.jpg \
PIXEL_HOOVER_BASE_URL=https://numispath.com \
npx playwright test --config scripts/pixelhoover-playwright.config.mjs
```

The original-photo test explicitly skips when the actual file is absent. It checks exact completion and PNG creation and saves a screenshot, not independently verified rim accuracy. After publishing, first run that actual yellow photograph, then the other backgrounds; record browser/device, image dimensions, thresholds, elapsed time, CPU time, removed/remaining/protected counts, attached background and any removed material. Test a physical mobile browser separately. Export the diagnostic JSON and all three PNGs. Human inspection is mandatory before accepting a result as a usable coin photograph.
