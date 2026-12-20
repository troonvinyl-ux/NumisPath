# Frozen Pixel Hoover worker integration — test candidate
Base: a20f90706c8ce4bc3ca30455c7bcd033ee2eeb9a (published scanner 2.0.0).

## Contracts
- `removeCoinBackground.ts` is byte-for-byte unchanged (SHA-256 5f4e6b5bb9e88f927ecfb67d6428350a678c74375dc4495e207fc9a868259d7f). Recorded V3 uses a 10-degree taper, not the unverified 18-degree proposal. No segmentation thresholds modified.
- `frozenCoinEngine.ts` re-exports the existing engine. `prepareHooverRaster` returns cropped polygon and centroid only on the frozen path. Legacy frame/transparent fallback and quality checks remain.
- The existing scanner worker entrypoint imports the new sole worker implementation. One worker per job. Request IDs, cancellation, timeout, errors, termination, input and output transfer lists. Automatic fallback re-decodes the original Blob if the input was transferred; no duplicate RGBA allocation in the normal worker path. Existing preparation/persistence APIs unchanged.
- `/studio/frozen-hoover` is a separate local-only experiment, linked from the studio and legacy Hoover. It uses the same scanner worker, with pause, resume, speed, black/white comparison, diagnostic fence and lossless PNG. It does not introduce an identification delay or replace the existing scanner/camera.
- Collision uses the conservative union of the binary alpha mask and the polygon, a summed-area table, and swept rectangle checks for the entire robot chassis. The coin layer cannot be edited by the robot loop; dust, dividers and sprites occupy separate layers. The explicit green diagnostic line is an overlay, not part of export. Where no safe spawn exists, a robot is omitted rather than crossing a perimeter.
- Browser canvas PNG is lossless; quality=1 WebP is not a lossless guarantee. No Edge Function or paid provider added.

## Verification (local test candidate)
- Scoped TS check and Vite fixture production build passed. 16 relevant repository tests passed.
- The actual compiled Vite worker ran through Node worker_threads with a browser-message/transfer bridge. All 8 archived full-resolution RGBA input buffers returned the exact archived cropped polygon, centroid and RGBA. Input ownership detached, PNG decoded losslessly; concurrent jobs, cancellation and blank rejection tested.
- 30 seconds of motion simulated across 8 coins, 32 bots, 174,080 valid swept moves. Independent alpha checks on the square chassis and rendered dust/sprite frames confirmed zero overlaps, with the debug fence intentionally excluded. The protected RGBA remained byte-identical.
- Measured worker execution was 181–265 ms in the final run (excluding browser decode and encode). No physical-device or real-browser frame rate claim. Local browser executable unavailable; a full latest-repository Vite build was not performed. Scope is the real scanner worker, preview component and their direct dependencies.
- **This is an integration pass, not a clean-rim segmentation pass.** The recovered masks retain significant shadow/paper on IMG_0623, 0625, 0626 and 0627 and some lesser halo on other images. The experiment deliberately does not retune or erode them.
- Keep private benchmark photos out of Git. Re-run archived fixture tests using the private recovery archive before deployment; test actual browser/gallery and mobile camera before wider rollout.
