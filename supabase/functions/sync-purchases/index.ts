// Edge Function: sync-purchases.
//
// Recovery for a missed RevenueCat webhook delivery. The app calls this after
// a purchase or Restore; it authenticates the caller, reads ONLY that caller's
// RevenueCat customer record with the secret REST API key, and grants every
// active one-time purchase through the same idempotent `store_apply` RPC the
// webhook uses. The caller's JWT decides which app_user_id is read and written,
// never a request body.
//
// Auth: caller JWT (verify_jwt on). Fails closed when
// REVENUECAT_SECRET_API_KEY is not configured.
import { createClient } from 'jsr:@supabase/supabase-js@2.116.0';
import {
  activePurchases,
  transferredFrom,
  type RcSubscriber,
} from '../_shared/revenuecat.ts';

const RC_BASE = 'https://api.revenuecat.com/v1/subscribers/';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function bad(message: string, status = 400): Response {
  return new Response(message, { status });
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return bad('method not allowed', 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return bad('missing authorization', 401);

  const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: authError,
  } = await anon.auth.getUser();
  if (authError || !user) return bad('not authenticated', 401);

  const apiKey = Deno.env.get('REVENUECAT_SECRET_API_KEY') ?? '';
  if (!apiKey) {
    console.error('sync-purchases: REVENUECAT_SECRET_API_KEY is not configured');
    return bad('store_sync_unavailable', 503);
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { error: rateError } = await admin.rpc('store_sync_rate_limit', {
    p_user_id: user.id,
  });
  if (rateError) {
    if (/rate_limited/i.test(rateError.message ?? '')) return bad('rate_limited', 429);
    console.error('sync-purchases: rate limit check failed:', rateError.message);
    return bad('could_not_check_rate_limit', 500);
  }

  let response: Response;
  try {
    response = await fetch(`${RC_BASE}${encodeURIComponent(user.id)}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });
  } catch (e) {
    console.error('sync-purchases: RevenueCat request failed:', e);
    return bad('could_not_reach_revenuecat', 502);
  }

  if (response.status === 404) {
    return json(200, { ok: true, products: 0, packs: 0 });
  }
  if (!response.ok) {
    console.error(`sync-purchases: RevenueCat returned ${response.status}`);
    return bad('revenuecat_request_failed', 502);
  }

  let payload: { subscriber?: RcSubscriber };
  try {
    payload = await response.json();
  } catch {
    return bad('invalid_revenuecat_response', 502);
  }
  const subscriber = payload?.subscriber;
  if (!subscriber || typeof subscriber !== 'object') {
    return bad('invalid_revenuecat_response', 502);
  }

  // If RevenueCat transferred purchases from another identified app user id
  // and that TRANSFER webhook was missed, move the old account's live grants
  // to this caller before applying the current purchases.
  const original = transferredFrom(subscriber, user.id);
  if (original) {
    const { error: transferError } = await admin.rpc('store_transfer', {
      p_from: original,
      p_to: user.id,
      p_event_ms: Date.now(),
    });
    if (transferError) {
      console.error('sync-purchases: store_transfer failed:', transferError.message);
      return bad('could_not_transfer_purchases', 500);
    }
  }

  const purchases = activePurchases(subscriber);
  let packs = 0;
  for (const purchase of purchases) {
    const { data, error } = await admin.rpc('store_apply', {
      p_user_id: user.id,
      p_product_ids: [purchase.productId],
      p_grant: true,
      p_source: purchase.source,
      p_txn: purchase.txn,
      p_event_ms: purchase.eventMs,
      p_environment: purchase.environment,
    });
    if (error) {
      console.error('sync-purchases: store_apply failed:', error.message);
      return bad('could_not_apply_purchase', 500);
    }
    const result = (data ?? {}) as { packs?: number; reason?: string };
    const applied = Number(result.packs ?? 0);
    if (applied === 0) {
      console.error(
        `sync-purchases: product ${purchase.productId} applied 0 packs (${result.reason ?? 'unknown'})`,
      );
    }
    packs += applied;
  }

  return json(200, { ok: true, products: purchases.length, packs });
});
