# NumisPath

Discover. Collect. Understand. Sell. Powered by SWISH Intelligence.

Independent React/TypeScript/Vite frontend. One backend. One account. One collection. One permanent coin record.

## Delivery status

- Project name: NumisPath.
- Preview: current OnSpace preview iframe; actual URL is not exposed to this editor.
- Intended repository: https://github.com/troonvinyl-ux/NumisPath (private, main). Not created, connected or pushed by this editor.
- Commit hash: unavailable; no GitHub write/authorisation tools exist in the current session.
- Existing backend identity: https://iwgaqieyoahmcjfziwga.backend.onspace.ai — verified from authoritative source, NOT attached or tested.
- No new backend, database, Stripe account, Edge Functions, credentials or inventory identities created.
- Build, TypeScript, source tests and live browser tests: supplied but NOT executed; this toolset has no shell/browser runner.

## Implemented

Responsive public homepage; specialist sidebar/mobile navigation; private-route noindex metadata; lazy route loading; error boundary; explicit blocked-service states; local two-face JPEG/PNG/WebP uploads and mobile file-camera capture; unchanged original file previews; 1200x1200 white canvas containing the full original photograph; 2400x1200 paired PNG download; manually entered-price bullion calculator; gold purity calculator; Roman numeral converter; terminology guide.

Photo backgrounds are NOT removed. White canvas preparation does not establish coin occupation, segmentation quality or catalogue identity. No transparent cutouts, AI attribution, financial data, market quotes or rare-coin data are simulated. Uploaded images stay in memory only, and disappear on navigation/refresh. Prepared canvas images are re-encoded and may be scaled; originals are unchanged. HEIC is not supported. Desktop webcam capture is not implemented; mobile camera uses browser file capture where supported.

## Existing source inspection

Read without modifying:
- https://github.com/troonvinyl-ux/SwishWeb-v2/tree/main
- https://github.com/troonvinyl-ux/SWISH/tree/main (root inspected; full mobile engine audit remains outstanding).
- SwishWeb-v2 src/lib/supabase.ts confirms the backend identity and public-key rules.
- src/hooks/useCurrentTenantId.ts selects the oldest RLS-visible primary tenant.
- src/lib/inventoryNativeRead.ts uses swish_inventory_canonical_rows, swish_inventory_tab_counts, explicit tenant and specialist scoping, activateModuleScope/verifyModuleScope, bounded pagination and count/revision reconciliation.
- src/lib/coinIdentificationRequest.ts confirms authenticated swish-identify transport, short acquisition context and retained capture evidence. Full call payload/response and persistence contracts have not been verified.

Do not substitute a simple unscoped inventory query for these contracts. Other function names listed in the owner specification remain unverified and are not invoked.

## Required connection procedure

This editor only exposes a tool for provisioning a NEW OnSpace Cloud project; it cannot attach an existing project. Provisioning was stopped as instructed. Ask contact@onspace.ai to link this independent frontend to the exact existing SWISH Cloud project without creating another backend, or obtain the platform-supported existing-project connection flow. Once attached, integrate the proven shared SDK adapters after verifying full scope, RLS, coin-only entitlements, storage and function contracts. Never use service-role credentials in the browser. Source availability or a public anonymous key is not proof of authorised runtime integration.

Use OnSpace’s top-right GitHub button to authorise the owner account and create/connect troonvinyl-ux/NumisPath as a PRIVATE repository with main as the primary branch. Export all source and template-managed package.json, lockfile, TypeScript config and existing read-only dependencies through that flow. This editor cannot create repositories, initiate an unavailable OAuth tool, push commits or modify template package/lock files. Do not commit secrets or the original repository’s .env.

## Development and checks

Use the existing template dependencies and lockfile:

```sh
npm ci
npm run dev
node --test scripts/test/*.test.mjs
npx tsc --noEmit -p tsconfig.app.json
npm run build
```

The included GitHub Actions workflow performs source invariants, TypeScript and build checks and retains dist. It only runs after repository connection/push. Source invariant tests are NOT unit, browser or live-service acceptance tests. Add calculator unit tests, upload failure coverage, accessibility checks and authenticated integration tests before release. The package manifest and lockfile are platform-managed and have not been modified.

## PWA and deployment preparation

Vite emits manifest.webmanifest, an SVG brand icon, robots.txt and SPA redirects without editing read-only public files. No service worker or offline cache is installed. No private data is cached. Manifest-only PWA preparation is not a verified installable PWA; assess browser installability and supply verified raster icons and a public-only service worker in the next iteration.

Use Publish > Add Existing Domain for numispath.com and www.numispath.com. Use only the A/CNAME/TXT records returned by that flow; DNS values and a production preview URL are currently unknown. Choose the canonical apex domain, redirect www, verify TLS, SPA deep links and public SEO. Add approved preview and production URLs to the EXISTING authentication allow-list and necessary CORS policies after approval. Do not replace any SWISH auth, eBay OAuth, billing or production domain settings. Function callback paths require actual contract verification.

## Acceptance still required

Existing SWISH login; entitled tenant resolution; coin-only canonical inventory; existing record open/edit; shared identification; one saved permanent record; visibility on SWISHFlip/mobile; duplicate-safe selling preparation; safe storage permissions; existing entitlements/billing; repository population and commit; successful reproducible build; desktop/mobile browser regression and security tests. Do not publish live listings without explicit approval. No 20-second workflow benchmark or processing success percentage is claimed.

## Image credits

Homepage reference coin photography: Museo Nazionale Romano, Francesco Gnecchi collection, https://museonazionaleromano.it/en/palazzo-massimo/the-coin-and-medal-collection-of-the-national-museum-of-rome/the-numismatic-collection-of-francesco-gnecchi/ . Photographs are remote references, not user inventory, identification evidence or an asserted licence grant. Verify reuse permission/licensing or replace with owner-supplied/licensed photographs before commercial deployment. AI hero generation was attempted but failed; no generated asset is imported. Fonts loaded from Google Fonts: Inter and Cormorant Garamond.
