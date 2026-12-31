# NumisPath direct saved-listing collection route — 31 December 2026

## Production observations (before this change)

Authenticated browser observations, in the existing SWISH Coins workspace:
- Swish Flip `/listings`: 521 saved listings; 382 shown live; first verified rows/counts observed approximately 3.6 s after navigation.
- NumisPath `/app/collection`: initial existing view showed 583 coins. A full reload was still loading after 22 s and then reported “Inventory records could not be reached in time”. Retry was still unsuccessful after 19 s.
- Swish Flip `/inventory`: “Canonical inventory could not be verified” / backend read timeout. This is not the fast Listings route.
- The counts are UI observations, not an external eBay reconciliation. The initial collection and listing sizes represent different entities, not 62 verified unlisted coins.

## Implementation

Replace the legacy seller cabinet call to `nativeSwishClient.loadInventoryView` with direct tenant- and coin-specialist-scoped SELECTs on the existing `items` and `listings` tables. The listing query follows Swish Flip’s Listings pattern (`listings` + `items!inner`, marketplace eBay, tenant on both tables, stable 500-row pages). The independent item read is necessary because a collection includes unlisted coins. Read the two streams in parallel, avoid loading a complete listing record or duplicating its joined item payload, retain item metadata and one permanent collection card per item identity. The existing account, module verification, recovery, RLS, per-user cache, detail/scan paths and free private collector flow remain intact.

The browse model describes **saved** item/listing observations. Sold/archived item status and confirmed external IDs matter; draft history cannot override a live observation. This is intentionally not the canonical financial/fulfilment reconciliation; sales/orders are not queried to infer a fresh official sale. Commerce gates remain unchanged. No edit, sync or marketplace submission occurs and no database or Edge Function is changed.

## Acceptance

- Unit regression: 583 item rows, 521 listing observations, 500-row pagination, unlisted coin retention, live vs superseded draft, sold state, invalid external ID, and cross-tenant rejection. Existing account recovery and React Query scope tests remain.
- CI: full existing web checks, type check, build and release verification.
- Production after OnSpace sync/publish: repeat timed cold and warm navigation with the same account, confirm all 583 records or current inventory count, compare first usable page with Swish Flip Listings, check cached return and collector onboarding. Record actual measured times; no timing acceptance is claimed from local tests.

## Local verification results

- Collection query regression: 4/4 passed.
- TypeScript type-check, production build and launch verification passed.
- Full suite: 366 passed, 17 failed (383 total); unchanged main baseline: 365 passed, 17 failed (382 total), with the same failing test names. Those existing failures are outside this change. No live latency improvement or deployment is claimed until the published site is retested.
