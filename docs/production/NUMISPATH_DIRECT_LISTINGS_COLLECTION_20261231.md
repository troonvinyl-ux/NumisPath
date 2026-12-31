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

## Follow-up: workspace authorization rather than collection data failure

After the direct-read commit, a signed-in browser and mobile screenshot both showed “Collection unavailable / Check your email verification or retry.” The browser Account page explicitly showed **Email verified**, **Membership not verified**. This is the outer workspace gate before either direct table query, not evidence of a slow or faulty listings read. The generic interface did not disclose the exact failing backend operation.

SWISHFlip's `AuthorizedModule` uses server module activation/readback; it does not require an additional Stripe/subscription Edge Function check each time an existing account opens Listings. The NumisPath established-account path now uses the same authoritative `swish_open_module` and matching `swish_current_module` readback, with a bounded independent trusted owner-role check (unavailable role means no owner UI). The original billing-verification method remains present for legacy privileged flows. Collector registration and collector response verification remain independent. Only on a transient collector-account service error may a non-collector-registration account with a positive server platform-owner RPC proceed to its existing RLS tenant and freshly authorized Coins module. Explicit denials, invalid/disabled collector responses, changed sessions and collector registrations cannot use that recovery.

Account and collection errors now identify the safe failed stage (identity, collector membership, tenant, module activation or confirmation) rather than instructing an already verified user to check their email. A retry displays a pending state until it completes. No backend changes, new entitlement, security-policy bypass, or deployment were performed.

Follow-up local validation: 17/17 targeted tests passed (direct read, account/module authorization, collector registration, role recovery and safe diagnostics). TypeScript, Vite build and release integrity checks passed. Full suite: 369/386 passed, with the same 17 failing test names as the previous unchanged baseline. Live production membership and timing must be confirmed after sync/publish.
