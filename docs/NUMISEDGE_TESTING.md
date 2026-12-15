# NumisEdge laboratory operation and reproducible testing

## Browser operation

1. Open `/studio` on the actual NumisPath frontend after deployment. The route exists in both the local frontend and pinned profile studio route. No deployment or published-domain verification was performed in this editor session.
2. Choose a deterministic Stage A/B synthetic fixture, an existing controlled PNG or one of the ten retained real euro photographs. Alternatively upload a genuine private photograph. Decoded originals are kept in memory, not uploaded to a backend or stored in local storage.
3. Select one algorithm, expand its parameters and choose **Run selected**, or **Run all five**. Each method runs in its own worker on the identical processing raster; all-five execution is sequential to limit peak memory, not algorithm chaining. A worker timeout or failure becomes its own visible failed result. Cancel terminates the active worker.
4. Inspect the five panels: original, selectable diagnostic, final mask, boundary on original and transparent original-RGB PNG. Multiple methods appear in a horizontal comparison rail with equal image-frame dimensions. Increase zoom and scroll each frame; pixel inspection disables image smoothing for visual inspection only. The diagnostic selector includes raw masks, background growth stages, candidate edges and optical evidence where applicable.
5. For exact fixtures, choose the truth/error diagnostic. Red means a genuine truth pixel was removed; cyan means background was retained. A shadow may be a cyan error when the truth excludes it. For real photos without truth, use visual comparison; the UI does not claim it knows the errors.
6. The radial method additionally exposes every direction's intensity curve, candidate table, confidence and selected radius. Zero-gradient/zero-confidence candidates disclose interpolation rather than direct evidence.
7. Reset only the selected method's parameters. Save/restore stores only the versioned numeric/configuration settings on this device. No private photographs, masks or collections are persisted. Changes apply to the next run; every retained result exports its own configuration snapshot.
8. Export JSON for current settings, masks, boundaries, diagnostics metadata and measurements. Download diagnostics ZIP for original PNG, all diagnostic/result PNGs, ground-truth JSON when supplied and the report. ZIP is generated locally by an original STORE-format writer. The ZIP report includes an input-PNG SHA-256 hash. PNG output/individual diagnostics can also be downloaded from their panels.
9. For real-photo truth, upload an exactly dimension-matched PNG with either transparent-background alpha or black-background/white-foreground format. Confirm independent verification only after checking the full physical silhouette. Until then no accuracy metrics are enabled.

## Fixture coverage

- Existing assets in `public/studio/samples/` are not changed. The previous nine controls and their cropped independent golden PNGs remain available; golden alpha is mapped back to the original through existing manifest bounds, never sent to a detector.
- New Stage A fixtures are deterministic black circle, square, hexagon, octagon and irregular hammered-like silhouettes.
- New Stage B fixtures cover copper-like contrast, similar colours, graduated background brightness, multicolour foreground, rim highlight, contact shadow, offset cast shadow, off-centre framing and engraved-like texture. These are **synthetic**, not genuine photographs.
- Synthetic source colours and binary truth come from independent analytic geometry, with no production detector/renderer involved. The engine-only suite can generate identical fixtures at each selected size.
- Existing real euro photographs cover modern silver-, copper- and gold-coloured coins. No verified real-photo masks have been supplied. Genuine square, polygonal, hammered silver and ancient bronze samples remain to be provided/uploaded and independently annotated; generated pictures are not substitutes for photographic evidence.

## Automated checks supplied

`scripts/test/numisedge-algorithms.test.mjs` exercises all five independent contracts, immutable inputs, deterministic masks, exact colour/growth geometric truth, parameter responsiveness, absence of seeds/edges, texture ambiguity and non-circular radial distances.

`scripts/test/numisedge-core.test.mjs` exercises exact renderer RGB/count preservation, projection, overlap metrics, raw-mask retention, invalid configurations and source isolation. The existing studio test is updated to verify the new isolated worker while retaining routing and fixture-provenance assertions. Previous production-photo regression tests are retained.

The test helper transpiles the isolated TypeScript SDK to a temporary ESM tree using the existing TypeScript dependency. Full project type checking remains a separate required check, not replaced by transpilation.

Run from the repository root with existing dependencies installed:

```sh
node --test scripts/test/*.test.mjs
npx tsc --noEmit -p tsconfig.app.json
npx vite build
node scripts/benchmark-numisedge.mjs --size=320 --runs=3
# Or run all of these in sequence:
node scripts/check-numisedge.mjs
```

The independent GitHub Actions workflow `.github/workflows/numisedge-experiments.yml` runs these checks and retains the benchmark JSON/build artifact. Installation uses the existing lockfile when present; no package manifests or lockfiles were edited.

## Benchmark methodology and current evidence

The offline runner tests every new fixture with every method, one warm-up then three measured runs by default; it records all core timings, median, exact ground-truth metrics, warnings, contour statistics, runtime information, parameters and SHA-256 of decoded RGBA input. It produces `numisedge-benchmark.json`. It excludes browser decode, worker transport, full-resolution projection and PNG timings. Browser exports measure those separately and must be collected on target browsers/devices.

**No benchmark, test suite, type check or build was executed in this session.** This editor exposes file tools but no shell/test runner. Consequently there are no reported measured timing/accuracy results and no pass-count or 99% acceptance claim. Assertions in automated tests are expectations, not evidence that the tests passed. Run the commands/workflow, retain failing output, then compare direct browser results before changing thresholds or advancing.

Known integration caveat: the existing pinned SWISH build script references `config/swish-web-source.json` and `scripts/apply-numispath-photo-studio.mjs`, absent from the supplied project tree. This task only adds experimental module copying and does not repair/rebuild the production profile. Restore/verify those authoritative existing files in the repository before running that separate profile build. The local `npx vite build` path is the experimental frontend check, not proof of successful pinned-production deployment.

Browser acceptance remains pending: Chrome/Firefox/Safari, mobile memory/canvas limits, repeated all-five runs, cancellation, private-photo handling, manual-mask verification, pixel preservation in encoded PNGs and actual production `/studio` deployment.
