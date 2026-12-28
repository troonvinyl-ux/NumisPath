# Collector-first release — 28 December 2026

## Source changes

- NumisPath alone sets commerce and opportunities release flags off. The website removes the marketplace from public and authenticated navigation, coin-detail and saved-coin actions, account-owner shop links, and marketplace status filters. Old shop/seller routes redirect, including the separate seller HTML entry point; website command wrappers fail closed before sending requests. No shared entitlement, backend credential, database, marketplace listing or order changed. Auction discovery was also paused for the free launch. The integration code is retained for later review and reopening; this is not a server-side permission boundary.
- Public proposition: Identify · Record · Collect; up to 250 coins free, subject to existing server membership and usage limits. Existing SWISH accounts keep their original permissions.
- Home still requests a lightweight summary and two recent records, not the collection. Ordinary browsing stays paginated. Search, filters and oldest/name sorts automatically retrieve the remaining bounded pages when online and display partial/incomplete status on request errors. Saved candidate N# and composition are considered in the cabinet projection.
- Existing two-face capture, optional NPPS-1 diameter, shared identification, saved original pair and verified cutout association, manual unattributed record, edits, deletion safeguards, batch workflow and account isolation remain. Deletion does not end listings. Numista CSV/XLSX transfer remains preview-only; no false import-commit claim.
- The release avoids commerce requests, but does not change the backend's free tier quotas or claim that valuation has no costs.

## Verified offline

21 focused source/logic/contract tests passed on Node 24, including registration, return-to URL handling, launch flags, free capacity contract, collector shell, cabinet pagination, original-pair save and deletion. The outdated cabinet test for a previous single-photo implementation now asserts the actual per-face verified thumbnail fallback. This does not establish browser/device or live backend acceptance.

The pre-existing main web-checks run 52158741213 failed 15 tests in the broader suite before typecheck/build/browser checks. Most failures are unrelated historical contracts or photo experiments; do not mark the full suite green. An additional independent collector-release workflow runs targeted tests, typecheck, build, release verification and anonymous browser smoke tests without suppressing the broader workflow.

The first independent collector run 52353573195 passed the targeted tests, TypeScript checking and Vite build. The existing release marker then failed integrity for four late-transformed JS chunks. The release asset plugin now rehashes actual written files after bundling, and adds a regression check; do not weaken the verification step. The second run 52354023062 passed all 31 focused tests, TS, production Vite build and the full local release integrity verifier. Browser setup exposed a missing @playwright/test dependency; install an exact test-runner version in CI only before the browser smoke test. Run 52354527791 passed the build, integrity verification and test-runner installation but timed out starting the preview server before browser assertions. The preview config now explicitly runs from the repository root and captures its output. Browser check remains pending a successful rerun.

## Remaining before advertising a public release

1. Verify the current GitHub revision is built and actually published through the existing OnSpace frontend.
2. Fresh signup on a phone: verified email, scoped account, 250-coin allowance, two photos, identify or manual record, save, logout/login, collection search, correction, deletion. Test server-side capacity at 249/250/251 and no duplicates on retry; verify tenant isolation with two independently authorised test accounts.
3. Original and prepared photograph links in the existing item-images bucket can be public; private archive backup is separate. Review storage/privacy and account deletion/retention procedures before releasing. Do not describe public URL copies as private.
4. NumisEdge production and all marketplace/server configurations are unchanged. Adaptive profile development and synthetic evidence are separate in SWISH; real original photographs with independently checked masks and explicit approval are needed before any production promotion.
