# Frozen automatic coin scanner — 1.9.0

The owner approved the evidence-gated polar closing benchmark for automatic scanner use on 18 December 2026. The exact tested TypeScript is preserved in `src/lib/pixelhoover/removeCoinBackground.ts` (SHA-256 `8f53c393291802738218d2fe95d561a770eea6949f19ea4bb0d5833a95d7daea`). Do not tune this file in unrelated changes.

The existing worker and direct-canvas fallback both call `prepareHooverRaster`, which now uses the frozen engine for normal opaque camera/gallery photos. The existing protected contour adapter remains available for exceptional frame-contact or pre-existing transparency inputs. The interactive Pixel Hoover lab remains unchanged. Original photographs, existing PNG persistence/export contracts, authentication, shared identification transport and storage permissions are unchanged. Standard outputs are capped at 512px; legacy frame fallback retains its original version and sizing.

Benchmark: eight owner-provided real photographs with no major clipping by visual inspection; synthetic shape overlap round 98.98%, square 98.83%, seven-sided 99.05%, irregular 97.31%. The local integration adapter reproduced all twelve benchmark outputs byte-for-byte. Blank input rejected; legacy clipped and complete-shadow frame fixtures tested. Real photographs are not committed. No claim of 100% pixel-accurate segmentation. Residual lower-rim shadow remains.

Production verification: publish the GitHub revision through the existing OnSpace workflow, verify `/photo-engine.json` generated marker, scan both sides on physical iOS/Android devices, inspect the results on white and black, save/reopen the collection and test wider backgrounds. Keep existing PNG contracts until a separately tested WebP storage migration is approved. 
