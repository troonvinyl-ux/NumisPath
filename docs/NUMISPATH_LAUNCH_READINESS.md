# NumisPath — consolidation and launch-readiness report

Date: 16 December 2026. Release decision: **P0 NOT ACCEPTED — do not distribute QR codes as a fully operational free service yet.**

This report describes source changes, not verified production deployment. No replacement backend, authentication service, identification engine, Stripe account or inventory database has been created. Neither SWISH repository was modified.

## Evidence collected

- Read the current NumisPath auth, tenant, inventory, photographic and navigation adapters.
- Retrieved SwishWeb-v2 main repository metadata at `f1185ef585cd4de4a8e107088f17b16fd45b4a07` and its `src/lib/supabase.ts`, `cameraStream.ts`, `cameraStill.ts`, and `cameraZoom.ts`.
- Retrieved SWISH `supabase/functions/swish-check-subscription/index.ts`. Its trusted owner / legacy-tier path grants all product niches; its other path uses verified paid Stripe niche entitlements. **It does not establish a free NumisPath-only product membership or a 250-coin capacity.** A user-editable signup_source/preferred_niche is not an authorization grant.
- Reviewed Numista documentation entry and API Terms of Use page. Documentation content was not fully exposed by the fetch. Do not claim OAuth permissions/endpoints have been audited or implemented. API credentials remain server-side, visible N# and source attribution are required, and collection/image storage permissions need specific licensing review.
- A text fetch of `https://numispath.com` returned the previous “Every coin has a story” homepage. This is evidence the URL responded through the fetch service, not independent TLS/DNS, browser-flow or new-release verification.
- NumisPath repository contents were reachable. This session has no Git push, commit, deployment, DNS, browser automation execution or existing-backend administration tools. Commit hash for this change and deployment revision are unavailable.

## Implemented in source

### Public journey and consistency

- Retained premium navy/gold identity and historical reference photographs; no redesign or new fabricated collection visuals.
- Updated brand tagline to Identify. Record. Sell. and homepage to “Your collection. Beautifully organised.” with requested supporting copy and direct registration, transfer and identification routes.
- Benefits distinguish real current capabilities from pending transfer commits, eBay selling and new free membership.
- Consolidated public/mobile navigation, removed unfinished workspaces from primary navigation and added explicit coming-soon legacy routes.
- Added privacy, terms and support pages. **These are clearly labelled pre-launch drafts; operator identity, actual support contact, retention schedule, processors and legal review remain outstanding.** No invented support inbox is displayed.
- Added per-route metadata and noindex for private/auth/studio/transfer pages. No new private offline cache or advertising tracker.

### Shared authentication interface

- Uses the existing SWISH Supabase-compatible singleton and `swish_auth` storage key; no duplicate login system.
- React Hook Form / zod registration and login fields, verification resend, forgotten-password and dedicated reset route.
- Recovery uses the centralized auth state. Existing SWISH credentials are accepted by the same sign-in service; live non-admin verification is still required.
- Registration metadata is NumisPath-specific, **never a membership grant**. Free registration remains explicitly disabled until the existing shared backend enforces NumisPath-only access, tenant creation and capacity without granting other niches.
- Welcome page offers identify first coin, import collection and explore; no compulsory tutorial, eBay connection or payment.
- Account UI reports genuine current membership state and retains existing subscriptions. Payment and destructive account-deletion controls remain disabled; no unverified endpoint is called.

### Collection cabinet

- Grid and compact list, readable specimen detail route, query search and country/period/metal/reference/grade/value/photo/status filters.
- Physical quantity, distinct referenced types, recorded purchase cost, stored value and photographic coverage. Currency groups are not converted or silently combined; unspecified quantities and per-unit assumptions are disclosed.
- No-photo records are valid and labelled Awaiting photographs. Catalogue references are not used as specimen photographs or selling images.
- Strict NumisPath coin specialist projection excludes native adjacent banknote/jewellery/artefact records. Native broader count/RLS verification remains intact.
- Existing shared read and identification/save adapters retained. General inventory editing, PhotoQueue and bulk photo upgrades are not implemented; no false edit action is presented.

### Collection Transfer — local preview, NOT committed import

