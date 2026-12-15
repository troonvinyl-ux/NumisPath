# Photo engine test bench

Open /studio (the existing /studio/coins listing workspace is unchanged). Select one of 10 fixed samples and press Go. The original is never edited. The bench invokes the production browser `prepareLocalCoin` adapter and renders the returned PNG or the actual failure. It measures the adapter, excluding fixture fetch time. Version is imported from the running module; the build marker is supplementary. Preview backgrounds do not alter the PNG.

The initial real-photo fixtures are openly licensed 150 × 150 euro images with wood, plain and mottled backgrounds, shadows, neighbouring coins and tight framing. Their origin, fixed hashes and license are in public/studio/samples/README.txt. They are an initial regression set, not a commercial acceptance suite for ancient coins or modern phone resolution. Replace/add representative owner-approved real photographs in subsequent revisions. No paid provider is called and no coin is identified, uploaded, saved or listed. The exact /studio route is intentionally public for easy repeat testing; listing and inventory routes remain protected.

To change the photo engine, change its shared implementation, not this page. Production profile copies the studio source and fixtures to its pinned upstream frontend at build time. The prototype route uses the same code.

The initial offline V3.1 mask baseline rejects all ten selected real-photo fixtures (one unclear rim, nine varied-background rejections). This is a diagnostic starting point, not an acceptance result. A private file selection can also test original phone photos locally without publishing them.
