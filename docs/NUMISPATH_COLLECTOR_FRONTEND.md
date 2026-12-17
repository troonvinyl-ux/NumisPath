# NumisPath collector website integration — 17 December 2026

This is the web counterpart to the SWISH main source contract supplied in
`docs/production/NUMISPATH_FREE_COLLECTOR_INTEGRATION.md`. That contract reports
the additive collector migrations were applied, with the new account capacity set
to 250 and 15 read-only assertion groups passing. It does not report a verified
signup, deployed Edge revision, or successful collector coin save.

## Website implementation

- The public /register form invokes shared Auth with
  `registration_source: 'numispath', application: 'NumisPath'`. Email
  verification is required; it never claims a signup session is a confirmed
  account. PIN fallback, resend, login, PKCE callback and recovery are wired.
- Verified users request `swish_numis_collector_account()`, validate the server
  result, then activate the existing coins module using `swish_open_module`.
  Existing member responses retain the established membership/subscriber path.
  The server, not browser metadata or a feature flag, establishes entitlement.
- Collector inventory is read from existing tenant-scoped items under RLS.
  Saves use one stable capture ID, quantity one, hold disposition, verified
  original byte archives and existing public presentations. A failed identify
  can still be recorded without an additional AI request.
- Paid selling, premium checkout, import commit and account deletion are not
  enabled by this change. The £6.99 price remains a proposed future add-on.
- Existing capture camera, Pixel Hoover, Trace Path, original mask algorithms,
  black display canvas and generated paid-seller routes are not replaced.
  In the generated pinned SWISH release, the existing NumisPath collector
  portal is namespaced and reuses the release's existing Supabase singleton.
  Only the release profile requests PKCE; the upstream SWISH Web repository
  is unmodified. Original photo links for existing seller records keep their
  previous persistence path; collector-only immutable files use the existing
  archive and content-hashed public image paths.

## Verification and release checks

Local: the five tests in scripts/test/collector-registration.test.mjs passed,
and both generated-build scripts passed Node syntax checks. Full dependency
installation, typecheck, generated build, and real cloud signup must still
be confirmed by CI and live acceptance; source and mocked checks are not
production proof. The public site was observed serving the old disabled
registration button before the commit.

Operator actions still required, without replacing any existing SWISH settings:

1. In the existing shared OnSpace Auth configuration, preserve Site URL and
   all existing redirects/providers. Append the exact approved production URLs:
   https://numispath.com, https://www.numispath.com,
   https://numispath.com/auth/callback, https://www.numispath.com/auth/callback,
   https://numispath.com/auth/recovery, https://www.numispath.com/auth/recovery.
   Confirm public signup and email confirmation are enabled, and verify
   that the SPA serves both callback paths on the same host used for signup.
2. Confirm the essential shared identification/valuation Edge authorization
   revision was deployed. Do not deploy unrelated eBay or photo-engine changes.
3. Publish the current NumisPath frontend from main using the existing
   OnSpace project. If the platform doesn't auto-deploy GitHub changes,
   sync/pull the new commit rather than generating another AI prompt.
4. Verify a new email inbox, login, server readback, 0/250 capacity, two-face
   identify, value, save, refresh, logout and second login. Test the real
   250/251 boundary, second-account isolation, password recovery and existing
   paid/subscriber regressions before public launch is declared complete.

The existing item-images bucket has public photo URLs. Private original
archives and collection records are scoped; do not promise confidential
public image copies. The legal and support operator review is pending.
