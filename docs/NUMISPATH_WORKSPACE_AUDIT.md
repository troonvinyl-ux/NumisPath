# NumisPath workspace audit — 20 December 2026

## Scope and evidence

This report consolidates the interrupted source-audit session and the improvements now present in the OnSpace workspace. It is a source review, not a certification of production readiness. No Git commands, test runner, browser automation or authenticated SWISH backend inspection were available to the editor. No commit or deployment is claimed. Review of the priority paths is complete for this pass; every route, laboratory and release-generation script has not been re-audited end to end.

The navy-and-gold collector interface, navigation, full-screen shared scanner, authentication, entitlements and laboratory routes were retained. No new backend, database, authentication system or inventory was provisioned. Existing production segmentation remains unchanged.

## Architecture understood

- React/Vite/TypeScript, React Router and React Query; `src/App.tsx` already lazy-loads pages and provides a shared error boundary and Suspense fallback.
- `AccountContext` restores the SWISH session, clears query data when user identity changes, and resolves a verified coin workspace. Queries include user and tenant keys.
- `sharedCoins.ts` separates private collector reads/saves from the existing SWISH canonical seller inventory. Scope checks surround sensitive operations; RLS remains authoritative.
- `Identify` owns the captured originals. `NumisSharedScan` adapts the shared full-screen camera, which uses `useCaptureCamera` / `useCameraStream`, not the alternate `useStudioCamera` hook.
- Identification uses bounded JPEG copies of both original faces. Local cutouts are presentation assets and are not submitted as identification evidence.
- `useCoinStudio` queues local face preparation; `localCoinPhoto` decodes, runs worker processing with a transport-failure fallback, and exports PNGs.
- `localHooverPersistence` stores source-linked transparent/white presentations separately from original media, uses source hashes and optimistic `updated_at` checks, and verifies linked metadata.

## Findings and improvements implemented

| Finding | Workspace improvement | Limits |
| --- | --- | --- |
| Identification/download responses could arrive after retake or reset | Added `OperationEpoch` and current-operation guards in `Identify`; obsolete operations cannot publish results/errors or release a newer operation's busy lock | Does not cancel remote work or undo writes already accepted by SWISH |
| Rejected cutouts were immediately rerun through identical detection | Removed duplicate automatic retry in `useCoinStudio`; direct processing remains an explicit retry | Ambiguous boundaries still request a retake; no accuracy claim |
| Repeated analysis and local preparation re-decoded the same original | Added weakly keyed caches for bounded analysis copies and completed automatic cutout blobs; each cutout consumer owns a separate object URL | Direct/worker diagnostics bypass the automatic cutout cache; failed analysis is evicted so retry remains possible |
| Two original faces could increase mobile processing memory pressure | Analysis copies are prepared sequentially; local studio work remains serialized | DOM decoding and direct fallback still consume main-thread time |
| Export canvases could retain large backing stores | Added cleanup in photo preparation, pair export and local PNG paths | Device memory/performance measurements are still required |
| Automatic collector paging eagerly loaded the entire collection | Further collector pages now require an explicit 40-record load/retry action; rendered rows are also revealed incrementally | Legacy SWISH seller inventory still uses its canonical full read; collector filtering/sorting cover loaded rows only |
| Partial collections could appear to have global totals/search | Partial loading is labelled; full collection statistics are withheld while more pages or a page error remain; loaded rows survive page failures | Offset pagination is not a snapshot if another session changes records during loading |
| Home/workspace failures could be hard to retry or appear as zero totals | Retry distinguishes workspace recovery from data refetch; unknown totals show a dash and refresh failures acknowledge previously loaded totals | Collector home totals still scan narrow metadata pages, not a single aggregate RPC |
| Failed prepared-photo URLs had no recovery display | `ExistingCoinPhoto` falls back to the original; failed originals have an unavailable state and Retry photo action | No automatic photo repair or storage policy change |
| Photo improvement could outlive an original/record change | Aborts on source replacement/unmount, checks cancellation around asynchronous boundaries, and releases owned preview URLs | A storage/database write already in progress can still complete; optimistic server checks remain necessary |
| Alternate studio camera settings/capture could finish against an obsolete stream | Current-stream/generation checks protect asynchronous controls and capture in `useStudioCamera` | This is not a rewrite of the pinned production camera modules |

## NumisEdge / production cutout analysis

The current automatic cutout adapter is `pixelhoover/studio.ts`. Its primary path calls `removeCoinBackground`; it is separate from the experimental NumisEdge algorithm registry and interactive laboratories.

