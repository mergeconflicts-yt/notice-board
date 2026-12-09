# Prod checklist

## 1. Run these locally, and all must pass:
- `supabase db reset && supabase test db`
- `supabase db lint --level warning --fail-on warning`
- `npm ci --legacy-peer-deps && npm run typecheck && npm run lint && node scripts/run-unit-tests.cjs` (plain `npm ci` fails on Expo 57 peer conflicts; production installs use `npm ci --legacy-peer-deps --omit=dev`, which is verified to work — `patch-package` is a regular dependency so the `postinstall` patch applies there too)
- `npm audit --omit=dev`: no UNACCEPTED high/critical — two advisories are
  documented exceptions below (both break the app if "fixed" via
  `npm audit fix --force`), never "no high vulnerabilities". The `uuid` advisory is fixed via
  the `overrides` pin in `package.json` (`^11.1.1`; only `v4()` is used, and
  it is verified working). The `decode-uri-component` chain (CVE-2026-45822,
  malformed-URI CPU DoS via `query-string@7.1.3` via `expo-router@57`) is
  neutralised by `patches/decode-uri-component+0.2.2.patch` — a backport of
  the upstream single-pass decoder (v0.5.0) in CJS form, applied on every
  install via the `postinstall` hook; verified for output parity (16 cases)
  and O(n) behaviour on malformed input. A forced `npm audit fix` would NOT
  fix it (it proposes breaking expo-router@5 / expo@46 downgrades) and the
  only patched release (`0.5.0`) is ESM-only, which CJS `query-string@7`
  cannot consume — so audit still flags the version number even though the
  vulnerable code path is gone. Exposure was narrow regardless (only a tapped
  malicious deep link reaches the decoder; availability-only, no data impact).
  Re-check on every Expo SDK upgrade: drop the patch once `query-string`
  ships the fix in a CJS-compatible release. The `node-forge` chain
  (GHSA-86w9-cpqp-85rv, RSA PKCS#1 v1.5 verification via
   `@expo/code-signing-certificates` via `@expo/cli`) is local-CLI tooling
   only — it never ships in the app bundle — and the only audit-proposed fix
   is a breaking `expo@44` downgrade, so it is an ACCEPTED EXCEPTION (like
   the decode-uri-component patch above), not a clean bill of health.
   `npm audit --omit=dev` will still report it as high until Expo upgrades
   past the vulnerable `node-forge` range.
   Re-check on every Expo SDK upgrade.

## 2. Device tests on a production build, not Expo Go:
Start from `npm run build:prod` (signed IPA + AAB) and run the device suite:
`npm run test:e2e:prod` (`.maestro/flows-prod/`, appId `com.fridgeboard.app`).
Cover at least:
- Android Google linking, email sign-in (6-digit code) on both platforms, iOS email/guest sign-in, and signing in on a second phone
  (Apple is deferred this release — buttons + entitlement removed; Google is release-gated off iOS in `src/lib/authProviders.ts`)
- real photo picking through the system picker (permission dialog + library),
  then the upload landing on the board
- Turnstile stood down (no widget expected: bot protection OFF, site key
  removed from EAS env — email/guest sign-in must proceed with no captcha;
  see `docs/hosted-setup.md`)
- invite and board links on a cold start, both platforms
- backgrounding / relaunching with the phone locked
- deleting an account
- guest sign-out (deletes the guest account — confirm the boards are gone and
  no error toast appears)

## 3. Production Supabase settings
`config.toml` only covers your local setup, so the hosted project needs:
- captcha OFF / stood down (it's `enabled = false` locally, and bot
  protection must stay OFF in the hosted project — see `docs/hosted-setup.md`.
  To re-enable, flip it back on in the dashboard and in deploy.yml)
