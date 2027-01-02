# NumisPath — consolidation and launch-readiness report

Updated: 2 January 2027. Release decision: **Production acceptance remains pending. Source implementation is not deployment or device verification.**

## Read-only Shop and Opportunities update — 2 January 2027

- The public showcase now links to the first-party NumisPath Shop catalogue view. It reads only the existing published SWISH coin catalogue and provides search, country, period, category/civilisation, metal, price and sort controls with product details.
- Checkout, orders, acquisition enquiries and shop management remain disabled. Catalogue visibility does not grant payment or seller permissions.
- The Opportunities navigation and route are visible independently of transaction/research permissions. Authenticated collectors can request existing shared auction status, cached search results and lot details. Refresh, URL research, valuation writes, private administration and payments remain gated; the frontend does not launch research jobs or spend research credits.
- The public browser UI was rendered locally. The configured OnSpace Edge Function host did not resolve in this environment, so published catalogue data and live shared auction responses could not be verified. No mocked-data end-to-end transaction or live account workflow was run.
- TypeScript and the release build passed; the complete source suite reports 406/409 passing. The two remaining seven-fold rim assertions are experimental output failures (synthetic cutouts retain background-color pixels); the shared SWISH parity assertion is blocked by source-hash drift with no verified provenance bundle. Neither the frozen production NumisEdge engine nor those experimental outputs were changed to make tests pass.
- No deployment, OnSpace repository/branch attachment, production synchronization, DNS change, checkout, or eBay activity was verified. Production acceptance remains pending.

## Collection speed, currency and checklist completion — 23 December

Implemented in the current frontend:

- Collector browsing uses 40-record metadata projections instead of complete scan histories; verified prepared PNG thumbnails are preferred and photographs lazy-load. Legacy coins without thumbnails still require a processed image or original fallback; no claim that every legacy image is now compact.
- Home requests true quantity/value totals and two recent coins independently. Summary reads exclude photographs, raw scan histories and comparable-sales lists, request up to 1,000 records, and advance by the actual returned row count to accommodate lower server caps. Home and Identify do not wait for full inventory. Existing sellers retain the unchanged canonical inventory path; paging improvements apply to private collectors.
- Collection query data stays in memory for up to 30 minutes, fresh for five minutes, scoped by user and tenant. URL filters/view/sort and list/scroll position are restored within this session. Account changes clear cached private data; navigation cleanup cannot recreate another account's position state. There is no IndexedDB/localStorage private inventory cache, service-worker private cache or indefinite offline persistence.
- Verified add/edit/delete readbacks patch the existing collector cache, quantity count and currency-grouped totals instead of refetching the whole collection. Repeated same-record updates are idempotent; the latest cached version takes precedence over stale component snapshots. Auth/workspace checks reject late updates after sign-out.
- A durable original-pair save no longer waits for optional market research or processed-photo linking. Optional work continues afterward with a scoped single-record cache refresh. Batch face preparation overlaps shared identification; failed jobs retain stable capture IDs for individual retries.
- Explicit saved currencies and matching labelled valuation ranges repair legacy missing-currency amounts. No country, locale or account setting is used to invent a currency. Unavailable/insufficient evidence is rejected, unrelated amounts cannot borrow a historical currency, and currency groups are never converted or combined.
- Missing-currency coins have a review filter and direct correction form using React Hook Form/zod. Confirming a three-letter currency updates the existing profile, detail display and collection totals without converting the amount. Corrections remain labelled as collector input.
- `/live` displays **18 code tasks implemented** separately from the unchanged manual production checklist. Its download includes both lists; existing v2 manual operator entries are preserved. No production checkbox, section sign-off, pricing decision or legal approval is automatically set. QR/phone tests, segmentation acceptance, two-account tests and live end-to-end persistence must still be performed.

