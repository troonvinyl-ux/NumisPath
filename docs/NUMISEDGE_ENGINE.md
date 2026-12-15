# NumisEdge 0.1.0 — experimental independent engine

## Scope and independence

This is a separately organised photographic processing SDK prototype, integrated only into `/studio`. Core code is under `src/lib/numisedge/`; it imports no React, SWISH services, database client, authentication, OnSpace APIs, billing or production photography module. No method calls another method. There is no algorithm fusion or fallback detector. All photographs and classifications are processed locally. No new dependencies were introduced.

This session does not replace `localCoinMask.mjs`, `localCoinPhoto.ts`, the identification page, collections, selling, authentication or any backend. The pinned build script only gains copying of the experimental modules so the studio can be packaged; its existing production transformations are unchanged.

## Public interface

```ts
import { processImage, defaults, render, projectMask, accuracy } from './numisedge';
const result = processImage('colour', rgbaRaster, defaults('colour'), false);
const sourceMask = projectMask(result.foregroundMask, result.imageWidth,
  result.imageHeight, original.width, original.height);
const transparentRgba = render(original, sourceMask);
```

`Raster` contains width, height and decoded RGBA pixels. The core requires opaque input, at least 16 pixels per side and at most two million processing pixels. Browser input supports JPEG/PNG/WebP, maximum 20 MB and 24 megapixels. Unsupported/transparent sources fail explicitly. Browser processing shortlists maximum sides 320, 480, 640 or 768, never upscales, and decodes/normalises only once per test input. Each worker receives a separate copy of the same processing raster. Ground truth is not passed to `processImage`.

Every method returns algorithm ID/version, processing time, processing dimensions, foreground mask, uncleaned mask, pixel-grid boundary and all contour loops, bounds, pixel count, coverage, heuristic confidence, warnings, diagnostic rasters, statistics and success. `success` means an algorithm produced a nonempty/nonfull mask with valid closed grid contours and did not reject its own evidence. It does **not** mean photographic acceptance, verified object attribution or 99% accuracy.

The optional common cleanup selects a centre-containing connected component, otherwise the largest component. It is disabled by default, does not fill holes or smooth edges, applies identically after every method, and preserves the raw classification and its diagnostic image. There is no silently substituted algorithm. Connectivity/count statistics and contour validity remain separate from confidence.

## Independent mathematical methods

1. **Colour / CIELAB** (`colour-segmentation.ts`): convert sRGB to D65 CIELAB; deterministic four-cluster k-means over the perimeter sample band; classify by nearest CIE76 ΔE and an explicit decision ratio. No gradients or texture classifier. Parameters: perimeter width, ΔE threshold, decision threshold. Diagnostics: actual sample locations, ΔE heatmap, binary classification. Similar colours, shadow colour and non-dominant backgrounds can defeat this model.
2. **Seeded background growth** (`background-region-growing.ts`): CIELAB seed acceptance plus breadth-first connected expansion constrained by parent-neighbour ΔE and nearest global perimeter model ΔE. Seeds may use the perimeter, corners or one custom point. Optional central protection is explicit. Four/eight-neighbour expansion is configurable. Diagnostics include accepted seeds, arrival order, queue-traversal snapshots and final background/remaining foreground. Unreachable background, contaminated seeds and protected background can produce false foreground. The background colour model is a shared mathematical primitive, not colour algorithm output or fallback.
3. **Gradient / enclosing contour** (`gradient-contour.ts`): separable box denoising, luminance Sobel magnitude, configurable gain and weak/strong hysteresis. Optional square morphological closing has radius r and approximate gap span 2r; it is off by default. Find regions enclosed by the edge barrier, excluding perimeter-connected background; rank by area and central proximity. Diagnostics: gradient strength, edges, closed edges, all enclosed interiors/candidate contour overlays and selected mask. This is not full Canny and does not fit a circle. The returned interior excludes the edge band; fine inscriptions may form competing enclosures. No enclosing region means explicit failure.
4. **Texture** (`texture-segmentation.ts`): integral-image local standard deviation and eight-bin Shannon entropy, normalised by 64 and 3 respectively. Compare descriptor distances to independently sampled foreground/background texture means. Mean colour is not a classification feature. Adjustable window/scale, distance tolerance and sample regions. Flat textures intentionally fail when descriptor separation is insufficient. Windows straddling a real boundary can lose/add coin pixels; no colour fallback or smoothing hides this.
5. **Radial optical boundary** (`radial-optical-boundary.ts`): bilinear luminance sampling along 360–1080 directions from a configurable probable centre. Search configurable radius interval; score before/after brightness gradients, local rim highlights and darker exterior troughs. Penalise a brightening recovery from a dark preceding trough to reduce cast-shadow-edge selection. Up to six spatially separated candidates per ray enter cyclic dynamic programming with a neighbouring-radius jump penalty, **not** a circular-radius constraint. Missing rays may interpolate only within the explicitly allowed run length; interpolated candidates have zero evidence confidence. Larger evidence gaps fail. A star-shaped polygon is rasterised from the selected radii. Diagnostics expose rays, candidates, highlights, troughs and each full intensity profile. Strong concavity, off-centre guidance, occlusion and shadows remain limitations. Optical evidence is a heuristic, not a proven physical-contact classifier.

