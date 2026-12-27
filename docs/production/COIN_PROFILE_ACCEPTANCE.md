# Coin profile upgrade — acceptance gate

This branch adds an additive profile in existing items.attributes._numispath_profile; source_scan holds original candidate and raw identification, media is unchanged. No schema, camera, scanner, background removal, authentication or Edge deployment changes.

## Automated fixtures
Run node --test scripts/test/coin-profile.test.mjs. Fixtures exercise six coin classes, JSON round-trip, unknown currency, catalogue mismatch and collector corrections. They are synthetic data, not live coin identifications.

## Production acceptance (not yet verified)
Using an authorised collector, capture both faces of a 50p, Roman antoninianus, British hammered silver, Islamic hammered, non-Latin and unidentified coin. Save, reload, logout/login and open from another device. Verify original and prepared images, all returned fields, market evidence/date and currencies, correction/refinement provenance, no paid request on reopen, no whole collection fetch, and unchanged scanner timing. Check Gordian III conflicting candidates against observed reverse legend and catalogue, including Apollo seated as hypothesis only. Confirm private original archive RLS separately. Do not mark live checklist complete until verified.

Saved profile only uses existing response fields. Historical context and specialist fields may be absent; optional request instructions do not guarantee the deployed model emits them. Legacy unknown currency is not inferred. Seller inventory edits intentionally excluded pending permission and listing contract review. Print action is a basic individual label, not the thermal multi-label layout.

Save does not wait for optional market research or cutouts: the original pair is saved first. If market research is already running, its completed result may be attached afterwards through the existing profile update path; no new valuation is triggered by Save. Individual saved item links are provided on success.

## Collector-friendly review and measurements
Identity, original/prepared photographs and an estimated value are visible first. Arrow disclosures hold estimate breakdowns, evidence, specifications and other possible matches. Photo engine diagnostics are under Photograph options → Processing details, not in photo captions. Collection value explanations and missing-currency repair links are also expandable.

The review offers weight in grams, widest diameter in millimetres and optional visible clues. Positive decimals with a point or comma are accepted; blank means unknown. Submitting performs a new request to the existing SWISH identification endpoint using the original pair and measured attributes. Notes are hypotheses, not established facts. No new backend or AI service is introduced.

Refining a saved coin preserves source_scan and media, saves measurements and the revised candidate, retains previous market evidence under previousValuation, and clears the old estimate from cabinet totals. Request a fresh estimate for the new match; no guarantee of improved certainty. A failed refinement does not write a new profile. Manual collector estimates remain explicitly labelled as collector input.

Run node --test scripts/test/coin-review.test.mjs scripts/test/coin-profile.test.mjs scripts/test/coin-result-presentation.test.mjs scripts/test/collection-summary.test.mjs scripts/test/collection-cache-valuation.test.mjs scripts/test/collector-experience.test.mjs scripts/test/scan-regression.test.mjs. These tests were added/updated but not executed in this editing environment. Live backend and phone verification remain pending.
