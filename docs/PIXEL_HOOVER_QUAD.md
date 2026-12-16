# Pixel Hoover Quad — independent Studio experiment

Route: `/studio/pixel-hoover`. Version: `pixel-hoover-quad-1.4.1`.

## Irregular contour + separate foreground sweep

Both contour modes avoid assuming a circle. The following steps describe the original LAB/Otsu comparison, with common export and robot behaviour; the new default adds the protected-perimeter stages below. It implements local TypeScript equivalents of LAB conversion, Gaussian blur, Otsu thresholding, morphological closing, external contour extraction and Douglas–Peucker approximation. No OpenCV runtime download, network image processing or paid API is required. The original HSV background experiment remains selectable in **Detection method**; its operation is documented separately below.

1. Conservatively trim near-solid black/white top and bottom bars (including sparse status icons), only when they end in a broad abrupt transition to a photo. A normal white photographic margin is kept. Non-neutral toolbars and heavily decorated status bars may require manual cropping; no claim of universal screenshot recognition is made.
2. Sample the remaining original photograph's outer 10 px border in CIE LAB/D65, using robust channel medians. Calculate pixel/background colour distance on an analytical image capped at 1024 px on its longest side. The original RGB array is immutable.
3. Apply a separable 5×5 Gaussian, adaptive Otsu threshold, gentle 3×3 closing, central connected-component selection and external-boundary tracing. Fill only enclosed holes; exterior-connected indentations remain part of the boundary. Select the largest near-central component; never substitute a circle, ellipse or convex hull. Approximation tolerance is 0.55 analytical pixels, with a simple-polygon check and unsmoothed fallback. Very fine features below analytical resolution remain a limitation, not verified preservation.
4. Save ordered polygon vertices in original and cropped coordinate systems, original bounding box, centroid, screenshot offsets, LAB sample, Otsu threshold and warnings. Absent and invalid contours fail explicitly. A valid contour reaching a photograph edge now produces a visible contact warning and can be exported; no missing coin material is reconstructed. Low contrast and multiple plausible objects generate visible warnings; a plausible outline is not proof of physical accuracy.
5. Rasterise the polygon at original resolution with a binary pixel-centre scanline mask. Every exterior pixel has alpha exactly zero. Retained original RGB/alpha bytes are unchanged in the raster. Display a tight bounding-box crop with up to 20 original pixels of padding, respecting the trimmed photo edges. Full-resolution PNG retains the original screenshot dimensions with removed bars transparent; centred outputs are separate.
6. Divide motion at the polygon's **true floating-point centroid**. Grid ownership follows pixel centres, with no unowned divider pixels. The four robots operate inside the coin's opaque alpha mask, reflecting velocity using the first struck polygon edge normal (`v − 2(v·n)n`) and axis-normal reflection at centroid dividers. Subpixel swept collision checks prevent tunnelling; memory-backed adjacent traversal and explicitly counted reseeds provide complete coverage of disconnected quadrant pockets.
7. The robot mask is a **separate dust/sweep mask**, not a photographic removal mask. Brushes can overlap dividers but never change coin RGB or alpha. The original alpha-enabled canvas and independently cleared dust canvas are separate DOM layers. Toggle the sweep overlay to inspect the already-isolated coin. Completion requires zero unswept foreground dust pixels, not a stagnation timeout.
8. Export PNG through a clean HTML canvas with `{ alpha: true }`, binary mask and `globalCompositeOperation = 'source-in'`. No solid background is drawn into transparent exports. Dust, robot and guide layers never enter exports. A separately labelled white-canvas export deliberately composites only its own preview.

LAB/Otsu cannot guarantee separation of all patina, shadows and similar-coloured/textured backgrounds. Inspect the detected rim against the unchanged original. Dust completion is not a background-removal accuracy score. Real-photo and physical mobile acceptance remain unverified in this editor.

