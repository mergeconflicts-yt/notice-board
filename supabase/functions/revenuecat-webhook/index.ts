// Edge Function: revenuecat-webhook.
//
// RevenueCat is the only source of truth for purchases (docs/SHOP.md §4–§5).
// The app never writes entitlements: this function verifies the delivery,
// records the event id for idempotency, then applies the purchase or refund to
// `user_entitlements` with the service role. Bundle products expand to the
// packs in `pack_catalog.bundle_of` inside `store_apply`.
//
// RevenueCat retries failed deliveries (non-2xx) up to 5 times with the same
// event id and timestamp, so:
//   - the event id is recorded only AFTER the entitlement write succeeds, so a
//     crash between the two steps makes the retry re-apply (idempotently)
//     rather than dismissing the purchase as a duplicate;
//   - a duplicate event id that was recorded is acknowledged without applying;
//   - `store_apply` ignores events older than the last one already applied,
//     which stops a retried INITIAL_PURCHASE from undoing a later refund.
//
// PRODUCTION and SANDBOX (App Review / TestFlight) events both grant packs.
// Each entitlement row records the RevenueCat environment so sandbox test
// grants can be filtered or expired independently; other environments are
// acknowledged and ignored.
//
// Configure the webhook in RevenueCat with either the bearer token
// (REVENUECAT_WEBHOOK_SECRET) or HMAC signing
// (REVENUECAT_WEBHOOK_SIGNING_SECRET). No secret configured => fail closed.
import { createClient } from 'jsr:@supabase/supabase-js@2.116.0';
import { safeEqual } from '../_shared/auth.ts';
import {
  GRANT,
  REVOKE,
  UUID_RE,
  environmentAllowed,
  pickUserId,
  sourceForStore,
  type RevenueCatEvent,
} from '../_shared/revenuecat.ts';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** RevenueCat's optional HMAC header: t=<unix>,v1=<hmac_sha256_hex>. */
async function validSignature(raw: string, header: string, secret: string): Promise<boolean> {
  const parts: Record<string, string> = {};
  for (const part of header.split(',')) {
    const index = part.indexOf('=');
    if (index > 0) parts[part.slice(0, index)] = part.slice(index + 1);
  }
  const timestamp = parts.t;
  const expected = parts.v1;
  if (!timestamp || !expected) return false;

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(`${timestamp}.${raw}`)),
  );
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return safeEqual(hex, expected);
}