- Excel `.xlsx` via lazy-loaded ExcelJS and CSV parsing, native-style header recognition and explicit mapping.
- Duplicate header positions retained (catalogue weight versus personal weight), all source cells retained, separate N# specimens, quantities, grades, years, variation fields and notes preserved in preview.
- N# is authoritative where supplied; invalid identifiers/quantities/conflicts are reported without dropping rows.
- Stable SHA-256 preview specimen keys include content and identical-row occurrence. Same N# alone never deduplicates specimens. Repeat-file fingerprint and identical-row warnings are provided.
- Preview summary, indeterminate local reading/validation progress, pagination, private JSON download and over-capacity warning. No truncation, eBay submission, valuation invocation or API enrichment.
- **Server duplicate detection, transactional commit, import history and safe rollback are not implemented.** Stable local keys do not by themselves enforce backend idempotency. Save button is disabled. Numista OAuth button is not exposed.
- ExcelJS dependency must be resolved by the OnSpace package synchronizer and lockfile verified in the exported build; package files were not manually modified.

### NumisStudio capture

- Identify opens a full-screen two-face camera without an intermediate camera page; browser camera stream/error lifecycle reused from SwishWeb-v2.
- Positioning guide, manual capture, capability-based continuous focus / torch / hardware zoom, device-camera and library fallbacks, obverse/reverse sequence, stream cleanup and route/modal focus handling.
- Identification begins after both originals arrive. Existing local preparation starts independently for each face; the original is used for the shared identification request.
- DOM image decoding fallback avoids requiring createImageBitmap on Safari. Parent retains original object URLs across results and manages cleanup.
- **No claim that a verified production NumisEdge replacement is available:** current source labels NumisEdge 0.5.0 experimental. The existing protected Pixel Hoover 1.8.0 production adapter remains unchanged rather than silently reverting or substituting an unverified experiment. Its result is composited on white for display / combined export; originals and transparent prepared assets remain separate.
- Rim accuracy, shadows, ancient-coin retention and real mobile camera operation require real-photo inspection. No accuracy or timing benchmark is claimed.

## Existing backend functions and contracts reused

Unchanged existing adapters use:

- Authentication: signInWithPassword, signUp (gated), resend signup verification, resetPasswordForEmail, updateUser for recovery, local signOut.
- Tenant / membership: `tenants`, `swish-check-subscription`, `swish_is_platform_owner` fallback, `swish_open_module`, `swish_current_module`.
- Inventory: `swish_inventory_tab_counts`, `swish_inventory_canonical_rows`, existing `items` original save path and CAS metadata association.
- Identification: `swish-identify` / `swish-islamic-identify`; market evidence: `swish-market-value`.
- Existing photo asset storage: `item-images`; existing local preparation/metadata link only.

**Functions added/deployed: none. SQL/migrations applied: none. Stripe configuration changed: none. Live listings published: none.**

The available editor Cloud provisioning tool would create/initialize a backend and cannot be used to attach/administer the existing project in this session. It was deliberately not invoked. The operator must use the existing SWISH Cloud project/admin workflow; if cross-project association is unavailable, request platform assistance at contact@onspace.ai. Do not initialize a replacement project.

## P0 production blockers — operator action on the SAME backend

