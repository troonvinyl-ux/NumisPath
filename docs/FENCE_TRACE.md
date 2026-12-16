# Fence Trace 0.1 — retained initial-tracing foundation

TracePath 0.2 now extends this station with local tightening, perimeter validation and gated original-resolution photographic outputs. See `TRACEPATH_ENGINE.md`, `TRACEPATH_TESTING.md` and `TRACEPATH_DELIVERY.md`. The original follower described below is retained unchanged; its boundary-only restrictions apply to the initial manual stage, not the separate TracePath extension. Published/real-photo acceptance remains unverified.

Open `/studio/fence` (also linked from `/studio`). This is not a ninth mask algorithm. It shares only the browser image decoder and test photograph fixtures with NumisEdge. No existing segmentation worker, mask, crop, renderer, shape fit, or backend is called.

## How to test the mechanism
1. Choose a known geometric control or upload the untouched original photograph. The source is displayed unchanged; analysis is a maximum-side 640-pixel luminance raster mapped over it.
2. Tap the physical outer rim, then a second point a short distance along that rim. The first tap is snapped across at most six pixels in the transverse direction, using local edge contrast. The second tap establishes the initial direction, not a centre or template.
3. Start, pause, or single-step. Each actual state advance considers a short forward fan of candidate points in the previous tangent direction. It evaluates near and far contrasts across the candidate tangent, preserves the measured side order, and prefers coherent forward movement. The path is recorded live; it is not an animation of a precomputed mask.
4. Green is locally supported movement. Amber is a bounded jump to detected evidence. Without enough evidence, the trace stops instead of drawing a guessed boundary. A return near the starting point is explicitly not an accuracy pass. No artificial closure line is drawn.
5. Pause or finish to score synthetic controls against their independent known perimeter (distance and coverage within 2 processing pixels). Real photographs have no verified truth; visually inspect raw trace on the original. Download JSON to retain the exact guide coordinates, settings and path for reproducibility.
6. Repeat from different start points and both directions on circle, square, hexagon, irregular hammered, coloured and textured cases. On real coins inspect the entire rim at the original view, especially highlights, weak edge regions, contact shadows and any accidental jump.

## Important limitations
A manually selected edge and tangent intentionally isolate the tracing experiment. Automatic seed location is not implemented yet. A greedy local follower may follow a shadow or interior engraving, or encounter a weak rim and stop; this is precisely what the station must reveal. It does not assume circular geometry. Return to start is only a structural event. Code-level tests are not published website acceptance.

## Deployment acceptance
The full route, controls, step-by-step trace and real-photograph behaviour must be checked through the actual deployed website after OnSpace publishes. No user-provided photos are committed and no AI credits are used.