## Masks, boundaries and rendering

Masks are binary in processing coordinates. Grid contours trace actual occupied pixel sides; vertices are integer pixel-corner coordinates, with no geometric fit. Multiple outgoing edges at a vertex (diagonal-touch ambiguity) or an unclosed trace mark validity false. Single-outgoing-edge closed traces are simple grid loops; holes are retained and reported. The largest absolute-area loop is `boundaryCoordinates`; `contours` includes the rest.

Nearest-cell mask projection maps from processing to original dimensions. It is **not** a new high-resolution detector and cannot recover details lost at the processing resolution. The renderer then copies the original decoded foreground RGB values without resizing the photograph, sets alpha to 255 for retained pixels, crops to detected bounds and centres them on a square at 88% maximum-axis occupation. Removed pixels are transparent. There is no beautification, sharpening, reconstruction, RGB modification or generated coin detail. The browser encodes the returned RGBA through a PNG canvas. Very large results above 32 million canvas pixels fail export explicitly; masks/diagnostics remain inspectable.

## Timing and metrics

Timing scopes are disclosed: decode includes fixture fetch/normalisation; algorithm time includes each method's descriptors/classification/own diagnostics; shared mask time includes component/contour statistics and common diagnostic raster creation; projection, original-RGB raster rendering and browser PNG encoding are separate. PNG time includes all diagnostic encodings. Worker transport and ground-truth scoring are not included in core processing time. Execution failures have unavailable timings, not claimed zero-speed benchmarks.

Foreground coverage is occupied pixel fraction, never accuracy. Confidence is a method-specific heuristic and not calibrated across algorithms. Statistics include disconnected regions, holes, closure and validity.

When a verified mask exists, score IoU = TP/(TP+FP+FN), Dice = 2TP/(2TP+FP+FN), precision and recall. Boundary accuracy is the harmonic mean of matched boundary fractions in each direction, using Euclidean pixel distance within a declared tolerance (default two processing pixels). Original-resolution projection metrics are also shown, with scaled boundary tolerance. Manual masks must match original dimensions and be independently verified by the operator before metrics appear. No ground truth means no claimed accuracy percentages or false-pixel counts.

Initial targets remain IoU ≥99%, exact foreground preservation where possible, no false-positive background and valid contours. Targets are not achieved merely by producing a PNG. Failed and imperfect results remain in the comparison and exports.

## Dependency and IP register

| Item | New dependency? | Licence / obligation |
|---|---|---|
| NumisEdge algorithm/core/render/fixture source | Original code in this change | No outbound SDK licence is granted by this implementation; owner/counsel must decide distribution terms and confirm ownership before commercial licensing. |
| CIELAB, Sobel, entropy, flood-fill, dynamic programming | Mathematical techniques, implemented here | No proprietary third-party source was copied. No novelty, patentability or freedom-to-operate claim is made. |
| Browser typed arrays, canvas, workers, PNG encoding | Platform APIs | No external processing provider or paid service. |
| Existing TypeScript build/test dependency | Already installed | Apache-2.0; applicable notices required if redistributed. Used by test/build tooling, not imported by SDK runtime. |
| Existing React / React Router / lucide-react / sonner | Existing laboratory dependencies | MIT; retain their applicable copyright/licence notices when distributing the frontend. Not imported by SDK core. |
| Existing euro-photo fixture dataset | Retained, unchanged | MIT according to existing `public/studio/samples/README.txt`; retain its provenance and notice when redistributing those fixtures. Synthetic fixtures are authored here independently. |

No copyleft dependency, model weights, third-party background-removal implementation or external AI service was introduced. The core can later be packaged for commercial distribution but this is not legal clearance, a production SDK release, a licensing system or a server/API product.
