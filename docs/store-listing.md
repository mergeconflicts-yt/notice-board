# Store listing runbook — Fridge Board

Everything the App Store and Play Console ask for, with the answers already
filled in from `website/privacy.html` and the shipped app. Work top-down:
nothing below §4 can ship until the gated items pass their verify scripts.

## 1. Support email (GATE — fails until Email Routing is on)

`contact@fridge-board.kranehx.com` is advertised on
`website/contact.html`, the privacy policy, the link-site contact page
(`web/build.mjs`), the homepage JSON-LD, and both store listings. It is
received via Cloudflare Email Routing with the subdomain extension (no
separate zone needed):

- Gate: `sh scripts/verify-support-email.sh` (must print OK).
- Setup (one time, dashboard): onboard `kranehx.com` at Email Routing,
  add + verify the destination inbox, then open the domain → Settings →
  **Subdomains** → add `fridge-board.kranehx.com` (Cloudflare publishes the
  subdomain MX itself). Then Routing Rules → Create rule: `contact` on the
  subdomain → Send to the verified inbox. Optionally enable the catch-all.
- SPF note: keep a single SPF TXT per name — if a receiver asks for one on
  the subdomain, merge it with Resend's
  (`v=spf1 include:amazonses.com …`), never two records.
- Then send an outside test message and confirm arrival before submitting
  listings.
- Replying as the address: Email Routing is forward-only — use Gmail
  "Send mail as" with the Resend SMTP credentials (`smtp.resend.com:587`).
- The address is hard-coded in `website/contact.html`,
  `website/index.html` (JSON-LD), `web/build.mjs` (link-site contact page)
  and below — change all five if the address ever moves.

## 2. Store buttons (repo-side DONE — iOS live, Play pending)

The App Store buttons on index, families, roommates, the invite fallback
page (`j.html`) and its Edge Function twin (`functions/_invitePage.js`)
point at the live listing
(`https://apps.apple.com/app/id6818976344`) as of 2026-11-10, when 1.0
released to 175 storefronts. The Google Play buttons still carry
`data-placeholder` and are neutered by JS into inert "(soon)" pills
because the Play listing 404s. At Play launch: publish the listing, then
**remove the `data-placeholder` attribute** (not the CSS rule) so the real
link activates.

## 3. Association files (GATE — needs paid Apple account)

`/.well-known/apple-app-site-association` + `assetlinks.json` are generated
by `web/build.mjs`, which fails fast without `APPLE_TEAM_ID`,
`ANDROID_SHA256`, `APP_STORE_ID`. Two of three need the Apple Developer
account. Until then `fridgeboard://` links + code paste cover invites, and
the Maestro `coldstart-invite` prod flow covers the same in-app path.

## 4. Screenshots (regenerated 2026-10-02 — one retake outstanding)

`store-screenshots/out/` holds six validated **1290×2796** (6.7") PNGs
(`sips` confirms every file; exporter root cause — preview `scale(0.28)` —
fixed in `store-screenshots/export.mjs`, which neutralises the transform
before capture). Regenerate + revalidate with:

```bash
node store-screenshots/export.mjs
sips -g pixelWidth -g pixelHeight store-screenshots/out/*.png  # every file must read 1290 × 2796
```

Still needed before submission:

- **Retake `assets/welcome.png`**: the previous capture showed Apple +
  Google buttons and was quarantined to `assets/stale/` (it contradicted
  the release: no Apple login ships, Google is gated off iOS — a
  Guideline 4.8-relevant mismatch). Panel 1 currently uses the accurate
  drawn mockup. Retake rule: capture from the **release build** (email +
  guest only on iOS), then re-run `node store-screenshots/export.mjs`.
- **6.5" set** (1242×2688): downscale the 6.7" PNGs (see
  `store-screenshots/README.md`); **iPad 13"** only if Apple asks.
- Never ship a capture showing a login option the build does not offer.

## 5. Apple App Privacy (ready to paste)

No tracking, no ads, no analytics SDKs, no third-party sharing for
advertising. Data collected, linked to the user, purpose **App
Functionality**:

| Data type | When | Notes |
| --- | --- | --- |
| Name (display name) | Always (guest or saved) | User-entered, shown to board members |
| Email Address | Only with email sign-in / saved account | 6-digit code auth; never for guests |
| User ID | Always (every Supabase account, including guests) | Internal account id + provider subject when linked with Apple/Google |
| Photos | Only photos the user posts | Resized + re-encoded, EXIF/GPS stripped |
| Other User Content | Notes, lists, dates the user posts | Visible only to invited board members |
| Purchases | Only when buying an optional pack | Purchase history (packs owned, store, transaction ID, environment, refund status), linked to the user; purpose App Functionality |

Data is hosted by Supabase (processor, TLS in transit), sign-in codes are sent
by Resend (email processor), purchase validation and purchase history are
handled by RevenueCat (processor, linked to the Supabase user ID), and Apple or
Google processes payments and refunds. Data is never sold, never used for
tracking or advertising. Deletion: in-app Delete account (You screen); guest
sign-out deletes the guest account outright. Purchase records are retained
after account deletion so Restore can recover packs bought with the same store
account.

## 6. Google Data Safety (ready to paste)

- **Collects**: Name, User ID (internal Supabase id for every account,
  including guests), Email address (email sign-in only), Photos (user
  posts only), Files and docs (notes/lists/dates the user posts), Purchase
  history (optional packs owned, store transaction ID, store and refund
  status).
- **Shares**: None (processors only: Supabase hosting, Resend email codes,
  Cloudflare Turnstile bot protection, RevenueCat purchase validation and
  history, Apple/Google for payments and refunds, and Apple/Google sign-in only
  when the user links them).
- **Security**: Encrypted in transit; users can request deletion (in-app
  Delete account + `website/contact.html` data requests, 30-day response).
- **Not collected**: location, contacts, advertising IDs, app
  interactions/analytics.

## 7. Review-day notes

- **Demo access**: none needed — the app opens as a guest with no login.
  Tell review to tap "Use as guest".
- **Purchases & Restore**: open **Shop**, tap a paid decoration pack (or the
  collection bundle), confirm with the sandbox App Store / Play test account;
  the pack unlocks in the shop and on the pack detail screen after the store
  sheet closes. **Restore** is the button in the top-right of the Shop header.
  Purchases work as a guest or a saved account; saving the account keeps the
  same Supabase user id so boards and packs come with it (no account is
  required to buy).
- **Account deletion**: deleting the account removes the Supabase profile/auth
  user, requests deletion of the RevenueCat customer, and keeps the minimal
  store purchase record needed for Restore.
- **UGC moderation** (both stores ask): any member can Report a post to the
  board owner from the post screen; owners can remove posts/members and
  block rejoin (from the fridge menu). State this in the review notes.
- **Export compliance (Apple)**: standard TLS only — exempt, no ERN.
- **Content rating**: Everyone / 3+ with UGC questionnaire answered per §UGC.
- **Privacy policy URL**: `https://fridge-board.kranehx.com/privacy.html`.
- **Apple login**: iOS ships email + guest only in this release (Google is
  gated off iOS in `src/lib/authProviders.ts`), so Guideline 4.8 does not
  trigger. Revisit only if Google returns to iOS.