## Default: protected perimeter — LAB + Sobel + elliptical bridge
 
**Protected perimeter · LAB + Sobel + elliptical bridge** is selected by default. The original LAB/Otsu and HSV methods remain available for comparison.

1. Calculate absolute CIE LAB difference from the robust border sample and a Sobel edge magnitude across all three LAB channels. Combine the smoothed colour difference and weighted edge evidence using **max(colourDifference, edgeStrength)** before Otsu thresholding. Cap the boosted edge evidence at the measured colour-contrast peak. Exactly background-coloured locations do not receive a symmetric exterior Sobel halo; their missing rim evidence is handled by perimeter repair.
2. Suppress shallow, neutral, smooth darkening (A/B distance ≤ 4.5, L darkening ≤ 28, local gradient < 5.5) as plausible cast shadow, not as a blanket greyscale rejection. Sharp steps, chromaticity differences and deeper darkening remain possible edges. This is a conservative shadow heuristic, not a physical shadow classifier.
3. Select the principal central component. Apply strong additive morphological closing with an **elliptical kernel** (diameter 15–25 analytical pixels for ordinary analysis sizes, scaled smaller for small inputs). The radius is 6.5% of the narrower provisional dimension, bounded to 2–12 pixels; nearby independently detected edge candidates within twice that radius can reconnect. Preserve the seed-connected component and fill enclosed holes. Large repairs (over 15% of the incomplete provisional area) now produce a visible inspection warning and percentage telemetry, not a processing error: sealing a small rim break can legitimately restore a large enclosed interior. Bounded kernel, connected-component and valid-polygon checks remain. The image-edge check reports contact rather than blocking an otherwise valid contour. Unlike a circle or convex hull, a broad genuine flan notch can stay open; narrow genuine chips can also be bridged.
4. Extract and simplify the resulting irregular external contour with the existing validated polygon routine. Rasterise once at original resolution into a filled binary perimeter; alpha is **255 inside, 0 outside** on accepted opaque source photographs. No colour, luminance, shadow or edge tests are applied to pixels after they are inside the final polygon. Reject pre-existing transparency inside that perimeter rather than inventing lost detail from an already-cut-out PNG.
5. Keep the four robots on a separate dust mask. During the bounce phase, detect the first polygon-segment intersection or actual centroid-divider collision, reflect the velocity vector using the struck edge normal, and reject unsafe reflected paths. The existing directed-coverage and counted reseed phases preserve deterministic completion inside owned, opaque mask cells. Robots can never write the export alpha mask.

Telemetry identifies edge-supported signal pixels, neutral shadow candidates suppressed, the closing radius and additional protected analytical pixels and percentage of provisional area. These are diagnostic counts, not an accuracy score. The exact physical perimeter cannot be guaranteed where rim and background are visually indistinguishable; false retention of background is possible, particularly around genuine chips or attached shadows.

## Default rim cleanup (switchable comparison)

**Remove paper texture and halo (conservative)** is enabled by default in Protected Perimeter mode. Switch it off and apply the cleaning rules to compare the preceding protected-mask method on the unchanged source.

- Sample the original photo into LAB analysis channels and apply a true 5×5 median filter before background differences and Sobel gradients. Keep unfiltered source evidence separately, including coherent bright specular rim steps; never filter photographic output pixels.
- After additive closing and hole filling, apply a separable 15×15 binomial Gaussian to the binary mask and threshold at greater than 128/255, producing only binary values. Propose a two-analysis-pixel elliptical erosion of the result to shave thin halo. High-confidence source-supported boundary pixels veto smoothing and erosion, rather than blindly shaving the physical rim; restore strongly supported median-filtered corners within two adjacent analysis pixels and fill any enclosed holes again.
- Re-extract the validated irregular polygon from the cleaned mask. The final full-resolution photo is cut using only this filled polygon, with no change to interior RGBA and exactly zero exterior alpha. Robots remain separate and use the updated polygon for collision.
- Telemetry separately reports smoothed fringe, shaved halo, evidence-protected rim and restored rim pixels. These are analytical operations, not proof of physical accuracy. Pixel widths refer to the capped analysis resolution, not necessarily the original photograph.