1. Product-specific server membership: immutable NumisPath product membership and feature/capacity grants, not broad paid niche grants or user metadata. Extend existing authorization checks and RLS/storage/identification guards; retain eligible SWISH subscriptions without duplicate charges. Verify a new free user cannot access SWISHFlip/mobile/other niches even by direct API calls. Ensure permitted tenants are provisioned by a reviewed server process.
2. Capacity enforcement: atomic 250-physical-coin free limit shared across writes/imports, configurable higher tiers and existing eligible accounts. Check quantities, concurrency and status policy. Never truncate a collection or import.
3. Private storage: current adapters obtain `/storage/v1/object/public/item-images/` URLs. Tenant row filters do not make those images private. Audit bucket visibility and object policies, provide authenticated/signed read contracts compatible with existing SWISH, and approve any cross-platform migration. Do not claim current public URLs are private.
4. Import contract: authenticated server preview/commit keyed by tenant + source + stable specimen key, atomic all-or-nothing capacity/validation checks, unique database constraint for idempotency, original source fields / authoritative N# metadata, quantity policy and no listing creation. Import receipts must record inserted permanent item IDs. Safe rollback may remove only unchanged/import-owned records with no subsequent photos, edits or listing/order links; fail closed otherwise. A browser read-before-insert loop is insufficient.
5. Account deletion: verified shared-account deletion/export/retention process; disclose other product implications. Operator support contact and legal documents approved.
6. Auth redirects and delivery: add exact existing-backend allow-list entries for `https://numispath.com/login`, `/reset-password`, and approved www equivalents / preview origins. Verify required confirmation email templates and delivery. Do not replace existing SWISH allow-lists or production OAuth domains.
7. Real NumisEdge release selection and device photo acceptance: owner must identify the proven latest photographic implementation and provide its release/fixtures. Do not integrate experimental 0.5.0 as if commercially verified.

`src/constants/launch.ts` keeps free registration, import commits, private-storage assertion and payments closed until these conditions have genuine evidence. These switches are UI controls only, not authorization. Flipping a boolean alone does not complete the backend.

## Tests supplied, not executed in this session

- `scripts/test/transfer.test.mjs`: repeated headers, quoted/multiline CSV, reference validation, quantities, repeat previews, identical occurrences and **synthetic** 86-row / 84-reference / 33-column structural regression. This is not the real KeenOnCoins workbook and not live import idempotency acceptance.
- `scripts/browser/launch.spec.mjs` + `scripts/launch-playwright.config.mjs`: public routes, disabled unverified registration/import, CSV preview, anonymous auth redirect and responsive overflow; optional actual workbook preview when provided.
- Existing Node and photographic suites remain. No test run, lint, type-check or build result is claimed.

Run in the exported project:

```
node --test scripts/test/*.test.mjs
npx tsc --noEmit -p tsconfig.app.json
npm run build
npx playwright install chromium webkit
NUMISPATH_BASE_URL=https://numispath.com NUMISPATH_NUMISTA_WORKBOOK=/secure/path/KeenOnCoins_export.xlsx npx playwright test -c scripts/launch-playwright.config.mjs
```

Browser emulation is not physical Safari / Android Chrome camera acceptance. Required additional manual tests: real fresh non-admin signup/verification/recovery; tenant-isolation negative tests; two-face camera/torch/zoom; genuine photo pixel retention; one permanent record save/edit/read across SWISH; actual Excel import of all 86 records / 84 N# / 33 columns; repeat commit creates zero additional records; capacity preview and safe rollback; no other product entitlement; no live eBay publication.

## KeenOnCoins acceptance

The workbook is **not attached or present in the supplied project structure**. Expected 86 records, 84 distinct references, 33 columns and repeated N# types are taken from the owner’s description, not independently verified. Request the actual file. No records were imported in this session.

## Deployment / domain

Project: NumisPath. Intended domain: https://numispath.com and approved www alias. Repository: https://github.com/troonvinyl-ux/NumisPath. New commit hash: unavailable. New preview URL: unavailable from current tools; use the OnSpace Live Preview panel after source application.

Use Publish → Add Existing Domain in the current OnSpace project and apply **only the exact DNS values shown by OnSpace**. Do not guess A/AAAA/CNAME targets or modify SWISH production records. Choose one canonical host and redirect the other. Verify certificate, HTTP→HTTPS redirect, deep-route fallback to index.html and direct auth callback routes. Configure camera Permissions-Policy and CSP to allow only necessary existing backend and asset origins. Confirm actual revision through deployed JS/CI artifacts; a checked-in marker or homepage text alone does not prove bundle parity.

The live domain was fetched before these changes and still showed the old homepage. No publish tool was available; **new changes are not claimed deployed**. GitHub CI provides a build artifact but is not deployment proof. Do not call this release production-ready until all P0 tests above are actually passed and recorded.

## Deferred P1

Numista OAuth/personal photograph transfer, PhotoQueue and batch filename confirmation, existing-original image upgrades with accept/restore and cancellation, advanced reporting, premium payment verification. No independent payments or duplicate inventory architecture is proposed.
