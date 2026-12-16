# TracePath 0.2 — independent physical-perimeter experiment

## Scope and status
The existing `FenceFollower` and its two-point, incremental tracing station are retained. TracePath adds a complete computational path from an observed provisional fence through local investigation, refinement, validation, polygon rasterisation and original-resolution photographic outputs. This is **not verified commercial completion**: no new real-photo, published-browser, physical-mobile or under-two-second acceptance results have been measured in this editor. Production photography and all account/backend/inventory services are unchanged.

Open `/studio/fence`; `/studio` retains its link. No replacement segmentation engine, trained model, external AI/API, circle/ellipse fit, convex hull, subscription or database is used.

## Operating the station
1. Select a synthetic control, verified PNG control, retained real euro photograph, or upload the unchanged original. Source loading/decode is the only fixture network activity; private images remain local.
2. For manual inspection, tap the rim and a second point at least four analytical pixels along it. Start/pause/resume/step work as before. Their animation is intentionally slow and is excluded from computational tracing time.
3. **Process automatically** tries up to three independently scouted rim seeds, performs real incremental tracing without artificial delays, then local tightening. **Run guided workflow without animation** uses the same manual guide and attempts a backward continuation if forward tracing stops. **Tighten recorded fence** reuses an already-returned manual trace.
4. Inspect initial fence, each tightening pass and final perimeter independently. Zoom to 8×; enable local normals. Blue is the provisional trace; green is detected support; amber is inferred/unresolved; red is rejected/intersecting movement. The point slider exposes representation, contrast, diagnostic confidence and the decision reason.
5. Inspect every pass's mean and maximum movement, shrinking search band, optical support by **perimeter length**, unresolved runs and measured processing times. Select independent analytical images under diagnostics.
6. Only an approved perimeter produces a black/white mask, uncropped transparent original-resolution PNG, cropped/centred transparent PNG, and white-canvas preview. An unapproved perimeter retains its diagnostics and reasons, but no cutout.
7. Record whether background remains attached or genuine coin material was removed. These are explicit tester observations; the system cannot infer true physical attribution from structural validation alone.
8. Export JSON or a ZIP containing the unchanged decoded original PNG, diagnostic PNGs, outputs, all pass coordinates/evidence/settings, timings and input PNG SHA-256. Do not publish private-photo evidence archives inadvertently.

## Evidence and mathematical approach
The analytical raster is currently maximum-side 640; original RGB is immutable. Float32 maps include luminance, inverse luminance, 2nd–98th percentile contrast stretch, RGB channels, saturation and Sobel luminance derivatives/magnitude/direction. Inverse/contrast/gray are correlated alternatives, not extra confirmation votes.

At each fence point, its adjacent observed segments establish a local tangent and orientation-dependent normal. The engine samples both sides at near and far offsets, as well as neighbouring tangent positions. Each representation is scored using local contrast divided by within-side/tangential noise, consistent interior/exterior ordering, similarity to a frozen exterior anchor, and a penalty for a narrow ridge unsupported by broad side contrast. The best credible local representation is selected. A fixed minimum signal-to-noise setting is not a single global RGB or brightness threshold.

The first search band is ±6 pixels by default, decaying by 0.68 per pass to ±0.5. Movement is only along each local normal and can be inward or outward. Weak/unchanged peaks do not cause global shrinkage. Candidate displacement has a mild hysteresis cost; forward and backward neighbour decisions are reconciled. There is **no coordinate averaging, curvature shrinkage, shape fit or beautification**. Narrow physical notches remain represented by the observed polygon; they are not replaced by straight convex hull edges.

Crossing proposals are locally reverted and recomputed, up to three correction rounds per pass. Weak points are re-investigated on successive narrower passes. A short section bounded by supported neighbours remains marked inferred, not relabelled as measured. Long unsupported sections are not fabricated. Stabilisation requires several progressively narrower passes; default maximum is eight.

### Automatic and backward tracing
Short inward horizontal/vertical probes at 35%, 50%, 65% of the frame locate a sustained contrast transition. A local follower scouts each seed before a full trace, using its selected analytical representation (recorded as `initialRepresentation`), without altering the source photograph. These probes select guide points only; they do not form a foreground mask or impose a radial contour. When manual forward tracing fails, an independent reverse-direction continuation from the same guide may meet its endpoint. Both paths are preserved and the joined contour must still pass all checks. If they do not meet locally, the path stays open.

Automatic seeding is experimental and assumes one substantial, approximately central coin with visible surrounding surface. It can select a shadow or adjacent object; it is not a proven physical-edge classifier. Manual guidance remains available.

## Validation and outputs
A single simple polygon must be observed to close, remain within the observable frame, enclose meaningful area, have no non-adjacent intersections/touches, have at least 97% supported perimeter length by default and no unsupported run longer than six analytical pixels. Every closing section is investigated too. Relaxed settings are reported explicitly and are not quality acceptance.

Validation proves these structural/optical conditions only, **not that the enclosed object is the actual coin**. False physical attribution can still produce a simple, strongly supported polygon. Failed closure or weak evidence produces no mask.

The validated polygon is mapped using source pixel centres: `(analysisCoordinate + 0.5) × sourceScale - 0.5`. Scanline even/odd filling operates directly at the original dimensions, rather than enlarging a low-resolution bitmap. Inside RGB and original alpha are copied unchanged; outside alpha becomes zero. Centring copies pixels without rescaling and adds transparent margins at approximately 88% occupation. Only the separate white preview composites onto white. Analytical resolution still limits physical edge accuracy: original-resolution output does not imply original-resolution edge detection.

## Limitations requiring real-photo investigation
- Texture, glare, patina and contact/cast shadows can provide stronger yet incorrect local evidence. Frozen anchors may themselves lie in shadow or on the coin.
- A provisional fence farther than the search band from the rim cannot be corrected reliably. A greedy initial follower can get lost or follow lettering.
- Strong concavities, tiny chips and abrupt corners may lack enough local normal evidence; preservation must be checked against verified outlines.
- Initial loops/open paths are retained rather than silently repaired with a fictitious closure. Local crossing rejection cannot guarantee every initial loop is repairable.
- No original-resolution normal-search pass is implemented; boundary locations retain analytical uncertainty.
- Worker OffscreenCanvas PNG support is required. Use a current Chrome/Edge/Firefox/Safari release; physical-device behaviour remains unverified.
- Originals up to 24 megapixels and centred canvases up to 32 megapixels can still exceed low-memory device capabilities. Processing has a 60-second safety timeout, not a two-second guarantee.
- The original station retains synthetic-only trace scoring; additional verified real masks score finished outputs only, never guide detection.

## Dependency and commercial register
- New core: authored TypeScript and native typed arrays/Canvas/Worker APIs; no new runtime image-processing dependency.
- Retained local follower: `src/pages/studio/fence-engine.ts`, pure TypeScript, no UI/API dependencies. SDK packaging must include this module and resolve project aliases. Owner must confirm repository source/IP rights before commercial distribution.
- Existing UI libraries reused: React, React Hook Form, Zod, resolver, Sonner and Lucide; their existing MIT notices must be preserved if redistributed. No package manifest or lockfile was changed by this task.
- Existing native ZIP writer is reused for UI downloads only, not by the core engine.
- Optional test tooling: `@playwright/test` (Apache-2.0), installed without saving a dependency. Preserve applicable copyright/licence/NOTICE obligations if distributing it. Downloaded browser binaries have their own notices; they are testing tools, not part of the commercial SDK.
- No billing, licensing enforcement, paid API or patent/IP clearance is asserted. Commercial legal review remains an owner responsibility.