A known-mask synthetic noisy-paper control with seven grey streaks retains 49 unwanted streak pixels with cleanup off and zero with it on; total retained background drops from 729 to 10 pixels, with no known coin pixels removed in this control. This does not guarantee every physical rim or paper texture is correctly separated. A narrow real metal projection and a similar-coloured background streak can be indistinguishable.

## Photograph edge contact

When a valid contour reaches the actual (possibly screenshot-trimmed) photograph boundary, report the affected edge(s) and allow preview/export of the visible pixels. Mask smoothing and halo erosion replicate boundary samples instead of assuming the area beyond the photograph is transparent, preventing accidental frame-edge shaving. Final polygon coordinates are bounded to the available photo; no padding or image generation is used to reconstruct unseen parts. Inspect edge-contact outputs: the rim may really be cropped, or a background attachment may have been misidentified. The original full-resolution PNG retains the original dimensions.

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

The two Pixel Hoover unit suites were executed locally on the pinned GitHub sources using Node 24 native TypeScript stripping in place of the normal TypeScript loader: 37 tests passed. The additional test rotates a deliberately clipped synthetic coin against all four photo edges, checks preservation of the known visible coin pixels and binary source-resolution exports, and verifies the separate robot sweep completes. The added large-repair fixture closes a narrow opening into an extensive background-coloured interior; the 92.0% expansion is warned about but completes with an immutable binary export mask. A generated irregular metallic control with known ground truth lost 644 true material pixels in the LAB-only comparison and zero in protected mode; outside-mask retained pixels decreased from 356 to 95. This is a synthetic control, not a real-coin benchmark. The default bundled yellow synthetic control also completed with zero unswept dust. Full production builds, browser automation and the original real photograph remain unverified.

### Run locally / CI

```sh
node --test scripts/test/pixelhoover.test.mjs scripts/test/pixelhoover-contour.test.mjs
npx tsc --noEmit -p tsconfig.app.json
npx vite build
npx playwright test --config scripts/pixelhoover-playwright.config.mjs
```

Browser tests require `@playwright/test` and installed Chromium/WebKit browsers. They check desktop Chromium and mobile WebKit EMULATION, which is not a physical mobile device. Both core suites are picked up by the existing `scripts/test/*.test.mjs` workflow. New contour regression cases cover LAB neutrality, conservative screenshot trimming, irregular chips, enclosed highlights/shadows, white/black/yellow backgrounds, coordinate transforms, exact exterior alpha, immutable photograph/dust separation, centroid ownership, normal reflection and fast/incremental parity. The new metallic-rim fixture checks the exact binary alpha mask, original RGBA bytes, a wide notch, highlight recovery and neutral shadow rejection. Additional tests exercise actual sloped-edge reflection and fractional centroid collision, and reject already-transparent material inside a protected mask. Synthetic fixtures are not evidence of real-photo reliability.

### Original photo and published-site acceptance

```sh
PIXEL_HOOVER_ORIGINAL=/absolute/path/original-yellow-coin.jpg \
PIXEL_HOOVER_BASE_URL=https://numispath.com \
npx playwright test --config scripts/pixelhoover-playwright.config.mjs
```

The original-photo test explicitly skips when the actual file is absent. It checks exact completion and PNG creation and saves a screenshot, not independently verified rim accuracy. After publishing, first run that actual yellow photograph, then the other backgrounds; record browser/device, image dimensions, thresholds, elapsed time, CPU time, removed/remaining/protected counts, attached background and any removed material. Test a physical mobile browser separately. Export the diagnostic JSON and all three PNGs. Human inspection is mandatory before accepting a result as a usable coin photograph.