Added/updated regression suites: `collection-cache-valuation.test.mjs`, `collection-summary.test.mjs`, `launch-progress.test.mjs`, query-context compatibility and checklist/browser source checks. They cover currency evidence, unavailable values, manual corrections, pagination offsets, idempotent mutation deltas and late-account protection. Existing CI discovers them via `node --test scripts/test/*.test.mjs`.

**Execution status:** this editor has no test runner, build runner, Git push or deployment tool. Tests and build were not executed; no passing result or performance benchmark is claimed. Preview network inspection returned no requests, so actual timings/payloads remain unmeasured. No backend was provisioned, no SQL/functions were deployed, no Stripe changes were made and no eBay listings were published.

Run the commands below, then measure authenticated mobile journeys with 250 and 1,000+ genuine coins. Verify first-page usability, cached return, camera start and ordinary-coin workflow against the owner's targets; record actual timings and the deployed revision before signing off.

## Current release preparation

- `vite.config.ts` now uses the release-asset plugin. `npx vite build` and the restored `scripts/build-numispath.mjs` entry point build the actual workspace shown in OnSpace. The former pinned-source builder is archived as `scripts/build-legacy-numispath.mjs`, is not invoked by default, and is not a verified alternative release path. No second frontend is fetched for the current release.
- Builds emit `numispath-source.json` with a source-derived fingerprint/build ID, available Git revision and dirty-worktree status, shared backend origin, photo-engine version and hashes for the emitted HTML, JavaScript, CSS and generated deployment files. `.env` contents are excluded. A fingerprint is not a signed release or proof of GitHub Actions success. Missing Git metadata stays unknown.
- `/photo-engine.json` is emitted from the source versions and tied to the same build ID. The existing read-only public marker is overridden in generated build output, not edited.
- The build also emits a public sitemap, private-path robots exclusions, manifest/icon, SPA fallback and host header configuration. `_headers` and `_redirects` are host-specific inputs; presence in an artifact does not establish enforcement on OnSpace or another host.
- `/live` starts with no approvals, does not migrate unsupported v1 approvals, gates section approval on every task and stores only manual operator entries on that browser. Its download identifies entries as manual evidence. The checklist is not tied to a revision; repeat it for every release and retain the tested revision with the downloaded record.
- CI now runs source tests, TypeScript, `npx vite build`, local release verification and desktop/mobile Chromium plus mobile WebKit smoke checks against `vite preview`. It retains a revision-labelled build artifact on success and browser diagnostics when available. Browser tests do not submit registrations or mutate live inventory.
- **No tests, builds, GitHub Actions runs, fresh accounts, live storage checks or deployments were executed or verified by this editor.** The existing SWISH backend, authentication, entitlements and production segmentation are unchanged by this release-preparation pass.

### Build, test and publish sequence

Run from the exported/connected project with its synchronized dependencies:

```sh
node --test scripts/test/*.test.mjs
npx tsc --noEmit -p tsconfig.app.json
npx vite build
node scripts/verify-launch.mjs
npx playwright install --with-deps chromium webkit
npx playwright test -c scripts/launch-playwright.config.mjs
```

The last command starts the built preview at port 4173 when `NUMISPATH_BASE_URL` is unset. Any failure blocks approval; a skipped real-workbook test is not acceptance. Resolve package/lock synchronization through the platform rather than replacing the shared backend.

1. In GitHub, check the actual current main SHA and the completed Actions run for that exact SHA. Retain its `numispath-dist-<SHA>` artifact. This editor has not verified repository synchronization or that run.
2. Complete the live account, tenant-isolation, capacity, storage, deletion, legal/operator-contact and physical-phone tests listed below; record failures as blockers. Import commits and new premium payments remain unavailable. A limited public-tools release needs an explicit owner decision and accurate capability disclosures.
3. Use the project's top-right **Publish** control. For `numispath.com`, choose **Add Existing Domain** and use only the DNS values supplied by OnSpace. Do not replace SWISH auth redirect allow-lists or other product settings; add approved callback/recovery origins through the existing backend administration workflow.
4. Against the checked build run:

