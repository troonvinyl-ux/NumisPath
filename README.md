# NumisPath

NumisPath is a React, TypeScript and Vite application for coin identification, collection management and seller workflows. It shares SWISH authentication, tenant scope, inventory, storage and Edge Function integrations; it does not provision a replacement backend.

## Current implementation

- Home, Identify, Collection, Listings, account settings, a public coin catalogue and auction-opportunity source are present in the application.
- Identification uses the shared two-face capture flow, optional calibrated NumisPrecision measurement, SWISH identification/valuation services and the existing NumisEdge/photo-processing paths.
- Collection reads the user's coin records in bounded pages and keeps saved listing records separate from inventory items. Initial reads use direct, tenant-scoped item/listing queries rather than the older canonical inventory view.
- The NumisPath seller entry builds on the Swish Flip listing workflow from `troonvinyl-ux/SwishWeb-v2` main (`402f86bd3f256ed3fcc22838c7edfb20814eefff`) and preserves SWISH selling entitlements.
- The public coin showcase and a browse-only NumisPath Shop view use the existing SWISH commerce catalogue; first-party checkout, orders, acquisition enquiries and shop management remain disabled pending backend and payment acceptance.
- Cached shared auction opportunities are visible to authenticated collectors; new research, valuation changes, private administration and all financial actions remain disabled. Server-side tenant and route authorization remains authoritative.
- Import saving, free-account registration, premium payments and private-storage acceptance are not asserted as production-ready.

These are source-code findings, not proof that the shared services or production deployment are currently reachable. The public production domains, OnSpace project linkage, authentication callbacks, storage RLS, eBay OAuth, payments and end-to-end account permissions still require live verification. Never publish a live listing or alter an existing listing as a test.

## Build and checks

```sh
npm install --no-audit --no-fund
node --test scripts/test/*.test.mjs
npx tsc --noEmit -p tsconfig.app.json
npm run build
node scripts/verify-launch.mjs
npm install --no-save --package-lock=false --no-audit --no-fund @playwright/test@1.66.1
npx playwright install --with-deps chromium webkit
npx playwright test -c scripts/launch-playwright.config.mjs
```

GitHub Actions runs build and test workflows and retains build artifacts; the checked-in workflows do not deploy to OnSpace. Confirm that OnSpace is connected to this repository's `main` branch and verify the deployed commit before calling a release production-ready.

## Product assets

The homepage currently references external coin photography. Confirm commercial reuse permission or replace it with owner-supplied or properly licensed imagery before commercial release. Fonts are loaded from Google Fonts.
