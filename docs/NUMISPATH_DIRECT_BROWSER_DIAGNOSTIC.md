# NumisPath studio — direct browser diagnostic

The deployed v4 web worker rejected even the synthetic 320×320 red-square/black-circle fixture. The unchanged mask core passed the offline exact pixel check. V5 adds explicit Direct browser and Worker only diagnostic modes to /studio, with Direct selected by default. Both decode the original in a DOM canvas, invoke the same core algorithm, and export its actual result; Direct never starts a Worker. Worker only cannot silently fall back. Existing production callers keep the auto path and its existing fallback policy; no segmentation thresholds, identification routes, backend, or paid providers were changed.

Run Test 00 on both paths. PASS requires the actual exported 31,417 black pixels, zero missing, extra or altered pixels, and the exact foreground dimensions. A returned cutout without this check is not a control pass. A failed run must report its actual stage and error, not fabricate a shape.
