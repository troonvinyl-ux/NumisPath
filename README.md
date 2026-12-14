# NumisPath — SWISH Coins

NumisPath is a coin-only frontend of the authoritative SWISH Web V2 application, not a separate account or backend platform.

## Non-negotiable integration contract

- Existing production OnSpace Cloud: https://iwgaqieyoahmcjfziwga.backend.onspace.ai (SWISH main).
- Authoritative web frontend: https://github.com/troonvinyl-ux/SwishWeb-v2
- Authoritative mobile/backend source: https://github.com/troonvinyl-ux/SWISH
- Reviewed web source revision is pinned in `config/swish-web-source.json`.
- Reuse the existing SWISH authentication provider, session storage/refresh, tenant resolution, canonical inventory reader, membership verification, backend request governor and Edge Function client. Do not independently implement these in NumisPath.
- Keep the canonical `coins` module fixed, preserve backend authorisation/RLS, and use the existing eBay account bindings, listings, photos and collection records. Never provision or deploy a new database, Supabase migrations, Edge Functions, auth or payment backend for this frontend.
- Only frontend branding, navigation, coin-only entry points and presentation may be adapted here. Backend corrections belong to authoritative SWISH source and require separately reviewed deployment.

## Running the actual frontend

`npm run dev`, `npm run build`, and direct `vite` / `vite build` use the same pinned coin-only SWISH source profile via `scripts/build-numispath.mjs`. Direct Vite prepares the generated source in `.numispath-source/`; it must never silently fall back to the old prototype. A failed source fetch blocks the build.

The archived prototype is available only through `npm run dev:prototype` or `npm run build:prototype` for design reference. Do not publish it as NumisPath.

The generated frontend publishes `/numispath-source.json` with its source revision and the NumisPath build revision. Check that file on the published host to distinguish the current build from stale OnSpace output. It contains no secret or user data.

## Release acceptance

GitHub checks validate source preparation, shared client integrity and compilation. A green build is not proof of a working live account. Verify a real existing SWISH account on the published origin, tenant and coin module access, inventory counts and record IDs matching SWISH Web V2, refresh/session persistence, and existing eBay binding. Do not import existing coins again. Do not change production auth allowlists, CORS or eBay callbacks without separately reviewing the existing backend configuration.

OnSpace must publish the actual coin-only build; only approved domains and existing backend public configuration should be used. Live authenticated acceptance and domain deployment must be independently confirmed.
