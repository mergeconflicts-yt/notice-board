# Hosted setup — Fridge Board

What has actually been configured outside this repo, and what is still open.
Repeat per hosted project (`Fridge-Board-dev` first, then the prod twin).

> **⚠ DECISION 2026-09-28 — SINGLE PROJECT FOR NOW (all agents read this).**
> `Fridge-Board-dev` is the ONLY backend: dev testing AND early prod use
> share it. No prod twin exists. Consequences:
> - **Migration freeze in effect since the first push (2026-09-28):** only
>   ADD new migrations, NEVER edit the 12 pushed ones, NEVER `db reset`
>   or wipe hosted — it would destroy early-prod data.
> - Test data mixes with real data: use clearly-marked test boards/users
>   and delete them after; posts self-expire via purge anyway.
> - No PITR/backups on free: take a manual dump (`supabase db dump --db-url
>   …`) before any risky change.
> - Endgame TBD: **(A)** promote this project (org → Pro + PITR, spin up a
>   fresh free dev later — no data migration) or **(B)** throwaway + twin
>   (early users start over). Current lean: **A**. Do NOT create the twin
>   or re-point EAS Production vars without an explicit new decision.

## Hosting checklist

- [x] `Fridge-Board-dev` created — Data API on, auto-expose off, auto-RLS on.
- [x] Vault `invite`, `functions_url`, `job_secret` created.
- [x] GitHub env `SUPABASE-Dev` + scoped `SUPABASE_ACCESS_TOKEN` (8 permissions, see below).
  (Renamed from `notice-dev` 2026-09-28 — secrets already lived in
  `SUPABASE-Dev`, so `deploy.yml` was switched to
  `[SUPABASE-Dev, SUPABASE-prod]` instead of re-entering everything.)
- [x] Redirect `fridgeboard://auth` added (remove old `noticeboard://`).
- [x] Rename to Fridge Board — `fridgeboard://`, `com.fridgeboard.app`.
- [x] Local verify: reset + 487 pgTAP + lint + tsc + 33 unit pass, patch applied.
  CI `check` + `database` green on main 2026-09-28 after the JSR pin fix (see CI fix note).
