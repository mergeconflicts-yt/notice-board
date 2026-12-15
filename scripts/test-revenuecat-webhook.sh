#!/usr/bin/env bash
# End-to-end test for the RevenueCat webhook, against the local stack.
#
#   supabase start
#   REVENUECAT_WEBHOOK_SECRET=local-dev-secret \
#     supabase functions serve revenuecat-webhook --no-verify-jwt
#   REVENUECAT_WEBHOOK_SECRET=local-dev-secret scripts/test-revenuecat-webhook.sh
#
# It creates throwaway accounts, clears their seed entitlements, then sends the
# same deliveries RevenueCat would: purchase, duplicate retry, refund, an older
# retry, a bundle purchase, a sandbox purchase (grants and records SANDBOX), a
# rejected unknown product, an unauthorized delivery and a transfer. Exits
# non-zero on the first failure.
set -euo pipefail

SECRET=${REVENUECAT_WEBHOOK_SECRET:-local-dev-secret}
DB_CONTAINER=${DB_CONTAINER:-$(docker ps --format '{{.Names}}' | grep -E '^supabase_db_' | head -1)}
[ -n "$DB_CONTAINER" ] || { echo "no local supabase_db container; run supabase start"; exit 1; }

read_env() { supabase status -o env 2>/dev/null | sed -n "s/^$1=\"\(.*\)\"/\1/p" | head -1; }
API_URL=$(read_env API_URL)
ANON_KEY=$(read_env ANON_KEY)
[ -n "$ANON_KEY" ] || ANON_KEY=$(read_env PUBLISHABLE_KEY)
[ -n "$API_URL" ] && [ -n "$ANON_KEY" ] || { echo "could not read local Supabase env"; exit 1; }
URL="$API_URL/functions/v1/revenuecat-webhook"

psqlq() { docker exec -i "$DB_CONTAINER" psql -U postgres -d postgres -tAc "$1"; }
json() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const j=JSON.parse(s);console.log(process.argv[1].split('.').reduce((o,k)=>o?.[k],j)??'')})" "$1"; }
new_user() { curl -sS -X POST "$API_URL/auth/v1/signup" -H "apikey: $ANON_KEY" -H 'Content-Type: application/json' -d '{}' | json user.id; }
event() { # id type user product timestamp [environment]
  node -e "console.log(JSON.stringify({api_version:'1.0',event:{id:process.argv[1],type:process.argv[2],app_user_id:process.argv[3],original_app_user_id:process.argv[3],aliases:[],product_id:process.argv[4],store:'APP_STORE',environment:process.argv[6]||'PRODUCTION',transaction_id:'txn-'+process.argv[1],event_timestamp_ms:Number(process.argv[5]),expiration_at_ms:null}}))" "$@"
}
transfer_event() { # id from to timestamp [environment]
  node -e "console.log(JSON.stringify({api_version:'1.0',event:{id:process.argv[1],type:'TRANSFER',transferred_from:[process.argv[2]],transferred_to:[process.argv[3]],event_timestamp_ms:Number(process.argv[4]),store:'APP_STORE',environment:process.argv[5]||'PRODUCTION'}}))" "$@"
}
send() { # body [authorization value]
  local body=$1 auth=${2-Bearer $SECRET}
  if [ -n "$auth" ]; then
    curl -sS -o /tmp/rc-webhook-body.json -w '%{http_code}' -X POST "$URL" \
      -H "Authorization: $auth" -H 'Content-Type: application/json' -d "$body"
  else
    curl -sS -o /tmp/rc-webhook-body.json -w '%{http_code}' -X POST "$URL" \
      -H 'Content-Type: application/json' -d "$body"
  fi
}
fail() { echo "FAIL: $*"; exit 1; }
expect() { [ "$1" = "$2" ] || fail "$3 (got '$1', want '$2')"; echo "ok - $3"; }
live() { psqlq "select count(*) from public.user_entitlements where user_id='$1' and revoked_at is null"; }

