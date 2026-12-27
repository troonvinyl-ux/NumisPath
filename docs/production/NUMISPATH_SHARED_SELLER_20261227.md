# NumisPath shared selling workflow — 27 December 2026

The user-supplied SWISH Web v2 export (code (45).zip) is the source for the seller UI, listing generator/editor and inventory/seller service dependencies under src/swish. The source checksum manifest records the original version; adaptations preserve the NumisPath account and existing OnSpace scope. This is a pinned source integration, not an automatically updated remote module. Future changes to these shared SWISH UI modules should be synchronized and checked in both projects.

## Workflow

1. Use the existing NumisPath signup/login, coin-only account and existing collection capacity/entitlements.
2. Identify the obverse and reverse; optionally add a Numis Precision Scan label photo. Only numeric measurement data flows into identification, never a third coin face. Review measurements and coin identity.
3. Use the same production NumisEdge endpoint, revision/cutout validator and canonical Smart Studio asset metadata; save the existing SWISH inventory item and wait for photo linking.
4. Sell coin opens or generates one SWISH eBay listing for that item. The shared generator's existing evidence requirements apply (two faces, Numista reference, weight and diameter); enter any missing measurements without needing the optional label.
5. Review/edit title, description, selected photos, condition, category/specifics, price and delivery through the existing SWISH editor. The owner-only shop checkbox reuses the exact confirmed saved fixed-price eBay listing, not a second generated description, listing copy or inventory item.
6. The shared seller workspace exposes eBay account, listings, orders, messages, offers, returns, cases, finances, imports, dispatch and performance using the existing authenticated services. Existing eBay and seller entitlements remain enforced; no simulated data or payment activation.
7. Shop management uses the shared Commerce endpoint for approved first-party storefront configuration, orders/dispatch and channel reconciliation. The separate SWISH companion migration requires live schema verification before it can be applied. Third-party marketplace selling/payouts are not enabled.

## Local validation and release gates

TypeScript 5.5.4 check, Vite production build, static release integrity verifier and 12 targeted tests passed in the workspace. The hosting entry seller.html must be served as a static page for its hash routes. No live signup, Android/iOS camera, real eBay publishing, shop checkout, production migration, or deployment was executed. Verify the existing OnSpace project/schema, deploy the reviewed shared Commerce migration and Edge handler on that same project, configure an approved shop and test the sandbox/end-to-end acceptance flow. Do not apply the previously applied milestone-1 migrations a second time. Keep all existing credentials and backend. Do not publish live eBay stock or charge a customer just to test.

## Follow-up integration verification
The targeted suite now passes all 28 tests, including real mocked canonical metadata linking with zero duplicate uploads, serialized per-item face writes, and both HTML build entrypoints. TypeScript 5.9.3 also passes after compile-time typed-array compatibility changes; the NPPS-1 algorithm remains unchanged (the parity check normalizes the exact type-only annotation). The broader local suite produced 344 passes and 27 failures, including older scanner/experimental assertions and image fixture files unavailable in the restored local workspace. Some of those assertions were confirmed to differ from the previous main source; this does not establish that every broad-suite failure pre-existed. Full remote CI and live acceptance remain release gates.
