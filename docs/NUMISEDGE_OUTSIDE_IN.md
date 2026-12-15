# NumisEdge 0.4 — Outside-In Boundary

Experiment 08 is an independent implementation of the product owner's outside-in fence proposal. It is now the default selected method in the lab, with 06 Outline & Fill as the default comparison. Method 07 remains on the shortlist; all five earlier methods remain available in the archived selector. Production image processing is unchanged.

## Procedure

1. Create an 8-bit luminance working copy; keep the original RGBA raster immutable.
2. Scan each row inward from both edges and each column inward from both edges. A candidate stop is a locally strongest difference between the means of two adjacent pixel bands. Stop at the first candidate meeting the differential threshold. Compare only relative brightness, not a global brightness cutoff.
3. Use neighbouring scanlines to suppress isolated stops. Default automatic direction compares the centre and perimeter median luminance; either polarity or explicit brighter/darker selection is available.
4. Build paired horizontal and vertical spans. Use their overlap as the joint evidence; retain the largest connected component and fill enclosed interior holes. Recover only nearby single-axis evidence within a configurable bounded radius, then remove one-pixel spikes/gaps. No circle fit, convex hull, or invocation of another algorithm.
5. Display the raw four-colour stop map, horizontal and vertical spans, agreement, filled mask and fence overlay. Render with the existing original-RGB-preserving transparent output.
6. Reject empty, implausibly sized, invalid, frame-touching or strongly disagreeing results. All real-photo masks require visual inspection: structural validity is not measured accuracy.

Default threshold: 18/255; comparison band 5 pixels, support across 7 adjacent lines, 7-line median, repair at most 4 Manhattan pixels. In automatic noise mode, a raster containing no more than two distinct luminance values uses single pixel comparison, no smoothing and no repair, to preserve exact synthetic boundaries. Choose manual noise handling to override.

## Evidence

At 320×320, the five controlled shapes (circle, square, hexagon, octagon and irregular hammered), the contrasting two-colour fixture and off-centre fixture matched every ground-truth pixel. The textured fixture has approximately 0.980 IoU. The low-contrast similar fixture needs an explicitly lower threshold (8 versus 18); the graduated fixture fails by default. Multicolour disagreement is rejected. Shadow fixtures still retain extra pixels. The detector is not guaranteed to preserve deep concavities or holes and is not a replacement for a validated production engine.

Private local tests of two owner-provided photographs at a maximum processing side of 640 pixels: the high-contrast yellow-background coin produced a near-complete silhouette; the unevenly illuminated dark textured background token largely removed the previous large attached background patch and contact shadow, though inspection shows slight top-rim clipping and small retained exterior pixels at the right. No independent truth masks were supplied, so no real-photo pixel accuracy is claimed. Private photographs and their derived data are not committed.

No new dependencies, backend calls, AI, database or production-photo changes.