USER=$(new_user)
USER2=$(new_user)
cleanup() { psqlq "delete from auth.users where id in ('$USER','$USER2')" >/dev/null 2>&1 || true; }
trap cleanup EXIT
[ -n "$USER" ] || fail "could not create a test user"
psqlq "delete from public.user_entitlements where user_id in ('$USER','$USER2')" >/dev/null

NOW=$(node -e "console.log(Date.now())")
RUN=$(node -e "console.log(Date.now().toString(36) + Math.random().toString(36).slice(2, 6))")

echo "1. purchase"
expect "$(send "$(event "evt-1-$RUN" INITIAL_PURCHASE "$USER" com.fridgeboard.diwali "$NOW")")" 200 "webhook accepts the purchase"
expect "$(live "$USER")" 1 "the pack is owned"

echo "2. duplicate delivery"
expect "$(send "$(event "evt-1-$RUN" INITIAL_PURCHASE "$USER" com.fridgeboard.diwali "$NOW")")" 200 "duplicate is acknowledged"
grep -q '"duplicate":true' /tmp/rc-webhook-body.json || fail "duplicate was re-applied"
echo "ok - duplicate was not re-applied"

echo "3. refund"
expect "$(send "$(event "evt-2-$RUN" CANCELLATION "$USER" com.fridgeboard.diwali "$((NOW + 1000))")")" 200 "refund is accepted"
expect "$(live "$USER")" 0 "the pack is no longer owned"

echo "4. stale retry after the refund"
expect "$(send "$(event "evt-3-$RUN" INITIAL_PURCHASE "$USER" com.fridgeboard.diwali "$((NOW - 1000))")")" 200 "old retry is accepted"
expect "$(live "$USER")" 0 "the old retry cannot re-grant"

echo "5. bundle purchase"
expect "$(send "$(event "evt-4-$RUN" NON_RENEWING_PURCHASE "$USER" com.fridgeboard.collection "$((NOW + 2000))")")" 200 "bundle is accepted"
expect "$(live "$USER")" 7 "the bundle grants its 7 paid packs"
expect "$(psqlq "select count(*) from public.user_entitlements where user_id='$USER' and pack_id='starter'")" 0 "the free pack is not granted"

echo "6. sandbox purchase"
expect "$(send "$(event "evt-sandbox-$RUN" INITIAL_PURCHASE "$USER2" com.fridgeboard.kitchen "$((NOW + 2500))" SANDBOX)")" 200 "sandbox purchase is accepted"
expect "$(live "$USER2")" 1 "sandbox purchase grants the pack"
expect "$(psqlq "select environment from public.user_entitlements where user_id='$USER2' and pack_id='kitchen' and revoked_at is null")" SANDBOX "the entitlement records SANDBOX"

echo "7. unknown product"
expect "$(send "$(event "evt-unknown-$RUN" NON_RENEWING_PURCHASE "$USER2" com.fridgeboard.nope "$((NOW + 2600))")")" 500 "a product missing from the catalogue is rejected"
grep -q 'unknown_product' /tmp/rc-webhook-body.json || fail "unknown product was not explained"
expect "$(psqlq "select count(*) from public.store_events where event_id='evt-unknown-$RUN'")" 0 "an unknown product is not recorded as done"

echo "8. unauthorized delivery"
expect "$(send "$(event "evt-5-$RUN" TEST "$USER" com.fridgeboard.diwali "$NOW")" "")" 401 "a missing token is rejected"

echo "9. transfer"
expect "$(send "$(transfer_event "evt-6-$RUN" "$USER" "$USER2" "$((NOW + 3000))")")" 200 "transfer is accepted"
expect "$(live "$USER")" 0 "the source user keeps no store entitlements"
expect "$(live "$USER2")" 7 "the destination owns the transferred packs"

echo
echo "all webhook checks passed"
