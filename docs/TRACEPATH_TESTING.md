# TracePath reproducible testing and honest acceptance

## Execution status
Tests and workflows were authored but **not run in this editor**, which has no process execution/browser interaction/Git commit tool. There are no measured new benchmark values, passed-build claims or commit reference. The existing published `https://numispath.com/studio/fence` was fetched during this session and still described the old boundary-only experiment. Fetching its text does not constitute interactive browser acceptance.

## Local core checks
Use the existing dependency install policy, without changing package.json:

```sh
npm install --no-audit --no-fund
node --test scripts/test/fence-trace.test.mjs scripts/test/tracepath.test.mjs
node --test scripts/test/*.test.mjs
npx tsc --noEmit -p tsconfig.app.json
npx vite build
node scripts/benchmark-tracepath.mjs --size=320 --runs=3
```

`tracepath-benchmark.json` records every fixture/run, failed seeding/closure, pass history, support, timing and ground-truth metrics when a mask is approved. Failures are never discarded. Its synthetic acceptance flag requires 99% IoU, at least 99.9% recall and a simple polygon. This flag is an experimental target, not a promised result. The regression test has a weaker 97% baseline; passing it does **not** meet the 99% acceptance target.

Tests cover original immutability, representations, automatic clean controls, inside/outside local correction, self-intersections, open/weak rejection, concave chip rasterisation, exact source RGB/alpha preservation, original-resolution mapping, transparent margins, white compositing, reference exclusion from detection and exact comparison metrics. Existing incremental follower regressions remain applicable.

The optional generated SWISH profile (`scripts/build-numispath.mjs`) is updated to copy TracePath modules as well as the retained station. Its pre-existing imports/configuration include `scripts/apply-numispath-photo-studio.mjs` and `config/swish-web-source.json`, neither listed in the supplied project tree. Its production-profile build must be checked in the actual authoritative repository; this session does not fabricate, replace or provision those missing production inputs. The direct Vite application contains the experiment independently.

## Browser regression, not physical-device acceptance
```sh
npm install --no-save --package-lock=false @playwright/test
npx playwright install --with-deps chromium webkit
npx playwright test --config=scripts/tracepath-playwright.config.mjs
```

The default configuration starts local Vite, tests desktop Chromium and mobile WebKit emulation, checks the synthetic end-to-end mask/PNG/ZIP path, preserves manual stepping, and records all ten public real euro photographs as successful outputs **or explicit failures**. It does not assert that a real mask is physically correct. A run that merely preserves a failure is a visibility regression test, not a successful coin isolation test.

After publishing this exact version, execute against the real domain:

```sh
TRACEPATH_BASE_URL=https://numispath.com npx playwright test --config=scripts/tracepath-playwright.config.mjs
```

There is no browser automation capability inside this editing session. These commands have not been executed here. CI workflow `.github/workflows/tracepath-experiments.yml` produces benchmark/browser evidence when actually run. Mobile emulation is not physical iPhone/Android acceptance.

## Private sixpence/token and real ancient coins
The committed real fixture list is ten euro images (`01`–`10`), not the private sixpence/1813 token originals mentioned in earlier research. Do not substitute generated images or publicly publish private photographs.

Use the station upload, or keep a private directory outside the repository and run:

```sh
TRACEPATH_BASE_URL=https://numispath.com TRACEPATH_PHOTO_DIR=/private/originals npx playwright test --config=scripts/tracepath-playwright.config.mjs
```

Reports and screenshots from this run contain private photographs and must be handled privately. No automatic upload/commit of these assets is included.

For every real original, record image name/hash, device/browser, guide or automatic seed, settings, computational tracing time, refinement/total time, passes, supported/inferred perimeter length, closure/intersections, attached background and removed material observations. Include modern silver, copper, dark patina, gold, square/polygonal, hammered silver and irregular bronze on plain, textured, similar-colour, shadowed/unevenly lit surfaces. The absent categories remain **not tested**, not passed.

## Verified reference scoring
A manually verified white-silhouette/black-background PNG must exactly match the original photograph dimensions. Explicitly confirm verification before uploading it. It is supplied to measurement/rendering only, never to `FenceFollower`, automatic seed selection or tightening.

When an approved mask exists, compute original-resolution IoU, Dice, foreground precision/recall, false-positive background pixels and false-negative coin pixels. Boundary precision/recall use Euclidean distance within **two original pixels**. Without an approved mask or verified reference, no accuracy percentages are reported. Diagnostic edge-support percentage is not measured accuracy.

## Published and physical-mobile sign-off
1. Publish through OnSpace; confirm `/studio/fence` shows TracePath 0.2 and new workflow controls.
2. Run at least three repeats per real photograph on the actual website, recording exported evidence and full-resolution outputs.
3. Inspect every rim at high zoom. Record exactly which sections retain shadow/background, remove metal or diverge from verified outlines.
4. Repeat on a physical mobile Safari and Android Chromium browser, including camera/file uploads, cancel, changing sources, downloads, memory pressure and scrolling. Record devices and versions.
5. Measure total device time independently; under two seconds is a goal only until this evidence establishes it.
6. Do not integrate into the production scanner until the owner has examined successful and failed real-photo cases. Structural closure, a build or a synthetic result is insufficient.
