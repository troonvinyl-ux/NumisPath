# NumisPath mobile web camera

## Source changes

- Identify opens NumisStudio immediately after existing SWISH authentication and membership checks. Successful login returns directly to the requested route.
- The camera is a body portal with a fixed, dynamic-height viewport overlay; normal collection navigation cannot constrain it.
- Safe-area padding, scroll locking, focus containment and portrait/landscape controls support phone browsers.
- The rear camera, continuous autofocus where supported, obverse/reverse capture, retake-front thumbnail, library and device-camera alternatives are retained.
- Torch is enabled only when the selected browser camera track advertises torch support. Unsupported devices show a disabled button and an explanation; no simulated torch or white-screen flash is used.
- Hardware zoom is preferred. Otherwise, digital preview zoom and capture use the same centre crop. Optional sensor still capture falls back to a live-video frame; neither path invents coin details or upscales cropped frames.
- A hidden page or closed camera stops tracks and aborts pending capture. Originals continue into the existing identification, local photographic processing and shared-inventory flow.
- Automatic identification waits until the camera closes, preventing a newly captured front from being identified alongside a previous reverse during a retake.
- Homepage reference captions sit below the coin artwork rather than overlapping it. Identify is a clearly labelled phone-sized control.

## Reuse and boundaries

The existing SwishWeb-v2 camera constraints and permission-error handling in `src/lib/cameraStream.ts` are reused. No database, entitlement, identification engine or paid service is added or replaced. Existing photo preparation is unchanged by this camera repair; this change does not certify a different background-removal engine.

Full-screen means the available web viewport. Safari's address and browser toolbars are browser-owned; the app cannot promise to hide them. Torch support varies by device, browser and lens, including Safari versions. Device camera exposes the operating system's own flash controls when available.

## Verification added, not executed in this editor

- `node --test scripts/test/styles.test.mjs scripts/test/studio-camera.test.mjs`: CSS parsing, overlay properties, TypeScript syntax, zoom validation, crop geometry, native-resolution limits and camera source contracts.
- `npx playwright test -c scripts/studio-camera-playwright.config.mjs`: phone-sized Chromium/WebKit fixture tests for viewport coverage, both-face capture, supported/unsupported torch, permission denial, stream cleanup and landscape controls.
- The fixture under `scripts/browser/fixtures` is development-test-only; it is not an application route or a production camera prototype. Its fake media tracks test UI behavior, not physical autofocus or torch hardware.

No build, test suite or real handset test was run in this editor. Verify live Safari and Android Chrome over HTTPS with a real existing SWISH coin-entitled account: allow camera access, autofocus, torch capability, zoom, both-face capture, processing, identification and inventory saving. Verify denial, returning from Device camera and background/resume behavior. Existing free-registration, membership, storage and launch blockers are not resolved here. No custom-domain publish or deployment verification was performed.

## Original-resolution coin capture

The live camera requests up to a 4096 × 3072 stream, independent of the rendered viewport. Coin mode keeps the original sensor still without cropping or recompression where ImageCapture is available and produces a decodable image within the current 13 MP limit. Otherwise, the shutter-time stream frame uses intrinsic dimensions rather than CSS/layout dimensions. Digital zoom is viewfinder-only for coins; hardware zoom remains preferred. Device camera is available directly on the capture screen. Non-coin captures retain their existing crop behavior. Collector scanning automatically advances and identifies after the reverse; the seller profile retains explicit confirmation. The existing 5 MB per-face collector storage contract remains; reject oversized originals before identification instead of silently compressing them. Pixel Hoover and all backend functions are unchanged. Real iOS Safari and Android capture/save tests remain necessary.
