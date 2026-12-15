# NumisEdge experimental delivery — 0.1.0

## Implemented in source

Five genuinely separate methods: CIELAB colour classification, seeded connected-background growth, Sobel/hysteresis enclosing contours, local variance/entropy texture classification and radial optical candidate/continuity selection. The shared contract includes raw masks, boundaries, timing, statistics, diagnostics, warnings and explicit failure status. A common original-RGB renderer projects masks to the original photograph without resampling its pixels. Optional identical component selection is independently switchable and off by default.

The `/studio` comparative laboratory provides image selection/upload, configurable methods, independent selected/all-five worker execution, parameter reset/save/restore, original/diagnostic/mask/boundary/PNG panels, zoom/pixel inspection, raw outputs, a radial-profile inspector, exact synthetic/existing control truth, optional manually verified photo truth, overlap/boundary metrics, individual PNG downloads and JSON/diagnostic ZIP exports. Failed runs and unaccepted cutouts remain visible.

## Files created

- `src/lib/numisedge/algorithms/{colour-segmentation,background-region-growing,gradient-contour,texture-segmentation,radial-optical-boundary}.ts`
- `src/lib/numisedge/core/{types,image-data,background,mask,contour,renderer,metrics,gradients,texture,radial}.ts`
- `src/lib/numisedge/{index,parameters}.ts`, `src/lib/numisedge/fixtures/synthetic.ts`
- `src/lib/{numisedgeInput,numisedgeBrowser,numisedgeExport,numisedgeFailure,numisedge.worker}.ts`
- `src/hooks/useNumisEdgeLab.ts`, `src/types/numisedgeLab.ts`
- `src/components/features/numisedge/{LabControls,LabParameters,LabPreview,LabMetrics,RadialInspector,LabResultPanel}.tsx`
- `scripts/test/{numisedge-algorithms,numisedge-core}.test.mjs`, `scripts/test/support/numisedge-loader.mjs`
- `scripts/{benchmark-numisedge,check-numisedge}.mjs`
- `.github/workflows/numisedge-experiments.yml`
- `docs/{NUMISEDGE_ENGINE,NUMISEDGE_TESTING,NUMISEDGE_DELIVERY}.md`

## Files modified

- `src/pages/studio/StudioTest.tsx`: comparative experimental laboratory.
- `src/pages/studio/studio-test.css`: scoped navy/gold laboratory workstation, responsive comparison/inspection controls.
- `scripts/build-numispath.mjs`: only copies the experimental SDK and laboratory adapters/components into the existing pinned build profile.
- `scripts/test/studio-test-bench.test.mjs`: update studio-engine assertions for the new experimental worker; preserve route and original-photo provenance checks.

No production identification/photo-engine source, authentication, database, collection, eBay workflow, package manifest, lockfile or existing public fixture asset was changed.

## Dependencies and commercial status

No new packages, paid APIs, AI services, model weights or backend infrastructure. Mathematical primitives, processing, rendering, deterministic fixtures and ZIP writer are original source implementations in this change. Existing frontend/build/test dependencies and retained MIT photo-fixture obligations are registered in `NUMISEDGE_ENGINE.md`. Ownership, outbound licence terms and freedom-to-operate review remain owner/legal decisions; commercial independence is architectural, not a legal clearance claim.

## Verification / actual results

| Requirement | Status |
|---|---|
| Five independent source implementations and shared contract | Implemented; runtime verification pending |
| Comparative studio and isolated local workers | Implemented; browser verification pending |
| Automated algorithm/core/isolation/regression tests | Added/updated; not executed |
| Type checking | Not executed |
| Local Vite build | Not executed |
| Pinned SWISH profile build | Not executed; existing referenced config/patch file absent from supplied tree |
| Actual timing / IoU / Dice benchmarks | Not measured; no results claimed |
| Browser PNG RGB fidelity | Renderer tests supplied; browser measurement pending |
| Deployment at `https://numispath.com/studio` | Route integrated in source; published deployment not verified |
| Git commit / commit reference | Not performed; no Git command/commit tool is available in this editor |

The repository target remains the existing NumisPath repository, `https://github.com/troonvinyl-ux/NumisPath`; this session does not establish its connection state or provide a commit SHA. Use the existing OnSpace GitHub connection or commit the changed files through the repository workflow after executing the checks. Do not interpret file-tool completion as a verified Git commit or successful build.

## Next operator action (not an additional development phase)

Run `node scripts/check-numisedge.mjs` or the supplied Actions workflow, inspect `/studio`, collect diagnostic ZIPs for each method and retain failures. Genuine ancient/hammered/square/polygonal photo fixtures and independently annotated masks remain outstanding. Defaults are experimental, texture cannot distinguish uniformly flat textures, gradient contours may exclude rim pixels, radial sampling assumes a star-shaped outline and projected masks cannot recover original-resolution detail.

Stop here: no algorithm fusion, automatic production replacement, production listing publication, billing or licensing enforcement has been implemented.
