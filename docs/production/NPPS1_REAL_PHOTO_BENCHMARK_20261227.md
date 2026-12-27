# NPPS-1 photographed-label benchmark — 27 December 2026

Owner-provided benchmark IMG_0732.jpeg; original 1152 × 1536 pixels, SHA-256 ed77b45dd025261961a1e97f19c6b34bd9453fbcc8b6f7179e24519392035b9d. The photograph remains private in the owner's Library; it is not included in this public source repository.

## Failure and corrected result
At the 640-pixel longest-edge analysis size, the former fixed luma threshold 65 decoded only marker BL (1 of 4); calibration returned null, so no diameter entered the pipeline. The actual dark printed ink under warm lighting is brighter than that threshold. The revised shared module keeps the original strict pass. Only if it fails on a captured still, bounded thresholds 85, 105, 125 and 145 are attempted. Each candidate must independently decode all four unique NPPS-1 payloads with the original border, corner reprojection and calibration checks; disagreeing marker locations are rejected. Live scanner performance, coin foreground detector, physical geometry, and print-verification gate are unchanged.

Exact original photographed label (decoded locally; no network):
- Original strict algorithm: 1/4 markers; no diameter.
- Corrected production pure measurement function: 4/4 markers; maximum reprojection residual 1.536 px on 480 × 640 analysis copy; diameter 16.53 mm.
- Separate bilinear, bicubic, Lanczos and nearest resize and JPEG re-encoding variants: 16.42–16.69 mm.
- This is a maximum optical diameter across the irregular outline, not a certified caliper reading. Physical print scaling and actual diameter require ruler/caliper verification; do not claim hundredth-mm accuracy.

## Integration
- Existing web adapter invokes the corrected shared still function, shows measured diameter, and retains no measurement image. The gallery supports front/back/optional label selected in that order; only the first two become PhotoEvidence. With a three-file selection, the third remains temporary until printed ruler confirmation and explicit Measure.
- The measured diameter enters both the top-level identification measurements and knownAttributes, with NPPS-1 source metadata; canonical save receives the same numeric value. The existing pair-only API remains unchanged. After an initial identification, Add precision diameter opens the optional measurement without retaking the faces; a successful measurement invalidates the old identification and permits a new two-face request even when the photo pair is unchanged.
- Independent synthetic warm-ink fixture tests acceptance, missing-marker rejection, print verification and data routing. The provided physical image was benchmarked locally via the same production pure function with a 640-pixel RGB decode; headless browser binary was unavailable, so actual browser/camera/device verification remains outstanding.
- Re-run the private benchmark locally: decode the original (respect EXIF orientation) to P6 RGB PPM with longest edge 640, then run `node scripts/benchmark-precision-photo.mjs /path/to/decoded-640.ppm`. Do not publish the user's image or its derivatives.
- The corrected calibration file is also mirrored byte-for-byte in the owner's inspected SWISH export. SWISH GitHub main lacks the native scanner modules in that newer export; do not overwrite the live project or claim native APK rollout. Once the actual native source is synced, apply this same shared file (not a second independent algorithm).
- No backend deployment, live identification request, inventory mutation or NumisEdge change was performed. Deployment and device acceptance remain outstanding.
