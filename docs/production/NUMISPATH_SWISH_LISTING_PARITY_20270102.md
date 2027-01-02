# NumisPath shared selling workflow — 2 January 2027

Swish Web v2 source: `402f86bd3f256ed3fcc22838c7edfb20814eefff`.
NumisPath prior main: `d36b7d08fbe1ae0638d056a43060e57f585949ea`.

- Collection continues to use the existing paged saved coin read and includes all saved coins, whether unlisted, draft, listed, or sold. No new table or inventory.
- Listings queries the same seller-scoped listing table, excludes null/unverified eBay identities and private drafts, and can filter previously published records by status.
- The seller portal now opens without the collector-launch commerce flag. Session, tenant, coin niche and existing selling entitlement checks remain mandatory. The public shop, unrelated checkout gates and auction release controls remain unchanged.
- Capture and review use the current Swish Flip Listing Studio, Quick Capture, Rapid Coin queue, NP references, draft preparation and eBay editor. Existing NumisPath collector-only Identify is retained. The seller editor offers Save to collection (private saved record) or the existing explicit eBay publication confirmation. The current Swish Flip showcase owner-control reuses the linked listing, independently of eBay.
- Same OnSpace client, no new database, migrations, engine promotion, external publication or live paid API calls. NumisPath-specific adaptations: fixed coin niche, existing auth/backend adapter, hash routes, branded theme, saved-collection return, listing-only display. The original archive readback and production checkpoint guards were retained.

Verification: local TypeScript check, Vite production build and release artifact verification pass. All new focused listing tests pass. Full suite 385/403 passing; the same 18 tests fail on the unmodified prior main (383/401 passing), including previously existing detector and outdated route/build contracts. Those unrelated failures were not modified. Real authenticated device/camera, shared production backend and actual eBay publication still require acceptance; no coin was published during validation.
