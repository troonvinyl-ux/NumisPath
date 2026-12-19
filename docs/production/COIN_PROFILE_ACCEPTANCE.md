# Coin profile upgrade — acceptance gate

This branch adds an additive profile in existing items.attributes._numispath_profile; source_scan holds original candidate and raw identification, media is unchanged. No schema, camera, scanner, background removal, authentication or Edge deployment changes.

## Automated fixtures
Run node --test scripts/test/coin-profile.test.mjs. Fixtures exercise six coin classes, JSON round-trip, unknown currency, catalogue mismatch and collector corrections. They are synthetic data, not live coin identifications.

## Production acceptance (not yet verified)
Using an authorised collector, capture both faces of a 50p, Roman antoninianus, British hammered silver, Islamic hammered, non-Latin and unidentified coin. Save, reload, logout/login and open from another device. Verify original and prepared images, all returned fields, market evidence/date and currencies, correction/refinement provenance, no paid request on reopen, no whole collection fetch, and unchanged scanner timing. Check Gordian III conflicting candidates against observed reverse legend and catalogue, including Apollo seated as hypothesis only. Confirm private original archive RLS separately. Do not mark live checklist complete until verified.

Saved profile only uses existing response fields. Historical context and specialist fields may be absent; optional request instructions do not guarantee the deployed model emits them. Legacy unknown currency is not inferred. Seller inventory edits intentionally excluded pending permission and listing contract review. Print action is a basic individual label, not the thermal multi-label layout.

If a market request is already running at Save, wait for its result so a displayed valuation cannot be lost during a save. No new valuation is triggered by the save. Individual saved item links are provided on success.