- hosted Auth signup/IP rate limits on (local `config.toml` does not apply to hosted; required before public registration)
- email confirmations on
- custom SMTP (the built-in sender only sends a couple of emails an hour)
- `fridgeboard://auth` in the redirect URLs
- the Vault secrets `invite`, `functions_url` and `job_secret`
- `JOB_SECRET`, `SUPABASE_DB_URL` and the other secrets in GitHub
- RevenueCat: create the project and both platform apps, create the products
  (`com.fridgeboard.star_chart`, `.kitchen`, `.cute`, `.diwali`, `.christmas`,
  `.new_year`, `.football`, `.collection`), set
  `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY` / `..._ANDROID_API_KEY` for the
  production EAS profile, and point the RevenueCat webhook at
  `https://<ref>.supabase.co/functions/v1/revenuecat-webhook`. Set the same
  bearer token as `REVENUECAT_WEBHOOK_SECRET` in the RevenueCat dashboard and
  in GitHub (`REVENUECAT_WEBHOOK_SIGNING_SECRET` too if HMAC signing is on).
  The function rejects every delivery until one of those is configured.
- a manual run of deploy.yml (it now ends with a fail-closed
  "Verify production security posture" step: captcha-off, confirmations, redirect
  allowlist, private buckets, Vault secrets and cron health — fix the dashboard
  and re-run if it fails)
- a check of `http_failures()` the next day to confirm the nightly jobs ran
- photo uploads go through the `upload-photo` Edge Function (JPEG fast path:
  header validation + metadata-segment stripping in O(bytes) — the full
  pixel decode/resize/re-encode exceeds the hosted edge CPU ceiling, see
  `supabase/functions/_shared/jpeg.ts`; non-JPEG/oversize inputs still take
  the full pipeline with non-image rejection, 2048px downsize, JPEG
  re-encode stripping EXIF/GPS; quotas 20 intents/hour/account, 256
  MB/account, 768 MB/project). It deploys with
  the other functions in deploy.yml; local dev needs `supabase functions
  serve` running or photo posts fail with a network error.

## 4. Store requirements:
- Store builds run through `eas.json` (`development` for a dev client,
  `preview` for internal device testing, `production` for the release build).
  Run `npm run build:prod` (signed IPA + AAB, `eas build --platform all
  --profile production`; `build:prod:ios` / `build:prod:android` for one
  platform) and `npm run submit:prod` (`eas submit --platform all`). The
  production profile pins `ios.buildConfiguration: Release` and
  `android.buildType: app-bundle` with remote credentials. Set the three public env vars
  (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`,
  `EXPO_PUBLIC_INVITE_BASE_URL`) as EAS
  project environment variables for the production profile — a production
  build fails fast in `app.config.ts` when any is absent. (`EXPO_PUBLIC_TURNSTILE_SITE_KEY`
  is stood down: do NOT set it — re-add it only when re-enabling captcha.)
  The invite base URL
  is the deployed origin of `web/` (see `web/README.md`).
- Real-device production tests: see §2 above (all on a `production` build,
  not Expo Go).
- Privacy policy URL: `website/privacy.html` (with Terms and Contact pages
  beside it; the app links all three from You → Privacy/Terms/Contact). You
  store names, photos and optionally email addresses — all disclosed there.
- Report and block for posted content: any member can Report a post to the
  board owner from the post screen; owners review reports, remove/keep posts,
  and block members (blocked users can't rejoin even with a fresh link) in
  Fridge settings → Safety. Moderation was out of scope in your plan — this
  is the decided scope.
- App Privacy details for the App Store and the Data safety form for Play.
  Ready-to-paste answers plus the support-email, store-button, association
  and screenshot gates live in `docs/store-listing.md` (`sh
  scripts/verify-support-email.sh` must print OK before submission).
- The bundle id `com.fridgeboard.app` is generic. Make sure you own it before you register it.

## 5. Migrations: 
They've been edited in place throughout. SUPERSEDED 2026-09-28: the first db push already ran — to the single shared project (`Fridge-Board-dev`, which serves dev + early prod; see `docs/hosted-setup.md` top block). Migration history there was empty so the edited files applied cleanly as-is (no squash needed). From here on: only add new migrations and never edit old ones.
