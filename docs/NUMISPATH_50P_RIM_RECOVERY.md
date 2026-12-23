# 50p rim recovery and both-side photo saving

## Scope
The collection photo adapter now attempts seven-fold rim recovery around the existing detector. The frozen detector, interactive Hoover, source photograph, account system and shared SWISH backend are unchanged. The automatic derivative version is `pixel-hoover-quad-2.1.0`; previous saved photographs stay available until the collector chooses **Improve photo** again.

## Geometry and evidence
A 50p has seven rotational sectors, not opposite-ray (180-degree) radial symmetry. The optional adapter learns repeating curved sides from independent LAB metal/background transitions. It requires evidence in at least four corresponding sectors, strong overall agreement, and a non-circular repeating radial variation. It corrects a modest provisional centre bias, then follows the observed rim in each sector. Only short gaps between observed pixels are interpolated. Unsupported models fall back to the existing detector; irregular coins are not regularized.

This is not a denomination lookup, generated image, circular replacement or reconstruction of missing coin material. Genuine clipped rims still request an original with margin. Original decoded RGB is copied into the cutout; only background alpha is removed. The existing square output limit and original-media provenance checks are retained.

## Reverse-side reliability
Both sides use the same detector and PNG encoder. Same-coin writes are serialized within this tab so parallel obverse/reverse preparation cannot lose a metadata link. After uploads, fresh attributes are merged under the existing optimistic `updated_at` guard. A competing tab or profile update may still require retrying a save; no second backend or silent processing retry is introduced.

White and thumbnail exports decode the prepared PNG through the DOM rather than requiring `createImageBitmap`. Decode URLs and export canvases are released. Failure feedback identifies original verification, loading, preparation, saving or refresh, and says whether the displayed preview remains unsaved. Originals are never replaced.

## Verification and limits
Added runnable synthetic sector/relief tests, queue and PNG decoder tests, plus a Chromium/WebKit browser regression using only the reverse photo region of the supplied collection screenshot. The already-damaged obverse screenshot is not original coin evidence and must not be used to validate reconstruction.

Run:

```sh
node --test scripts/test/seven-fold-rim.test.mjs scripts/test/photo-save-queue.test.mjs scripts/test/prepared-png-decode.test.mjs scripts/test/black-canvas.test.mjs scripts/test/local-hoover-save.test.mjs
npx playwright test --config scripts/coin-photo-playwright.config.mjs
```

These commands have not been executed in this editing session (no runner is available). Real original obverse/reverse files, physical iPhone acceptance, live storage writes and deployed-version acceptance remain unverified. The screenshot records symptoms; it does not establish the exact reverse failure cause. Highly tilted, low-contrast or poorly lit photographs may still need a retake. Compare every derivative with the original before cataloguing it.
