# Pixel Hoover 1.8.1 — evidence-gated radial rim snap

The new final pass targets a scalloped tan/beige exterior halo on silver-coloured coins. It runs after shadow/attachment refiners only when protected rim cleanup is enabled. The previous attachment experiment remains opt-in. The fifth detector argument (`radialRimSnap=false`) provides a direct A/B comparison to the old outline without switching off the existing refinements.

- Insert perimeter samples at most 3.5 analysis pixels apart while retaining the original vertices and flan corners.
- Search from six analysis pixels outward through 28 inward; use original LAB samples, first material transition, a four-pixel LAB jump and persistence checks.
- Require a contiguous paper-like strip and neighbouring ray support. A flush boundary is not moved. Warm ambiguous metal, neutral/dark/vivid backgrounds and frame-touching outlines deliberately abstain.
- Smooth approved snapped radii only, clamping inward displacement to the evidence. Verify the new mask is a subset and every removed analysis/source pixel is paper-like. At high resolution, sparse scanline verification checks the original sensor raster as well.
- Keep the existing final polygon mask, crop, alpha application, original RGB and centring code unchanged. Record `rimSnappedPixels` (analysis-grid count) in detection.
- Version 1.8.1 distinguishes new persisted cutouts; old 1.8.0 references remain readable through the existing semantic-version contract.

Local synthetic validation: 45 focused tests passed (original robot, contour and scan-regression suites, and four new radial tests). The asymmetric synthetic fixture removed more than 80% of its deliberately added halo, with zero lost known metal pixels and no changes in the clean upper-left quadrant. The integrated detector test compares against its old default and checks no *additional* known metal pixels lost. These proofs apply to labelled synthetic fixtures, not all real coins.

Real-photo acceptance remains pending: the exact uncut hammered silver coin original has not been provided for this change. Do not claim the exact photographed halo has been resolved without a source-side A/B review.
