# NumisPath local Photo Studio — phase 1

## Commercial requirement
The free collection identification path must not consume paid background-removal credits. Use the existing device CPU and browser canvas, not a new provider or Supabase Edge Function.

## Current implementation
- `src/lib/localCoinMask.mjs`: adaptive border sampling, bounded edge-connected flood-fill, threshold stability and single-object checks, transparent square crop with 8% nominal margins. No hard-coded coin-metal colour, circular mask, generative reconstruction, sharpening or relighting.
- `src/lib/localCoinWorker.ts` / `localCoinPhoto.ts`: browser worker, max 1200px working raster, PNG export, bounded worker runtime and original fallback. Original image file is never changed.
- `src/pages/Identify.tsx` and generated coin identification profile: process both original files locally; original identification payload and existing inventory save are retained. No automatic BackgroundErase call in these identification paths.
- `CoinResult`: Prepared/Originals toggle, individual PNG download, failure messaging. Prepared images are currently temporary browser previews/exports, not persistent canonical inventory or eBay evidence. Save continues to preserve original media.

## Limitations and boundaries
No claim of universal accuracy or fixed processing time. High texture, cast shadows, similar coin/background tones, clipped rims, holes and multiple objects can defeat border-based segmentation. Even an accepted cutout requires visual comparison. Use plain matte contrasting paper, even diffuse lighting and space around all edges. The mask is not an authenticity check. Resizing the working raster can change decoded pixel samples; the raster crop itself copies retained RGBA values without retouching. No circular reconstruction or white-pixel thresholding.

Existing shared SWISH BackgroundErase and seller-photo provenance rules are unchanged. Other photo-processing routes may still incur provider charges. Local outputs must not impersonate server-verified studio artefacts. Persistent local derivatives and free-tier enforcement across remaining entry points are a separate acceptance stage. Storage, identification and valuation may still incur costs.

## Verification
Synthetic fixtures cover silver/gold/bronze contrast, a seven-sided shape, interior patina, exact retained raster pixels, unchanged input, poor contrast, clipped coins and multiple objects. Actual real-photo quality and browser/device acceptance remain outstanding. CI must run the committed tests and both builds before publishing.

## V3 real-photo acceptance (15 Dec 2026)
Two product-owner JPEGs of a toned 1953 sixpence, each 1152 × 1536, exceeded the former 1.6 MP limit. V3 allows up to 2.1 MP native decoded pixels and learns normalized chromaticity for saturated paper to reduce brightness sensitivity. A local chromaticity gradient around the candidate rim supports gradual edges; existing stability, object and border checks remain. Both originals passed the revised JavaScript algorithm offline and produced 1124 × 1124 and 1114 × 1114 transparent PNGs. Retained RGBA pixels were verified identical to the source raster. No user photographs committed to GitHub. Actual iOS worker performance, larger photographs and additional real-world coin types remain unverified.