- [x] Auth rate limits applied 2026-10-02 (dashboard): emails 30/h, SMS 30/h, refreshes 150/5min (=1800/h), verifications 30/5min (=360/h), anonymous 30/h/IP, sign-ups+sign-ins 30/5min (=360/h), Web3 30/5min — matching `supabase/config.toml`. Anonymous sign-ins ON + manual linking ON confirmed.
- [x] SMTP via Resend (key + subdomain + sender + 1s interval) + `{{ .Token }}` in 3 templates mirrored + Confirm email ON verified 2026-09-28.
- [x] Turnstile CAPTCHA (Managed, pre-clearance OFF, `fridge-board.kranehx.com`) set up 2026-09-28, then STOOD DOWN 2026-10-07: bot protection is OFF in Supabase (unsolvable WKWebView challenges, 0 solves — see CAPTCHA section below), and the EAS prod `EXPO_PUBLIC_TURNSTILE_SITE_KEY` must be REMOVED before the next production build. A present-but-unsolvable key hard-blocks email sign-in (`captchaNeeded` gates Send in `src/components/EmailCode.tsx`); without a key the app signs in without a captcha by design.
- [x] Google OAuth: Web ID/secret + callback in Supabase; iOS + Android clients created (EAS SHA-1) — free, no Apple account needed (2026-09-28).
- [ ] Apple (Services ID + `.p8`) — DEFERRED: no Apple Developer account. Blocks link-site `APPLE_TEAM_ID`/`APP_STORE_ID` too. The Apple buttons and `ios.usesAppleSignIn` were removed from the release (Welcome/Profile/app.json), and Google is now release-gated off iOS (`src/lib/authProviders.ts`); iOS ships email + guest, while Android retains Google + email + guest. Re-enable Google on iOS only together with Apple login. Watch App Store Guideline 4.8 (do not advertise a third-party login on iOS unless Apple login is also offered).
- [x] Run Deploy workflow → `SUPABASE-Dev` green 2026-09-28 (12 migrations, 4 functions, `JOB_SECRET`, lint, verify posture all pass).
- [x] CI manual-only (2026-09-28): `ci.yml` is `workflow_dispatch` — nothing runs on push/merge/PR; dispatch `check` + `database` from Actions only when needed.
- [ ] Link site — PARTIAL: Cloudflare serves `website/` directly, so the invite fallback is merged into it (`website/j.html`, `website/_redirects` `/j/* → /j.html`, and link-scoped rules in `website/_headers`). Still pending Apple IDs: `.well-known/apple-app-site-association` + `.well-known/assetlinks.json` (run `web/build.mjs` and copy `.well-known/*` in once `APPLE_TEAM_ID`/`ANDROID_SHA256`/`APP_STORE_ID` exist). Interim `EXPO_PUBLIC_INVITE_BASE_URL=https://fridge-board.kranehx.com`. `web/vercel.json` is the ignored historical equivalent.
- [x] EAS project linked (`@mergeconflictss-team/fridge-board`) + prod env set (2026-09-28; Turnstile site key removed 2026-10-07, leaving 3 vars); still to do: `eas build --profile production` → real-device tests.
- [ ] Check `http_failures()` the next day.
- [ ] Prod twin — DEFERRED by the 2026-09-28 single-project decision (see top).
  When revived: repeat all for the prod project + PITR + advisors + rate limits.
  Billing (checked 2026-09-28): 2 active free projects per user (paused
  don't count) — exactly dev+prod twins. But no mixing free+paid in one
  org, and prod needs Pro (backups; PITR is a $100/mo per-project add-on).
  So: dev stays in the free org; prod goes in a separate Pro org (free
  quota survives as 2 projects in a free org). Free projects pause after
  1 week of inactivity — restore from dashboard; keep dev alive by using
  it. Free caps per project (500MB DB, 1GB storage, 50K MAU, 5GB egress)
  are plenty for dev/family scale.
- [ ] Store listings: privacy URL, App Privacy/Data safety, own `com.fridgeboard.app`.

## Hosted Supabase project — DONE

- Project created: **Fridge-Board-dev** (no prod project yet).
- Project-creation toggles: Data API **on**, auto-expose new tables **off**
  (matches `auto_expose_new_tables = false`), automatic RLS **on**.
- Accepted notice: anonymous users sign in under the `authenticated` role.
  Safe here — guests start with zero memberships, table writes are revoked
  for both roles, reads are membership-scoped, every RPC re-checks membership.

## Vault secrets — DONE

SQL Editor, run as `postgres`:

```sql
select vault.create_secret('<invite-key-hex>', 'invite');
select vault.create_secret('https://<ref>.functions.supabase.co', 'functions_url');
select vault.create_secret('<job-secret-hex>', 'job_secret');
```

Verified: `select name from vault.secrets …` returns all three.
`<job-secret-hex>` is saved as the GitHub `JOB_SECRET` — the two must match
exactly or every nightly job 403s (deploy.yml compares them first).
Rotating (done 2026-09-28 after a mismatch — even one trailing newline
counts): `openssl rand -hex 32` locally, then SQL Editor as `postgres`
`select vault.update_secret(id, '<hex>') from vault.secrets where
name = 'job_secret';` AND paste the same hex into the GitHub `JOB_SECRET`
(env `SUPABASE-Dev`). Never reuse screen output from `decrypted_secrets`
as the source — regenerate clean on both ends.

## GitHub — DONE

- Environment `SUPABASE-Dev` holds `SUPABASE_PROJECT_REF`,
  `SUPABASE_DB_PASSWORD`, `SUPABASE_DB_URL` (session-pooler `:6543` URL with
  the real password — runners have no IPv6, so `db.<ref>` is unreachable),
  and `JOB_SECRET`. (Prod twin will be `SUPABASE-prod`.)
  `SUPABASE_DB_URL` keeps its `?pgbouncer=true` suffix (pooler hint for the
  CLI); deploy strips it (`${SUPABASE_DB_URL%%\?*}`) for `psql` calls only —
  libpq rejects unknown URI query params.
- Shared repo secret `SUPABASE_ACCESS_TOKEN`: scoped PAT (1-yr expiry —
  only used for manual deploys, so a short expiry just breaks deploys later;
  longest offered), scoped to this one project. Classic full-access token
  avoided on purpose — a leak would touch every project on the account.
  Tokens are immutable: permissions can't be edited after creation, so scope
  changes mean creating a new token, pasting it over the repo secret, and
  revoking the old one (done 2026-09-28 for `api_gateway_keys_read`).
  Granted (everything else None):

  | Permission | Access | Why the deploy needs it |
  |---|---|---|
  | Project Settings | Read | was for `supabase link` — link step removed 2026-09-28 (CLI status-endpoint bug, supabase/cli#3705/#6392); deploy now uses `--db-url` / `--project-ref`, scope kept harmlessly |
  | Migrations | Read & Write | `db push` applies migration history |
  | Database | Read | remote lint + verify-step schema reads (writes go via migrations/`SUPABASE_DB_URL`, not the token) |
  | Auth Config | Read | verify step reads captcha/confirmations/allowlist/SMTP |
  | Edge Functions | Read & Write | deploys the 4 functions |
 | Edge Function Secrets | Read & Write | sets `JOB_SECRET` on the functions |
 | Storage | Read | verify step checks both buckets are private |
 | API Gateway Keys | Read | `supabase link` fetches the project's API keys (added 2026-09-28 — Link step failed without it: `Missing required permission(s): api_gateway_keys_read`) |

## Deploy workflow — link-free (2026-09-28)

- `deploy.yml` has NO `supabase link` step on purpose. `link` queries a
  project-status endpoint that scoped tokens can't reach (`Your account does
  not have the necessary privileges`), even when the same token returns 200
  via direct API calls and local `curl` — known CLI bug
  (supabase/cli#3705, #6392; fails identically locally, so never a GitHub
  secrets problem).
- Instead: DB steps (`push` dry-run + real, remote `lint`) use
  `supabase … --db-url "$SUPABASE_DB_URL"` (straight Postgres, no Management
  API); function steps (`functions deploy`, `secrets set`) pass
  `--project-ref` explicitly. Prereqs + verify were already pure `psql` +
  `curl` and are untouched.
- `psql` calls strip the pooler suffix (`DB_URL="${SUPABASE_DB_URL%%\?*}"`)
  — libpq rejects `?pgbouncer=true`; port 6543 still routes via the pooler.
  The CLI tolerates the suffix, so the secret keeps it.
- Pair debugging (all local, never in CI/chat): token must start `sbp_…`
  (avatar → Access Tokens; `sb_publishable_/sb_secret_/eyJ…` are project
  keys and always 401 against `api.supabase.com`). Probe:
  `GET /v1/projects/<ref>` → 200 pair OK / 401 bad value (check length
  `echo -n … | wc -c`, re-export same shell) / 403-privileges wrong ref or
  account role; `GET …/api-keys` exercises the Link-time permission;
  `GET …/config/auth` exercises the verify step. Local 200s + GitHub red =
  GitHub secrets differ from the terminal — overwrite and dispatch FRESH
  (Actions → Deploy database → Run workflow → env), never Re-run.
  Always dispatch fresh after secret/workflow changes so run number,
  file, and secret versions are unambiguous.

## Auth dashboard — PARTIAL (emails + captcha + Google done; Apple deferred)

Done 2026-09-28 (with reasons):
- Redirect allowlist contains `fridgeboard://auth` (was `noticeboard://`
  before the rename — confirm the old entry is gone).
  Reason: app's PKCE redirect for identity linking; without it OAuth/linking
  can't complete.
- Anonymous sign-ins ON + manual linking ON confirmed (`Authentication →
  Providers → Anonymous`, `Authentication → Settings → Sign In/Up`).
  Reason: guest mode IS `signInAnonymously()` (no local-only data — boards
  are shared so they must live on the server); Profile → Save your account
  uses `linkIdentity()` to attach Apple/Google/email to the same guest
  `user.id` so boards are kept. OFF = guest flow + saving both break.
  Rate limits: discussed but explicitly NOT applied this round (see note).
- Resend: API key created; subdomain linked via Cloudflare DNS (TXT/MX
  `DNS only`, not proxied, until Verified).
  Reason: hosted Supabase has no working built-in sender (a couple of
  emails/hour); the 6-digit-code flow sends one email per sign-in.
- SMTP: `Authentication → Emails → Enable custom SMTP: ON`,
  host `smtp.resend.com`, port `587`, user `resend`, pass = Resend API key
  (`re_…`, never in repo); sender email `noreply@<verified-subdomain>`
  (must be the verified subdomain or Resend 403s), sender name
  `Fridge Board` (shows as `Fridge Board <…>` in inbox).
- Minimum interval per user: `1s` (matches `supabase/config.toml`
  `max_frequency = "1s"`).
  Reason: the app throttles Resend itself (30s cooldown); this dashboard
  value must not block it — the `30/hour` project rate limit is the real
  abuse guard.
- Confirm email: ON verified (`mailer_autoconfirm` must be false — deploy
  verify checks it). Custom `smtp_host` set (verify checks that too).
- Email templates mirrored into the dashboard, all carrying `{{ .Token }}`
  (app only accepts the 6-digit code, not the magic-link URL): Magic Link
  (`Your Fridge Board sign-in code` ← `supabase/templates/magic_link.html`),
  Confirm signup (`Your Fridge Board code` ← `confirmation.html`),
  Change Email (`Confirm your new email` ← `email_change.html`).
  (`otp_length = 6`, `otp_expiry = 600`.)
- CAPTCHA: Turnstile widget exists (Managed→Non-interactive both tried) with
  secret in Bot Protection, BUT bot protection is currently OFF in Supabase
  (2026-10-04): WKWebView issues challenges that never solve (0 solves across
  all attempts — the WebView can't complete the proof-of-work), blocking all
  guest/email signup on-device. Abuse cover meanwhile: 30/hour/IP anonymous
  + signup limits, 30/hour email cap, app 30s resend cooldown. BEFORE the
  next production build: remove `EXPO_PUBLIC_TURNSTILE_SITE_KEY` from EAS
  env so the app skips the dead widget entirely (it self-skips without a
  key). Revisit only with a natively-verifiable captcha.
  Widget decisions: mode **Managed** (invisible for most, challenge only
  high-risk traffic — fits the 320×90 WebView in
  `src/components/Turnstile.tsx`; Non-interactive would spinner every
  sign-in, Invisible gives no visible cue on failure); **pre-clearance OFF**
  (only mints one-time `captchaToken`s for Supabase auth — the cookie never
  leaves the WebView, buys nothing for WAF); hostnames:
  `fridge-board.kranehx.com` (had to create the `fridge-board` CNAME in
  Cloudflare DNS first — the hostname picker only lists existing DNS names).
- Google: `Authentication → Providers → Google → Enabled` with Web
  Client ID + secret. Consent screen: Branding `Fridge Board` + support
  email, Audience External + self as test user, scopes profile/email only.
  Callback registered in Google Cloud:
  `https://sdnedarmmvcgnkergxri.supabase.co/auth/v1/callback`
  (project ref from `EXPO_PUBLIC_SUPABASE_URL`). Native clients also
  created: Android (package `com.fridgeboard.app` + EAS production SHA-1
  from `npx eas-cli credentials` → Android → production keystore; add
  Play's SHA-1 as a second client after Play signing) + iOS (bundle id
  `com.fridgeboard.app`). Reason: Google OAuth is free (unlike Apple);
  v1 app flow uses the Web client via browser OAuth — native clients are
  ready for later native sheets + Play integrity.
- Site URL: set to `https://fridge-board.kranehx.com` 2026-09-28 (was
  `localhost:3000`; interim — final confirm once the link files land).
  Same origin as `EXPO_PUBLIC_INVITE_BASE_URL` and the Turnstile `baseUrl`
  (`src/components/Turnstile.tsx:51`) — all three must match; captcha
  validates the widget allowlist even before link files exist.

Open:
- **Apple**: Services ID + `.p8` — DEFERRED, needs paid Apple Developer
  account. Without it "Continue with Apple" opens a provider error page
  (acceptable for now; Google + email + guest cover testing).
- **Rate limits**: applied 2026-10-02 (dashboard shows per-hour where
  applicable): emails/hour `30` (`email_sent`), SMS/hour `30`, token
  refreshes `1800` (=150/5min), token verifications `360` (=30/5min),
  anonymous/hour/IP `30`, sign-ups+sign-ins `360` (=30/5min), Web3
  `360` (=30/5min) — matching `supabase/config.toml:200-215`. Public
  registration is unblocked on this front. Reason for 30/h email +
  30/5min verify: every code sign-in sends one email; too low 429s
  resend/verify on real phones. Revisit `email_sent` with volume.

## EAS — LINKED, env set, build not done (2026-09-28)

- Project linked via `npx eas-cli init` (note: newer CLI has no `link`
  subcommand — `init` → "Link to existing project?" is the path).
  Dashboard project `@mergeconflictss-team/fridge-board`,
  ID `8b5574fa-2fe2-4c77-bdd3-b1850938965c` (in `app.json`
  `extra.eas.projectId`). Reason for linking: `eas build/credentials/env`
  need a cloud project record; unlinked = dashboard env vars have nowhere
  to attach and CLI doesn't know what to build.
- Why EAS at all: the app IS Expo (`expo-router`, `app.json`,
  `app.config.ts`, `eas.json`); prod binaries (IPA/AAB, signing, OTA,
  per-profile env, `associatedDomains`/intent filters from
  `app.config.ts:40-53`, native Apple/Google auth) only exist in real
  builds — never Expo Go. No local `ios/`/`android/` dirs (CNG), so EAS
  is the supported path (`prod-checklist.md §4`, `AGENTS.md`).
- Prod env (all **plaintext** — `EXPO_PUBLIC_*` ships in the client bundle
  by design; `sensitive`/`secret` would trip the fail-fast check in
  `app.config.ts:22-32`. Real secrets — service-role key, Turnstile
  secret, `SUPABASE_ACCESS_TOKEN` — never go here):
  `EXPO_PUBLIC_SUPABASE_URL=https://sdnedarmmvcgnkergxri.supabase.co`,
  `EXPO_PUBLIC_SUPABASE_ANON_KEY` set (anon public key — RLS protects
  data),   `EXPO_PUBLIC_INVITE_BASE_URL=https://fridge-board.kranehx.com`
  (interim, see below).
  `EXPO_PUBLIC_TURNSTILE_SITE_KEY` REMOVED (see CAPTCHA above — a present key
  would hard-block email sign-in while the widget cannot solve; the secret
  stays in Supabase Bot Protection only). Verified via `npx eas-cli env:list --environment production`.
- Still to do: `eas build --profile production` → real-device tests
  (guest, Google, email codes, Turnstile, custom-scheme invites
  `fridgeboard://j/<token>` + code paste — `https://` auto-open waits
  for link files).
- Build fix 2026-09-28: EAS runs plain `npm ci` (no flags), which fails on
  Expo 57 peer conflicts (`Missing: … from lock file`) while CI passes
  because it passes `--legacy-peer-deps` explicitly. Repo root `.npmrc`
  now pins `legacy-peer-deps=true` so EAS resolves like CI/local
  (`prod-checklist.md` already mandates the flag).

## Link site / domain decision — DEFERRED (no Apple account)

- Decision 2026-09-28: park the link-site file deploy until the paid Apple
  account exists. Reason: `web/build.mjs` requires `APPLE_TEAM_ID` +
  `ANDROID_SHA256` + `APP_STORE_ID` and exits 1 if any is missing (by
  design, so placeholder IDs never ship). Two of three need Apple
  (Team ID from Membership, numeric App Store ID from App Store Connect).
- Decision: NO Vercel needed. `web/public/` is pure static files — serve
  from the existing Cloudflare host instead. When Apple IDs exist: run
  `APPLE_TEAM_ID=… ANDROID_SHA256=… APP_STORE_ID=… node web/build.mjs`,
  add `web/public/_headers` (both `.well-known/*` as `application/json`,
  plus `X-Robots-Tag: noindex, nofollow` + `Referrer-Policy: no-referrer`)
  and `web/public/_redirects` (`/j/* /j.html 200` — the Vercel equivalents
  in `web/vercel.json`), deploy as a separate Pages project on the
  subdomain (don't merge into the apex — `/.well-known` would clash).
- Decision: use subdomain `fridge-board.kranehx.com` (not apex
  `kranehx.com`) as the Fridge Board origin for invite base + Site URL +
  Turnstile domain. Reason: keeps board links/universal links/Turnstile
  scoped to one host; the apex hosts other things.
- Verified live 2026-09-28: `https://fridge-board.kranehx.com/` serves the
  marketing site (`website/`), but still branded **Notice Board** (rename
  to Fridge Board pending) and `/.well-known/apple-app-site-association`
  + `/j/test-token` both 404 (expected — Apple IDs missing).
  `privacy.html` serves the old Notice Board copy (needs sync with
  `web/build.mjs` legal text later).
- Interim (works now): Turnstile + Site URL + invite base all point at
  `https://fridge-board.kranehx.com` even though link files aren't there —
  captcha only checks the widget allowlist, and custom-scheme invites +
  code paste cover testing until `https://` auto-open lands (needs a fresh
  EAS build after, since `app.config.ts` bakes the host into
  `applinks:`/intent filters).

## Backend shape (what the deploy pushes)

- Hosted history records the first 12 migrations (`20260925…00_init` →
  `…11_vintage_fridge_colors`); the repo now also carries `…12_vintage_pastels`,
  `…13–15_keep_cycle*`, `…16_storage_abuse_limits` (avatar write policies
  dropped, 256 MB/account photo cap) and `…17_service_cleanup_accounts`
  (service-only `cleanup_anonymous_user`), plus unpushed
  `…18_storage_project_quota` (768 MB/project photo ceiling with a serialized
  issuance check). Repo = 19 migrations; pending deploy via the Deploy
  workflow, which pushes all additive migrations before redeploying the
  functions (so the RPC exists before `cleanup-users` calls it).
- 4 Edge Functions: `delete-account` (`verify_jwt = true`, admin deletes the
  auth user), `upload-photo` (`verify_jwt = true`, sole writer of
  `board-photos` bytes), `purge` + `cleanup-users` (`verify_jwt = false`,
  self-auth via Vault `job_secret` vs `JOB_SECRET` bearer).
- Cron (created by migrations, inert until Vault secrets exist):
  `expire-items`, `purge-nightly`, `cleanup-users-nightly`,
  `cleanup-upload-intents`. Health: `public.job_failures()`,
  `public.http_failures()` (service-role only).
- Buckets `board-photos` + `avatars` are private; no direct client uploads.

## CI fix — Edge Function JSR pin (2026-09-28; repo code, not hosted config)

- First CI run on main failed at `deno check
  supabase/functions/*/index.ts`: the 4 functions imported floating
  `jsr:@supabase/supabase-js@2`, which resolved to 2.117.2 while the npm
  lockfile pins 2.116.0 — with no `deno.json`, Deno runs
  bring-your-own-node-modules mode and couldn't find
  `npm:@supabase/realtime-js@2.117.2`. Not caused by the env rename; any
  merge would have hit it once JSR published 2.117.2 (local verify never
  ran this step — Deno wasn't installed locally).
- Fix: pinned all 4 functions to `jsr:@supabase/supabase-js@2.116.0`
  (matches `package.json` `^2.116.0` + lockfile — deterministic from now).
  This unmasked 3× TS7006 implicit-any in `purge` (`rpc()` without
  generated types returns untyped data): added `StaleItem = { id: string;
  photo_path: string | null }`, matching `expired_for_purge → setof items`
  (`20260925000005_jobs.sql:39`); runtime identical (compile-time cast).
- Verified: `deno check` (exact CI command) + `tsc` + `expo lint` + local
  `db reset` + 487 pgTAP + 33 unit + `db lint` green; CI green after push.

## App identity (post-rename)

- Name **Fridge Board**, slug `fridge-board`, scheme `fridgeboard://`
  (`fridgeboard://auth` OAuth, `fridgeboard://j/<token>` invites).
- iOS bundle id + Android package: `com.fridgeboard.app`.
- Share/email copy, `supabase/config.toml` subjects + redirect comments,
  website + link site, docs, and deploy.yml's allowlist check all renamed.
  Migration header comments still say "Notice Board" (history, untouched).
- `package-lock.json` still says `notice-board` until the next install.

## RevenueCat — code shipped, console setup pending (2026-12-09)

The server half is in the repo: `supabase/functions/revenuecat-webhook` verifies
the delivery and writes `user_entitlements`; `deno check`, the pgTAP suite and a
local end-to-end run pass (purchase, duplicate, refund, bundle, sandbox grant
with recorded environment, transfer).
`scripts/test-revenuecat-webhook.sh` repeats that local run against the edge
runtime (see the header of the script for the two commands).

Still to do in the RevenueCat dashboard and stores, in order:

1. Create the project and both platform apps; import the non-consumable
   products `com.fridgeboard.star_chart`, `.kitchen`, `.cute`, `.diwali`,
   `.christmas`, `.new_year`, `.football` and the bundle `.collection`.
   **Confirm every product is a non-consumable (one-time purchase) on both
   App Store Connect and Google Play Console** — Play defaults/handles
   consumables differently and consumables can be repurchased/refunded on
   different rules than our per-product grants expect.
2. Put each product id on its `pack_catalog.store_product_id` row in the hosted
   catalogue (admin script — never `db push`).
3. Set `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY` and
   `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY` for the EAS `production` profile;
   build a development client (Expo Go cannot purchase).
4. Add a webhook integration pointing at
   `https://<ref>.supabase.co/functions/v1/revenuecat-webhook`, filtered to the
   events the function handles (`INITIAL_PURCHASE`, `NON_RENEWING_PURCHASE`,
   `RENEWAL`, `UNCANCELLATION`, `REFUND_REVERSED`, `CANCELLATION`,
   `EXPIRATION`, `TRANSFER`, `TEST`).
5. Set the same bearer token in the dashboard and in GitHub as
   `REVENUECAT_WEBHOOK_SECRET` (or enable HMAC signing and set
   `REVENUECAT_WEBHOOK_SIGNING_SECRET`). The function answers 401 until one is
   configured on the project. The dashboard **Authorization header value must
   be exactly `Bearer <REVENUECAT_WEBHOOK_SECRET>`** (literal `Bearer`, one
   space, then the secret value — no angle brackets or extra quotes). Also add
   the RevenueCat secret REST API key (`sk_…`) as GitHub secret
   `REVENUECAT_SECRET_API_KEY`; the `sync-purchases` and `delete-account`
   functions use it (sync fails closed; delete-account logs/skips if missing).
6. Set RevenueCat **Project settings → General → Handling multiple app user
   IDs → Transferring purchases seen on multiple App User IDs** to
   **Transfer to new App User ID** (the default). That matches our
   `TRANSFER` → `store_transfer` behavior and is required for guests who buy
   before saving an account and then Restore on the same store account. Leave
   "Keep with original App User ID" off for this app (it errors on
   `receipt_already_in_use` and breaks guest/account-switch recovery).
7. Run `deploy.yml` (it deploys the function and sets the secret), then send a
   TEST delivery from the RevenueCat dashboard (it is acknowledged, changes
   nothing). A sandbox/TestFlight/App Review purchase grants the pack and marks
   the entitlement row `environment = 'SANDBOX'`; production purchases record
   `environment = 'PRODUCTION'`. See the 2026-12-15 sandbox note below.

`store_events` keeps every processed event id for idempotency/audit; it can be
pruned periodically, but it is tiny (one row per delivery). The event id is
written only after the entitlement write succeeds, so a crash between the two
steps cannot make the retry look like a duplicate and lose the purchase.

Guests can buy packs: anonymous profiles have a stable user id, and saving the
account keeps that same id so purchases carry over. `store_apply` and
`store_transfer` no longer reject anonymous accounts (App Store 5.1.1).

## Security hardening — 2026-12-10

Migration `20261210000029_security_hardening.sql` (add-only) closes five
findings from the December review:

- **Paper author check.** `post_item_with_paper` can no longer rewrite
  `paper_style`/`version` on another member's item id; only the author may set
  a paper, and a retry no longer bumps the version again.
- **Guest photo storage.** Anonymous accounts now have a 64 MiB personal photo
  cap (identified accounts keep 256 MiB) and share a 512 MiB project budget,
  leaving 256 MiB of the 768 MiB photo quota reserved for identified accounts.
  Photo-intent rows also survive profile deletion (`user_id` becomes NULL), so
  bytes that still exist keep counting instead of a deleted guest resetting
  usage.
- **Sandbox purchases** *(superseded 2026-12-15 — see the sandbox section
  below)*. Originally `revenuecat-webhook` accepted only
  `environment = PRODUCTION`; SANDBOX/TestFlight deliveries got a 200 with
  `ignored: environment:SANDBOX` and no entitlement.
- **Webhook crash window.** The event id is now recorded after the entitlement
  write succeeds, and the SQL helpers are idempotent, so a crash between claim
  and apply makes RevenueCat's retry re-apply instead of counting it as a
  duplicate and losing the purchase.
- **Restore after guest sign-out.** Entitlements are archived in
  `store_entitlement_history` by a `BEFORE DELETE` trigger on `profiles`, and
  `store_transfer` moves archived rows too. A purchase event that arrives after
  the account is gone is archived as well, so Restore can still find it.

Still open / verify in a sandbox: buy on a guest, sign out (which deletes the
guest), sign in on another account and tap Restore. Confirm RevenueCat emits a
TRANSFER (or a fresh purchase) for the new app user id and the intended packs
appear. The SQL side is covered by
`supabase/tests/27_security_hardening.test.sql`; the live store round-trip needs
a development build. Captcha remains off in the hosted project because the
WKWebView Turnstile widget cannot solve on-device (see CAPTCHA above); the
anonymous photo budgets are the storage-abuse cover until a natively
verifiable captcha exists.

## Data security hardening — 2026-12-10

Migration `20261210000030_data_security.sql` (add-only) closes findings 6–10
from the December review (11 was already fixed by the previous migration):

- **Cached board data.** Board snapshots are encrypted at rest with the
  keychain-held session key. Sign-out, account deletion, "start fresh" and an
  account switch delete every per-user cache (board list, snapshots, papers,
  magnets, recent decorations, shop) plus the photo cache. Leaving/deleting a
  board, or losing access to one, clears that board's snapshot, papers,
  magnets, photos and its row in the cached board list.
- **Removed posts.** `items_select` exposes live, unexpired rows only.
  `item_removals` is a content-free tombstone table (also on Realtime) so open
  boards still drop a removed post without regaining its text, title or photo
  path. `list_entries` follows its parent item, and `list_removed_items` only
  returns posts the caller removed; owners see all removed posts because they
  can restore any.
- **Photos.** A `board-photos` signed URL now requires a live item with that
  exact path on the caller's board, and URLs expire in 15 minutes instead of
  24 hours. The app clears a board's downloaded photos on leave/delete/access
  lost. URLs issued before this deploy keep their original 24h expiry —
  Supabase signed URLs cannot be revoked.
- **Pack art.** Direct `pack_art` reads require `status = 'live'`; the shop
  tester path still sees draft art through `get_pack_detail`.
- **Search path.** `store_apply` / `store_transfer` pin
  `set search_path = ''` (done in `20261210000029_security_hardening.sql`).

## Load hardening — 2026-12-10

Migration `20261210000031_load_hardening.sql` (add-only) closes findings 12–17:

- Indexed `items.photo_path` (upload accounting joins and the hourly intent
  sweep) and `list_entries (board_id, position, id)` for stable paging.
- `run_list_lifetime` now writes the item row only when `keep_until` actually
  changes. Pinned lists and lists with unchecked entries no longer emit a
  realtime item event on every tick (and open clients no longer re-read all
  entries).
- `getEntries` pages through `list_entries` in 1,000-row pages, so
  PostgREST's `max_rows = 1000` no longer silently truncates a large board.
  RLS (migration `20261210000030_data_security.sql`) already scopes it to live
  parent items.
- Added caps: **20 members/board** and **500 live items/board**. Joins and new
  posts are checked under a per-board lock; existing members and existing item
  ids stay idempotent at the cap. New error codes: `board_member_limit` and
  the existing `board_full`.
- `get_pack_detail` now evaluates visibility/ownership for the requested pack
  directly instead of building the full shop JSON.
- Added `purge_store_events()` (service role, default 90 days) and the daily
  `purge-store-events` pg_cron job at 04:40.

`supabase/tests/29_load_hardening.test.sql` covers the indexes, list-lifetime
no-op, both caps, and store-event retention.

## Client / Edge load hardening — 2026-12-10

- Board foreground and channel-resubscribe refreshes are now a coalesced delta
  catch-up, not a full board reload. `keepLonger` and `editList` also sync the
  item/entry delta instead of reloading the board.
- `useMyBoards` does one read per mount: the first focus is skipped, later
  focuses refresh, and concurrent/fast duplicate loads are coalesced.
  `BoardSwitcher` uses it lazily (`enabled: visible`), so a hidden sheet no
  longer reads the board list; opening it does one read (plus the existing
  board-meta refresh).
- The nightly purge no longer recursively lists `board-photos`. It calls
  `orphan_photo_paths(cutoff, limit)` (migration
  `20261210000032_orphan_photo_paths.sql`), which reads the Storage metadata
  table, excludes paths referenced by any item, and returns bounded batches.
  Deletes still go through the Storage API. Avatar listing also honours the
  purge deadline.
- `upload-photo` removed the full decode/resize/re-encode fallback. It now
  accepts only the ≤2048px JPEG the client already prepares, validates/strips
  metadata, and does one decode pass to prove the bytes are image data.

## Review follow-ups — 2026-12-10

Migration `20261210000033_store_transfer_timestamp.sql` fixes transfer ordering:
the destination takes `greatest(source event, transfer event)`, so A -> B -> A
does not leave the pack with no owner. A later refund still wins.

Migration `20261210000034_review_gaps.sql`:

- `list_entries_select` now calls one `entry_visible(board_id, item_id)` helper
  (one joined lookup) instead of `is_member` + `item_is_live` per row.
- `restore_item` respects the 500-live-item board cap (`board_full`).
- `get_shop` / `get_pack_detail` no longer treat a **draft free** pack as owned;
  a zero `store_product_id` only counts while the pack is not draft.

Client:

- A `null` board from `getBoard` is treated as access lost (RLS returns an
  empty set, not an error): the board state and every local cache for it are
  cleared, including on a delta catch-up with no changes.
- Board snapshots are written as ~300 KB encrypted chunks plus a small
  manifest, so hex ciphertext cannot hit AsyncStorage's ~2 MB row limit. Boards
  over 4 MB skip the offline snapshot rather than writing a failing row.

Still open: guest-to-guest starvation (authenticated accounts are reserved);
the real fix is a natively verifiable captcha/attestation. The photo-usage sum
under the upload lock still wants a maintained counter row; the per-user cache
encryption still runs AES/hex on the JS thread.

## Sandbox purchases grant — 2026-12-15

App Review and TestFlight purchase in SANDBOX, so the webhook now applies
`PRODUCTION` **and** `SANDBOX` events (other/missing environments are still
acknowledged and ignored). Migration `20261215000042_store_environment.sql`
(add-only) adds `environment` to `user_entitlements` and
`store_entitlement_history`, backfills existing store rows as `PRODUCTION`,
and carries the environment through `store_apply` (new
`p_environment` argument), transfers and profile-deletion archives.

Test grants are now identifiable and can be filtered or expired without
touching production purchases, for example:

```sql
select user_id, pack_id, environment, created_at
from public.user_entitlements
where environment = 'SANDBOX';

-- Expire test grants (production rows are untouched).
update public.user_entitlements
   set revoked_at = now()
 where environment = 'SANDBOX'
   and revoked_at is null;
```

`REVENUECAT_ALLOW_SANDBOX` is no longer used. Do not grant production-only
entitlements by filtering out SANDBOX at read time: App Review must see the
pack unlocked after buying. The local webhook script now verifies a sandbox
purchase grants the pack and records `SANDBOX`.

## Purchase flow hardening — 2026-12-15

- **Webhook recovery.** New `sync-purchases` Edge Function (JWT auth) reads the
  caller's own RevenueCat REST v1 customer record with
  `REVENUECAT_SECRET_API_KEY` and applies active non-subscription purchases
  through `store_apply`. Called after every purchase and Restore so a missed
  webhook delivery is not permanent. Deploy adds it to the Edge Function list
  and sets the GitHub secret of the same name.
- **Identity before purchase.** `configureStore` configures RevenueCat with
  the profile user id, `purchaseProduct` verifies `getAppUserID()` equals the
  user id before charging (fails with `store_identity` instead of buying on an
  anonymous/previous id), and sign-out calls `Purchases.logOut()`.
- **No forced registration.** Guests can buy/restore; migration
  `20261215000043_guest_purchases.sql` drops the anonymous guard from
  `store_apply` / `store_transfer`.
- **Per-board ownership.** Migration `20261215000044_shop_board_ownership.sql`
  adds `p_board_id` to `get_shop` / `get_pack_detail`; `owned` uses
  `board_can_use` for the selected board, so a co-member's pack on another
  board no longer shows Owned/Buy-blocked. `can_access_pack` remains only for
  retired/past visibility.
- **Storefront prices.** Tray and paper-picker CTAs now say "Get pack" with no
  catalogue `price_label`; `priceLabel` was removed from those payloads.
- **Widget privacy.** `clearWidgets()` deletes shared widget photo files and
  is called on forced sign-out and account switches; an in-flight sync can no
  longer repopulate the previous user's snapshot. `Purchases.logOut()` runs on
  every sign-out path.
- **Pack detail waits.** After a purchase the detail screen calls
  `sync-purchases` and polls `get_pack_detail` for up to 30s (same cadence as
  the shop) until the entitlement lands, instead of reloading once.

## Medium review fixes — 2026-12-15

- **Per-product grants.** Migration `20261215000045_store_entitlement_grants.sql`
  adds `store_entitlement_grants`; buying a pack and then the bundle leaves two
  grants, so refunding one product does not revoke the other. `store_transfer`
  moves active grants with the entitlement.
- **Unknown product grants.** `revenuecat-webhook` returns 500 (`unknown_product`
  or `no_packs_granted`) and does not record the event when a grant matches zero
  catalogue packs, so typos/pre-catalogue purchases retry and log instead of
  being acknowledged silently.
- **Family Sharing copy.** Shop/detail copy only mentions Family Sharing on iOS.
  Manual iOS check still required: enable Family Sharing on every non-consumable
  in App Store Connect and verify a sandbox family member receives the pack
  through RevenueCat.
- **Restore polling.** Restore now syncs purchases and polls ownership for up to
  30s before reporting success, and reports "No purchases to restore" when
  nothing lands.
- **Removed-post replay.** Migration `20261215000047_content_guards.sql` makes
  `post_item` reject another member's id, so tombstone ids from `item_removals`
  cannot be replayed to read removed content.
- **Paper validation.** `post_item_with_paper` requires an exact `pack:paper`
  key, rejects values over 128 characters, and `items.paper_style` has a matching
  CHECK constraint.
- **Offline board chunks.** `boardCache` stores each encrypted chunk as a JSON
  string literal and decodes/joins on read, so multi-chunk board snapshots are
  actually readable offline.
- **Ownership failures.** Tray/paper/shop ownership checks no longer cache an
  RPC failure as "not owned"; failed ids are retried next open.
- **Free-pack helper.** Migration `20261215000046_free_pack_helper.sql` adds
  `pack_is_free` and uses it in `board_can_use`, the door functions, and
  `get_shop`/`get_pack_detail`.
- **JPEG guard.** `stripJpegMetadata` rejects a second SOF segment, and
  `upload-photo` sets `jpeg-js` decode limits (`maxResolutionInMP: 5`,
  `maxMemoryUsageInMB: 64`).

## Good-to-have review fixes — 2026-12-15

- **Batched pack access.** Migration
  `20261215000048_batch_access_and_widget_feed.sql` adds
  `board_can_use_many(p_board_id, p_pack_ids)`. The shop poll, tray and paper
  picker now make one RPC instead of one `board_can_use` per pack.
- **Widget feed.** `get_widget_boards()` now starts from the caller's
  `board_members` rows and joins only those boards/items, instead of scanning
  all visible boards/items through RLS.
- **Widget timeline + photos.** Widget snapshots now schedule timeline entries
  at each board's local midnight (up to 31 days) so Today/Tomorrow labels roll
  over overnight. Prepared widget photos are reused before resizing, and any
  resized temp file is deleted after copy.
- **Retired pack papers.** Migration `20261215000049_retired_pack_papers.sql`
  accepts a paper from a retired pack when the board owns/can access it.
- **Edge Function tests.** Pure RevenueCat helpers live in
  `supabase/functions/_shared/revenuecat.ts` and are covered by
  `scripts/unit/revenuecat.test.cjs` (run via `node scripts/run-unit-tests.cjs`).
  `scripts/test-revenuecat-webhook.sh` remains the local end-to-end script.
- **Account deletion.** `delete-account` writes a pending row to
  `revenuecat_pending_deletions` (migration
  `20261215000051_revenuecat_deletion_queue.sql`) **before** deleting the auth
  user, then removes the row only after RevenueCat confirms deletion
  (`DELETE /v1/subscribers/{user.id}` with a 5s timeout; 404 also counts).
  `cleanup-users` does the same for inactive guests and retries due rows
  ordered by `next_attempt_at` with exponential backoff, alerts after 5
  attempts, and a 90s time budget (`MAX_PER_RUN=100`, `MAX_RETRIES_PER_RUN=50`).
  Before retrying RevenueCat, the retry loop checks `auth.admin.getUserById`
  and clears the row instead of deleting RevenueCat data for a still-live
  account. `delete-account` returns HTTP 410 `account_gone` only after the
  gateway-verified JWT's `sub` is checked with `auth.admin.getUserById` and the
  user no longer exists; a revoked session or missing function stays a 401/404
  and is not treated as deletion by `session.deleteAccount` or guest sign-out.
- **Post-review fixes (2026-12-15).** Restore refreshes once after a successful `sync-purchases`
  and only polls when the sync fails; the toast says "Your purchases are up to
  date" when nothing new arrives. `sync-purchases` is rate-limited per user
  (20/hour via `store_sync_rate_limit`). `store_apply` returns
  `{packs, reason}` so the webhook fails only on an unknown product and records
  archived/stale no-op events. Pack detail waits for board resolution without
  cancelling on a cached-list refresh and invalidates tray ownership for all
  boards once the entitlement lands. The widget timeline covers 7 days (max 32
  entries). `store_entitlement_history` no longer FK-blocks profile deletion.
  `deploy.yml` checks before pushing that no live paid non-bundle pack is
  missing `store_product_id` (which migration 46 would treat as free).
- **Hosted seed check.** `deploy.yml`'s production posture check now fails if
  the seed-only `dev_grant_promo_packs` trigger/function or any
  `user_entitlements.source = 'promo'` rows exist on the hosted project.
  Manual SQL check:

  ```sql
  select tgname from pg_trigger where tgname = 'dev_grant_promo_packs';
  select proname from pg_proc where proname = 'dev_grant_promo_packs';
  select count(*) from public.user_entitlements where source = 'promo';
  ```

  All three must return zero rows / zero. (Verify on the hosted project with
  the deploy credentials; local `seed.sql` intentionally has them.)

## Where to find each setting

Supabase dashboard (`supabase.com/dashboard/project/<ref>` — the `<ref>`
in the URL is the project ref):

- Project creation toggles: asked once on New Project (Data API,
  auto-expose, automatic RLS).
- Project ref: the URL itself, or Settings → General.
- Anon key: Settings → API → `anon public`.
- Session-pooler URL: top-bar **Connect** → dropdown → Prisma/Drizzle →
  the `:6543/...?pgbouncer=true` `DATABASE_URL` (fill in `[YOUR-PASSWORD]`).
- Access tokens (the `sbp_…` deploy token): account avatar → Access Tokens.
- Vault secrets: sidebar **Vault** → Secrets (or SQL Editor as `postgres`).
- Redirect allowlist: **Authentication** → URL Configuration → Redirect URLs.
- Site URL: same page, Site URL field.
- Anonymous + manual linking + signup: **Authentication** → Providers →
  Anonymous / Email; **Authentication** → Settings (Sign In/Up) → manual
  linking.
- SMTP + templates + confirmations: **Authentication** → Emails (SMTP
  section, template editors, Confirm email toggle).
- Turnstile CAPTCHA: Project Settings → Auth → Bot and Abuse Protection.
- Apple/Google providers: **Authentication** → Providers → Apple / Google.
- Supabase callback for Google: `https://<ref>.supabase.co/auth/v1/callback`.
- Buckets: sidebar **Storage**. Cron jobs: **Database** → pg_cron (or
  `select * from cron.job;` in SQL Editor). Function logs + secrets:
  sidebar **Edge Functions**.

Google Cloud (`console.cloud.google.com`, 2026 UI = Google Auth Platform):
- Consent screen: **Auth Platform** → Branding (app name, support email) →
  Audience (External + test users) → Data Access (scopes — none needed
  beyond profile/email).
- Client IDs/secrets: **Auth Platform** → Clients → Create Client → Web
  (Supabase callback as Authorized redirect URI), iOS (bundle id), Android
  (package + SHA-1).
- SHA-1 source: `npx eas-cli credentials` → Android → production keystore.

GitHub repo: Settings → Environments → `SUPABASE-Dev` (`SUPABASE_PROJECT_REF`,
`SUPABASE_DB_PASSWORD`, `SUPABASE_DB_URL`, `JOB_SECRET`); shared
`SUPABASE_ACCESS_TOKEN` under repo Settings → Secrets. Deploys run from
Actions → Deploy database → `SUPABASE-Dev`.

Resend (`resend.com`, DONE 2026-09-28): API key created; subdomain linked via
Cloudflare (records `DNS only` until Verified); SMTP `smtp.resend.com:587`,
user `resend`, pass = API key (`re_…`, never in repo); sender on verified
subdomain, name `Fridge Board`; min interval `1s` (matches `max_frequency`);
3 templates mirrored with `{{ .Token }}`; Confirm email ON verified.

EAS (`expo.dev`, DONE link + env 2026-09-28): project
`@mergeconflictss-team/fridge-board` (`8b5574fa-2fe2-4c77-bdd3-b1850938965c`,
linked via `eas init`); prod env plaintext: `EXPO_PUBLIC_SUPABASE_URL`,
`EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_INVITE_BASE_URL`
(`https://fridge-board.kranehx.com`, interim). `EXPO_PUBLIC_TURNSTILE_SITE_KEY`
was removed 2026-10-07 (see CAPTCHA above).
Dashboard path: project → Environment variables → Production. Build not run yet.

Turnstile (Cloudflare, DONE 2026-09-28, STOOD DOWN 2026-10-07): widget `Fridge Board dev`, mode
Managed, pre-clearance OFF, hostnames `fridge-board.kranehx.com` (CNAME
created first so it appears in the picker); site key REMOVED from EAS prod env
(a present-but-unsolvable key hard-blocks email sign-in), secret stays in
Supabase Bot Protection only. Revisit only with a natively-verifiable captcha.

Google Cloud (DONE 2026-09-28, free): consent External + test user,
profile/email scopes; Web client (callback
`https://sdnedarmmvcgnkergxri.supabase.co/auth/v1/callback`) → ID/secret in
Supabase Providers → Google → Enabled; Android client (`com.fridgeboard.app`
+ EAS production SHA-1; add Play SHA-1 later) + iOS client
(`com.fridgeboard.app`).

Deferred (no Apple Developer account): Apple provider, `APPLE_TEAM_ID` /
`APP_STORE_ID`, link-file deploy (`/.well-known`, `/j/*`), store listings.
