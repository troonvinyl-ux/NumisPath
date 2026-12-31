# NumisPrecision compatibility: earlier thermal label (31 December 2026)

## Verified failure
The supplied original 1536 × 1452 photo shows an earlier 45 × 45 mm dark measurement square, two 0–45 mm rulers and four simple corner motifs. The existing exact dictionary fails to decode the old markers at 640, 960 and 1280 px. It therefore rejects the image before coin measurement. The currently printed design and live scanner retain their existing strict calibration.

## Change
The optional third still first attempts the existing dictionary-based calibration. If it fails, the local compatibility path fits the four printed square edges, calculates a perspective homography, independently checks the millimetre tick spacing on both rulers (at least 35 of 44 ticks on each), and requires four distinct bordered marker motifs around the square. It uses the square, not the earlier marker dimensions, as the scale. The rectified coin silhouette is measured by maximum span. The print must still be physically verified using both 0–40 mm rulers. Unsupported or ambiguous geometry or an unreliable rim is rejected with an actionable message; manual entry remains available.

## Exact owner photo benchmark
| Longest edge (px) | Corner boxes | Horizontal / vertical ruler ticks | Diameter (mm) |
| --- | ---: | ---: | ---: |
| 640 | 4 | 44 / 44 | 8.66 |
| 960 | 4 | 44 / 43 | 8.65 |
| 1280 | 4 | 44 / 44 | 8.66 |

These results are repeatable optical estimates, not a physical accuracy specification or a caliper-verified result. They assume the print is truly to scale. Photograph flat, keep all four boxes and both rulers visible, avoid extreme roll/perspective and glare. The original and decoded benchmark copies are private and are not in the repository. Synthetic regression fixtures exercise the earlier marker design, a small and larger coin, orthogonal rotations, missing marker/ruler, wrong tick spacing, empty square and unverified print. Arbitrary angle, all label variants, all coin surfaces, real mobile camera and real physical diameter have not been validated.

To reproduce with an authorized local P6 RGB photo copy use `node scripts/benchmark-precision-photo.mjs /path/to/photo.ppm` (640, 960 or 1280 longest edge). The optional third photo remains temporary; only the numeric optical diameter joins the identification measurements. No OnSpace backend, migration, paid service, live scanner or NumisEdge production algorithm change. Deployment and on-device photo capture still require verification.
