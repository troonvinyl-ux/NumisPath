# NumisEdge experiment 06 — Outline & Fill (0.2.0-experimental)

Nick's mould/fence proposal: locate a physical outline, close plausible small gaps,
fill the whole enclosed silhouette, and place white outside the filled region.
The interior is photographic evidence, not a segmentation problem. This experiment
is independent and uses the same input raster as methods 01–05. It is not a
production photo-engine change, paid API, edge function, AI image generator, or
guarantee that a visually plausible outline is the actual physical edge.

## Implementation

- Use CIELAB evidence from a robust vote for the dominant perimeter surface and
  an adjustable interior seed. Minor perimeter colours similar to the interior
  are excluded when possible, rather than treating all perimeter colours as background.
- Build a provisional connected region, bridge bounded gaps with adjustable
  morphological closing, preserve evidence at the image frame, choose the
  component intersecting the interior seed, and discard separate objects.
- Determine the exterior by flooding around the candidate from the image border;
  trace its outer pixel-grid contour. Rasterise the single valid exterior fence
  to fill its interior. Inscription colours, patina, shadows *inside* the
  silhouette and holes in the rough classifier are not alpha decisions.
- Reject empty, indeterminate, excessive, clipped or ambiguous hypotheses without
  hiding diagnostics. A valid contour is only a candidate, not measured accuracy.
- Inspect raw evidence, gap closing, candidate, outer fence, filled silhouette
  and white-layer composite. The white preview of the original-resolution
  transparent PNG is selectable; the downloadable actual cutout remains
  transparent, and the white processing-resolution diagnostic is separately downloadable.
- Original RGB is copied by the existing renderer. No synthetic coin pixels,
  hardcoded circle, geometry lookup, resampling of foreground RGB, or other
  NumisEdge algorithm is used. Projection of lower-resolution masks remains
  a limitation when the source is larger than the processing raster.
- Parameters are adjustable and exported with results. Version 0.1 saved
  configurations can restore with the new experiment's default parameters.
- An optional expanding visual reveal may be added later, but must always match a
  computed fence, not imply processing when no usable outline was found.

## Initial verification and limitations

Independent tests exercise exact circle, square, hexagon, octagon, irregular
hammered, multicolour, and off-centre controls; retention of interior pixels
identical to the background; original RGB/white composite; failure on uniform
and cropped images; and minor perimeter contamination. Benchmarks still show
errors on graduated backgrounds, bright rim highlights, contact/cast shadows
and engraving. Low resolution real photographs have no independent truth masks;
visual judgement is not a measured accuracy score. Further experiments can
compare local edge snapping, spatially varying background estimates, or a
flexible template only after preserving this baseline. Do not introduce silent
fallback or combine outputs without independent comparison.

Launch /studio, select **06 · Outline & Fill**, then **Run selected**. Compare
against any existing method or use **Run all six**. Start with the same 10-cent
and 1-cent photographs previously tested, then inspect the other real coins.
