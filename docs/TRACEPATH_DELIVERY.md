# TracePath 0.2 delivery record

## Implemented in source
- Retained Fence Trace guide, actual progressive tracing, green/amber evidence, pause/resume and step controls at `/studio/fence`.
- Independent worker-driven fast manual/automatic workflow, local alternative representations, bidirectional guide continuation, shrinking-band local tightening and forward/backward candidate reconciliation.
- Per-pass displacement/evidence snapshots, local crossing rejection, closed/simple/observable/evidence validation and explicit unresolved reasons.
- Original-resolution scanline mask, untouched interior RGB/alpha, isolated full image, cropped/centred transparent PNG, white photographic preview and final overlay; cutouts are gated on validation.
- Original/refined zoom overlay, point and pass inspection, independent evidence images, computational timings, verified-reference scoring, explicit tester reviews and JSON/ZIP evidence downloads.
- Controlled tests, synthetic benchmark script and local/published desktop/mobile-emulation Playwright harness.

## Created files
- `src/lib/tracepath/{types,evidence,geometry,refine,seed,index,render,metrics,export}.ts`
- `src/lib/tracepath.worker.ts`
- `src/hooks/useTracePath.ts`
- `src/components/features/tracepath/{TracePathPanel,TracePathParameters,TracePathOverlay,TracePathMetrics,TracePathOutputs,TracePathReference,TracePathReview,FenceTraceSidebar}.tsx`
- `src/components/features/tracepath/tracepath.css`
- `scripts/test/support/tracepath-loader.mjs`, `scripts/test/tracepath.test.mjs`
- `scripts/benchmark-tracepath.mjs`, `scripts/tracepath-playwright.config.mjs`, `scripts/browser/tracepath.spec.mjs`
- `.github/workflows/tracepath-experiments.yml`
- `docs/TRACEPATH_ENGINE.md`, `docs/TRACEPATH_TESTING.md`, this delivery record

## Modified files
- `src/pages/studio/FenceTrace.tsx`: connect the complete workflow to the retained original station; computational tracing timer and broader existing control selector.
- `scripts/build-numispath.mjs`: copy new isolated engine, worker, UI and hook into the generated profile.
- `scripts/check-numisedge.mjs`: include the additional reproducible TracePath benchmark.
- `src/pages/studio/StudioTest.tsx`: clarify the existing experiment link as TracePath.
- `docs/FENCE_TRACE.md`: link the new extension without rewriting the original follower or asserting acceptance.

## Dependencies and prohibited systems
No new runtime processing dependency, AI service, API, database or billing service. Optional Playwright testing uses Apache-2.0 tooling and browser-specific notices. Original follower and photographic pixels are retained; no production adapter, scanner, authentication, inventory, valuation, eBay, subscription or backend configuration was changed. Package manifests/lockfiles were not edited.

## Verification status — not commercial sign-off
| Requirement | Actual status |
| --- | --- |
| End-to-end workflow implementation | Added in source, requires execution |
| Original published station inspected | Page text fetched; old boundary-only version observed |
| New build/type check/test execution | Not executable with the available tools; unverified |
| Synthetic benchmark values | No run; no values or pass counts claimed |
| Real sixpence / 1813 token results | Originals absent from committed library; upload required |
| Real euro isolation accuracy | Not measured in this session |
| Ancient/hammered/polygonal real accuracy | Not measured; original photographs/reference outlines required |
| Published TracePath interactive acceptance | Not performed |
| Physical mobile browser acceptance | Not performed; emulation harness only authored |
| Under-two-second target | Not demonstrated |
| Git commit/reference | No Git tool available; no commit hash claimed |
| Production integration | Intentionally not done |

The supplied project tree also lacks some pre-existing generated-profile inputs referenced by `scripts/build-numispath.mjs`; check that profile in the authoritative repository instead of inventing replacement SWISH source or backend configuration.

## Owner operation and next verification
Open the preview `/studio/fence`, inspect a synthetic control, run the automatic workflow, inspect the pass/perimeter/finished PNGs, then repeat using original real photographs. Publish through OnSpace and run the commands in `TRACEPATH_TESTING.md` against the actual domain. Export failures as well as outputs. Complete real-photo/physical-mobile checks before treating this as a reliably finished commercial engine.

The complete computational workflow is supplied, but the user's evidence-based definition of meaningful real-photo completion remains **unverified**, not falsely claimed complete. No unrelated feature expansion or production replacement is included.
