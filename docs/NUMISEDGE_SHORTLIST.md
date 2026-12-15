# NumisEdge 0.3.0-experimental — focused comparisons

The real-photo test station now defaults to 10-cent sample 01, with rapid previous/next
coin navigation and two selected contenders: 06 Outline & Fill and 07 Adaptive
Threshold & Contour. Add 05 Radial optical boundary for an independent third opinion.
Earlier colour, region, gradient and texture methods are hidden from the main
dropdown unless **Show earlier experiments** is enabled; implementations, parameters,
and regression benchmarks remain intact. No production photography changes.

## Method 07

A local, dependency-free implementation of the proposed grayscale / Gaussian /
Otsu or fixed threshold / external contour process. It evaluates both polarities,
ranks large candidates intersecting the configurable central seed, rejects
frame-connected/oversized/ambiguous candidates, fills internal holes, traces the
outer contour, and rasterises the entire enclosed shape. Original RGB from the
source is copied by the existing renderer. No circle fit, AI redraw, backend,
or silent combination with other methods.

The Gaussian kernel is adjustable (1, 3, 5, 7, 11). Auto uses 1 on a raster with
only two grayscale levels and otherwise uses 5; the chosen kernel and actual
threshold are disclosed in the warnings/diagnostics. Both polarities are
available individually as well as auto. Contrast, seed, area bounds and gap
closing are adjustable. No claim that a threshold is the physical rim.

## Evidence

Offline isolated SDK test: all 54 focused automated tests passed, including exact
circle, square, hexagon, octagon, irregular hammered, similar-colour and off-centre
synthetic masks; both polarities; preservation of relief matching background;
and uniform/clipped rejection. All seven algorithms were run on all 14 synthetic
fixtures and all ten existing real euro photographs. Real photos are 150x150
and have **no verified truth**. The following is visual inspection plus structural
status, not measured real mask accuracy.

| Sample | 06 Outline & Fill | 07 Adaptive Threshold & Contour |
|---|---|---|
| 01 10 cent, bright wood | Near-complete, minor rim loss | Near-complete, minor rim loss |
| 02 1 cent, pale surface | Isolated, some shadow | Isolated, some shadow |
| 03 1 euro, low contrast | Whole-looking coin | Whole-looking coin |
| 04 20 cent, neighbours | Rim clipped in places | More complete rim, small retained background |
| 05 2 cent, speckled | Shadow/speckles | Shadow/speckles, much cleaner than methods 01–05 |
| 06 2 euro, tight framing | Frame contact flagged | Frame contact flagged |
| 07 50 cent, dark wood | More complete, rough edge | Frame contact flagged despite plausible cutout |
| 08 5 cent, adjacent coins | Attached neighbouring fragments, flagged | More complete, isolated-looking coin |
| 09 1 euro, adjacent coin | Whole-looking coin | Whole-looking coin |
| 10 2 euro, reflective | Frame contact flagged | Frame contact flagged |

Both methods returned structurally accepted contours for 7/10, not 7/10 verified
correct masks. Radial returned more structurally valid masks but visibly clipped
several coins; keep it optional for optical edge evidence, not as an automatic
winner. Graduated surfaces, multicolour regions, rim highlights and shadows
remain challenging for thresholding. Next: test higher-resolution private
photographs, then refine the fence using local boundary evidence.

## UI and build

The quick comparison uses actual PNG outputs on white and exposes the timing,
status and available independently scored IoU; detailed diagnostics remain
expandable. Unreliable outputs remain visible, not presented as passes.
Compare two or tick radial to compare three.

OnSpace re-expanded package.json without regenerating the existing lockfile.
Both prior full CI workflows failed during npm ci before tests. Restore the
previous builder-compatible npm install policy from ab08a28; do not change
dependencies or production build behavior. A regenerated consistent lockfile is
still recommended once OnSpace stops overwriting the manifest.