```sh
node scripts/verify-launch.mjs --url=https://numispath.com
NUMISPATH_BASE_URL=https://numispath.com npx playwright test -c scripts/launch-playwright.config.mjs
```

The verifier fails on stale/missing markers, changed assets, inconsistent photo markers, wrong deep-link entry scripts and missing checked HTTP policies. It compares served bundle bytes, not just homepage wording. A pass is build-integrity evidence only, not account/legal/camera acceptance or deployment provenance. Host policies and HTTPS must actually be enforced; configure them through the host if `_headers` is ignored. Header checks do not replace a full CSP/security review.
5. Repeat the real phone/printed-QR collector journey on the published URL and sign off `/live` for that tested revision. Do not declare full collection launch acceptance from frontend source or an artifact alone.

The remainder records prior consolidation findings, updated where the current source differs; historical repository hashes are not current-main evidence.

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
- Registration metadata is NumisPath-specific, **never a membership grant**. Current source exposes genuine signup with email verification and validates collector membership through the existing `swish_numis_collector_account` RPC. `freeRegistrationVerified` remains false as an evidence flag, not a signup-disable switch. Live product-specific access, tenant creation and capacity acceptance are still required; no backend membership changes were made here.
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
- **No claim that a verified production NumisEdge replacement is available:** NumisEdge and the frozen-Hoover lab remain separate experiments. The current studio version is derived from `src/lib/pixelhoover/studio.ts` and the local adapter, rather than asserted from older documentation. Existing production segmentation, transparent prepared assets, original photographs and separate display/export choices are preserved.
- Rim accuracy, shadows, ancient-coin retention and real mobile camera operation require real-photo inspection. No accuracy or timing benchmark is claimed.

## Existing backend functions and contracts reused

Unchanged existing adapters use:

- Authentication: signInWithPassword, signUp with email verification, verifyOtp, resend signup verification, resetPasswordForEmail, updateUser for recovery, local signOut.
- Tenant / membership: `swish_numis_collector_account`, `tenants`, `swish-check-subscription`, `swish_is_platform_owner` fallback, `swish_open_module`, `swish_current_module`. Server authorization remains authoritative.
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
6. Auth redirects and delivery: add exact existing-backend allow-list entries for `https://numispath.com/auth/callback`, `https://numispath.com/auth/recovery`, existing login/reset routes as needed, and approved www equivalents / preview origins. Verify required confirmation email templates and delivery. Do not replace existing SWISH allow-lists or production OAuth domains.
7. Real NumisEdge release selection and device photo acceptance: owner must identify the proven latest photographic implementation and provide its release/fixtures. Do not integrate experimental 0.5.0 as if commercially verified.

`src/constants/launch.ts` records unverified registration/storage/legal acceptance and keeps import commits and payments unavailable until their contracts are ready. These switches are UI controls only, not authorization. Flipping a boolean alone does not complete the backend.

## Tests supplied, not executed in this session

- `scripts/test/transfer.test.mjs`: repeated headers, quoted/multiline CSV, reference validation, quantities, repeat previews, identical occurrences and **synthetic** 86-row / 84-reference / 33-column structural regression. This is not the real KeenOnCoins workbook and not live import idempotency acceptance.
- `scripts/browser/launch.spec.mjs` + `scripts/launch-playwright.config.mjs`: public routes and real signup-form availability without submitting registrations, disabled import commit, CSV preview, anonymous auth redirect, manual checklist persistence and responsive overflow; optional actual workbook preview when provided.
- Existing Node and photographic suites remain. No test run, lint, type-check or build result is claimed.

Run in the exported project:

```
node --test scripts/test/*.test.mjs
npx tsc --noEmit -p tsconfig.app.json
npx vite build
node scripts/verify-launch.mjs
npx playwright install --with-deps chromium webkit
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