async function authorized(req: Request, raw: string): Promise<boolean> {
  const signingSecret = Deno.env.get('REVENUECAT_WEBHOOK_SIGNING_SECRET') ?? '';
  const token = Deno.env.get('REVENUECAT_WEBHOOK_SECRET') ?? '';
  // Fail closed until at least one credential is configured.
  if (!signingSecret && !token) return false;

  // Accept either delivery proof, so enabling HMAC in RevenueCat never breaks
  // an integration that is still sending the bearer token (and vice versa).
  if (signingSecret) {
    const header = req.headers.get('X-RevenueCat-Webhook-Signature') ?? '';
    if (header && (await validSignature(raw, header, signingSecret))) return true;
  }
  if (token) {
    const auth = req.headers.get('Authorization') ?? '';
    if (safeEqual(auth, `Bearer ${token}`)) return true;
  }
  return false;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  // Read the raw body for HMAC verification before parsing (re-serialising a
  // parsed object changes the bytes and breaks a valid signature).
  const raw = await req.text();
  if (!(await authorized(req, raw))) return json(401, { error: 'unauthorized' });

  let payload: { api_version?: string; event?: RevenueCatEvent };
  try {
    payload = JSON.parse(raw);
  } catch {
    return json(400, { error: 'invalid_json' });
  }

  const event = payload.event;
  if (!event || typeof event.id !== 'string' || typeof event.type !== 'string') {
    return json(400, { error: 'invalid_event' });
  }

  // TEST deliveries are a dashboard ping and change nothing.
  if (event.type === 'TEST') return json(200, { ok: true, test: true });

  // Only known RevenueCat environments touch entitlements. Unknown/absent
  // values are acknowledged so RevenueCat stops retrying.
  if (!environmentAllowed(event.environment)) {
    return json(200, {
      ok: true,
      ignored: `environment:${event.environment ?? 'unknown'}`,
    });
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const eventRow = {
    event_id: event.id,
    type: event.type,
    app_user_id: event.app_user_id ?? null,
    product_id: event.product_id ?? null,
    event_timestamp_ms: event.event_timestamp_ms ?? 0,
    environment: event.environment ?? null,
  };

  // Check for a completed delivery first (cheap retry path). The event id is
  // only recorded AFTER the entitlement write succeeds: if the function dies
  // between applying and recording, the retry re-applies the event (the SQL
  // helpers are idempotent) instead of being dismissed as a duplicate and
  // losing the purchase.
  const { data: seen, error: seenError } = await admin
    .from('store_events')
    .select('event_id')
    .eq('event_id', event.id)
    .maybeSingle();
  if (seenError) {
    console.error('store_events lookup failed:', seenError.message);
    return json(500, { error: 'could_not_check_event' });
  }
  if (seen) return json(200, { ok: true, duplicate: true });

  const finish = async (body: Record<string, unknown>): Promise<Response> => {
    const { error } = await admin
      .from('store_events')
      .upsert(eventRow, { onConflict: 'event_id', ignoreDuplicates: true });
    if (error) {
      // The write already happened; a retry re-applies it idempotently and
      // records it then.
      console.error('store_events insert failed:', error.message);
      return json(500, { error: 'could_not_record_event' });
    }
    return json(200, body);
  };

  const fail = (reason: string): Response => {
    // Nothing was recorded, so RevenueCat's retry can apply the event.
    console.error(`revenuecat ${event.type} ${event.id}: ${reason}`);
    return json(500, { error: reason });
  };

  const eventMs = Number(event.event_timestamp_ms ?? 0);
  const source = sourceForStore(event.store);

  if (event.type === 'TRANSFER') {
    const to = pickUserId(...(event.transferred_to ?? []), event.app_user_id);
    if (!to) return finish({ ok: true, ignored: 'no_destination_user' });

    const froms = (event.transferred_from ?? []).filter(
      (id) => UUID_RE.test(id) && id !== to,
    );
    let moved = 0;
    for (const from of froms) {
      const { error } = await admin.rpc('store_transfer', {
        p_from: from,
        p_to: to,
        p_event_ms: eventMs,
      });
      if (error) return fail('transfer_failed');
      moved += 1;
    }
    return finish({ ok: true, transfer: froms.length, moved });
  }

  const grant = GRANT.has(event.type);
  const revoke = REVOKE.has(event.type);
  if (!grant && !revoke) return finish({ ok: true, ignored: event.type });

  // A subscription cancellation keeps access until it expires. One-time packs
  // have no expiration, so a cancellation is the refund that ends ownership.
  if (event.type === 'CANCELLATION' && event.expiration_at_ms != null) {
    return finish({ ok: true, ignored: 'subscription_cancellation' });
  }

  const productIds = [event.product_id].filter(
    (id): id is string => typeof id === 'string' && id.length > 0,
  );
  if (productIds.length === 0) return finish({ ok: true, ignored: 'no_product' });
  if (!source) return finish({ ok: true, ignored: `store:${event.store ?? 'unknown'}` });

  const userId = pickUserId(event.app_user_id, event.original_app_user_id, ...(event.aliases ?? []));
  if (!userId) return finish({ ok: true, ignored: 'no_app_user_id' });

  const { data, error } = await admin.rpc('store_apply', {
    p_user_id: userId,
    p_product_ids: productIds,
    p_grant: grant,
    p_source: source,
    p_txn: event.transaction_id ?? null,
    p_event_ms: eventMs,
    p_environment: event.environment ?? null,
  });

  if (error) return fail('store_apply_failed');

  const packs = Number(data ?? 0);
  if (grant && packs === 0) {
    const { data: matched, error: matchError } = await admin.rpc('store_target_packs', {
      p_product_ids: productIds,
    });
    if (matchError) return fail('product_lookup_failed');
    if (!Array.isArray(matched) || matched.length === 0) {
      console.error(
        `revenuecat ${event.type} ${event.id}: no catalogue packs for product ${productIds.join(', ')}`,
      );
      return fail('unknown_product');
    }
    return fail('no_packs_granted');
  }

  return finish({ ok: true, applied: grant ? 'grant' : 'revoke', packs });
});