1. `detectCoinFence` reduces the detection image to roughly a 380-pixel maximum dimension, converts RGB to Lab and blurs it.
2. Gradient voting estimates the centre and radius. A local background ring supplies colour statistics; colour distance and luminance edges feed Otsu thresholding.
3. Morphological opening, central-component selection, hole filling and closing form a seed mask. Polar tracing and two centre-adjustment passes produce radial guides.
4. Texture/colour evidence bridges gaps. Shadow-plateau candidates can move supported arcs inward; dynamic programming tracks a closed rim with continuity penalties, followed by angular smoothing.
5. The polygon maps back to the original frame. `cutoutFromFence` rasterizes the source-resolution mask and copies foreground RGB into a centred square, capped at 512 pixels. Exterior output is zero RGBA. Primary-path alpha is binary, not anti-aliased.
6. The adapter applies size, occupancy and attached-background quality gates. Frame-contact or already-transparent sources use the existing legacy detector; unsupported/clipped results retain the original rather than fabricating a coin.

### Strengths

- Detection is lower-resolution while retained foreground RGB is copied from the source; inscriptions and patina are not generated or recoloured.
- Closed-rim tracking and conservative rejection provide useful protection against attached background and clipped capture.
- Local processing avoids paid photo-enhancement requests and does not replace the original media or attribution.
- Diagnostic/direct modes and separate labs already allow comparison without replacing production behaviour.

### Weaknesses and trade-offs

- The low-resolution guide can miss small rim detail. Its fixed thresholds and plateau assumptions may struggle with dark patina, uneven lighting, glare or a similar-coloured background.
- One radius per angle is effectively a star-shaped boundary model: deep concavities, holes, broken edges and highly irregular hammered coins are not fully represented. Morphological closing, symmetry evidence and smoothing can also bridge genuine notches.
- Binary alpha and nearest-source sampling can produce staircase edges or aliasing when reduced; foreground pixels inside a slightly overextended polygon can retain a shadow halo.
- The source-resolution mask and copied worker raster require memory proportional to the original pixel count. Worker startup/fallback and DOM canvas reads need real-device profiling.
- A quality gate is not physical authentication, an accuracy metric or proof that all genuine rim details are retained.

### Separate experiment delivered

`src/lib/numisedge/experiments/coverageRenderer.ts` accepts an existing binary mask and performs bounded 4×4 coverage sampling. Output alpha reflects coverage and source transparency; every visible RGB triplet comes from a foreground source pixel. It validates inputs, preserves source/mask arrays and does not read exterior RGB into the output. It is **not imported by the scanner or production detector**, has no production toggle, and does not improve detection or remove a shadow already inside a supplied mask. Thin features below the sample spacing can still be missed. No measured superiority is claimed.

### Recommended next experiments, without replacing production

- Compare the coverage renderer against the existing binary renderer on identical masks; measure boundary error, thin-feature retention, exterior contamination and phone timings before adding an optional lab preview.
- Refine only a narrow full-resolution rim band around the coarse guide. Require supported colour/gradient evidence and bounded displacement; report ambiguous arcs rather than eroding the whole coin.
- Score shadows using local texture, chroma, signed luminance change and contiguous arc support. Do not classify all dark pixels as shadow; test bronze patina and dark genuine rims explicitly.
- Evaluate non-radial contours for broken/concave coins separately. Preserve notches and holes in labelled fixtures; do not substitute a circular or symmetry prior for missing evidence.
- Profile worker startup, Lab conversion, source-mask allocation and export separately. Consider caching a reusable fence or rasterizing only the crop/ROI, after parity tests prove unchanged production output.
- Use labelled real captures plus existing synthetic controls to compare IoU, precision/recall, boundary tolerance, genuine-detail loss and median/p95 processing time. Synthetic success alone is insufficient for promotion.

## Identification, registration, valuation and mobile review

- Original-face evidence, explicit face labels, optional measurements and verified catalogue handling are retained. Stale-response fixes improve reliability, not model accuracy. Build a labelled two-face identification benchmark on SWISH before changing prompts/models or claiming accuracy gains.
- Registration still requires email confirmation; recovery is gated on a verified recovery session. The existing four-digit PIN contract was intentionally retained, not changed to a generic provider default. Live email delivery, PIN length/expiry, resend throttling, redirects and shared-account compatibility remain unverified.
- Valuation still calls `swish-market-value` without applying a marketplace update; malformed/insufficient valuation evidence is not treated as supported pricing. Candidate-specific generations prevent late valuation UI updates. Sold-comparable freshness, grading, currency interpretation and error handling require live acceptance tests.
- The production camera already auto-starts through the shared scanner, supports capability-aware controls and checks current tracks after capture. Browsers still require permission/HTTPS and may require a user gesture. Immediate access cannot be guaranteed by code alone.
- Retakes, page visibility, camera disconnects, zoom/torch changes, two-face gallery import, fallback capture and low-memory behaviour need iPhone Safari and Android Chrome testing. Existing-photo enlargement focus trapping/return is a further accessibility opportunity.

## Files changed during the interrupted audit session

Runtime/UI: `src/pages/Identify.tsx`, `src/pages/Collection.tsx`, `src/pages/Overview.tsx`, `src/components/features/ExistingCoinPhoto.tsx`, `src/hooks/useCoinStudio.ts`, `src/hooks/useStudioCamera.ts`, `src/lib/photography.ts`, `src/lib/localCoinPhoto.ts`, and new `src/lib/operationEpoch.ts`.

Isolated experiment: new `src/lib/numisedge/experiments/coverageRenderer.ts`.

Tests: new `scripts/test/audit-reliability.test.mjs`, new `scripts/test/photography-reliability.test.mjs`, updated `scripts/test/local-coin-photo.test.mjs` and `scripts/test/collection-query-context.test.mjs`.

Report: new `docs/NUMISPATH_WORKSPACE_AUDIT.md`.

Production `pixelhoover/studio.ts`, `pixelhoover/removeCoinBackground.ts`, persistence contracts, `sharedCoins.ts`, `AccountContext`, authentication configuration and `App.tsx` were reviewed, not changed by this pass. `config/swish-backend.json` **is present** in the current workspace; earlier interrupted notes describing it as missing are not a current finding. Its commit/origin strings are configuration, not proof of live backend provenance.

## Checks completed versus tests added

Completed: manual source inspection of the priority paths above, tracing original/cutout ownership and query branching, review of the new fixtures/assertions, and confirmation that production scanner/detector files do not import the coverage experiment. These are inspections, not executed regression tests or TypeScript checking.

Added test coverage: operation epochs; explicit collector paging and partial labels; workspace retry; saved-photo fallback/cancellation source contracts; TypeScript syntax diagnostics; isolated renderer RGB/alpha, immutability and invalid inputs; original-face JPEG caching, failure eviction, byte preservation and canvas cleanup; automatic cutout caching and cancellation. Source-contract assertions do not prove runtime interaction behaviour. Full JSX parsing also does not constitute type checking.

**Executed tests in this workspace session: none.** No current build, type-check, browser regression, phone test, accuracy benchmark or performance benchmark is claimed. The historically successful GitHub run for `7eaff93fca568eb95e447f03b715354c272f9a1c` predates these changes and is not validation of them.

Run in a Node 20 Git-enabled checkout after preserving and synchronising the workspace changes:

```sh
node --test scripts/test/audit-reliability.test.mjs scripts/test/photography-reliability.test.mjs scripts/test/local-coin-photo.test.mjs scripts/test/collection-query-context.test.mjs
node --test scripts/test/*.test.mjs
npx tsc --noEmit -p tsconfig.app.json
npm run build
```

Then run the existing browser camera/launch configurations and manual live SWISH acceptance tests. Confirm that the release-generation scripts include the modified source and any new dependencies in the actual shipped artifact; source presence alone is not a release guarantee.

## Further opportunities and remaining verification requirements

1. Execute the focused tests, complete suite, type check and build for the actual workspace revision. Fix evidenced failures before publishing.
2. Verify source synchronisation through OnSpace's GitHub control or a Git-enabled checkout. Preserve local changes; do not overwrite them with the historical GitHub revision. No authenticated GitHub permissions were available to the editor.
3. Verify the deployed SHA using release records or a readable production source marker. The last historical marker fetch returned no readable evidence; the deployed revision remains unknown, not disproved.
4. Validate existing shared SWISH RPCs, tenant isolation, storage RLS/readbacks, private-archive warnings, registration/recovery and entitlements. Do not provision another backend to bypass these checks.
5. Test save retry with the same capture ID under interrupted uploads, account/workspace changes and optimistic conflicts; an epoch guard is only a UI guard.
6. Profile large-collection metadata summaries and legacy canonical inventory; consider a separately authorised aggregate RPC or cursor pagination only on the existing SWISH backend.
7. Complete real-device camera and image-memory checks, then evaluate the isolated edge experiments using labelled authentic coins.

These verification gaps are outstanding release requirements, not reasons to discard the useful workspace changes or claim a completed deployment.
