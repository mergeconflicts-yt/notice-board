/** Pure RevenueCat helpers shared by the webhook, sync-purchases and unit
 *  tests. No Deno/npm APIs so this file also compiles under node:test. */

export type RevenueCatStoreSource = 'app_store' | 'play';
export type RevenueCatEnvironment = 'PRODUCTION' | 'SANDBOX';

export type RevenueCatEvent = {
  id?: string;
  type?: string;
  app_user_id?: string;
  original_app_user_id?: string;
  aliases?: string[];
  product_id?: string;
  new_product_id?: string | null;
  store?: string;
  environment?: string;
  transaction_id?: string;
  expiration_at_ms?: number | null;
  event_timestamp_ms?: number;
  cancel_reason?: string | null;
  transferred_from?: string[];
  transferred_to?: string[];
};

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const GRANT = new Set([
  'INITIAL_PURCHASE',
  'NON_RENEWING_PURCHASE',
  'RENEWAL',
  'UNCANCELLATION',
  'REFUND_REVERSED',
]);

export const REVOKE = new Set(['CANCELLATION', 'EXPIRATION']);

/** First value that is a Supabase user id. */
export function pickUserId(...candidates: Array<string | undefined | null>): string | null {
  for (const value of candidates) {
    if (typeof value === 'string' && UUID_RE.test(value)) return value;
  }
  return null;
}

/** Normalise RevenueCat store names from webhooks (upper-case) and REST
 *  (lower-case) to the database source values. */
export function sourceForStore(store: string | undefined): RevenueCatStoreSource | null {
  const value = (store ?? '').toLowerCase();
  if (value === 'play_store' || value === 'play') return 'play';
  if (value === 'app_store' || value === 'mac_app_store' || value === 'ios') {
    return 'app_store';
  }
  return null;
}

/** App Review/TestFlight SANDBOX purchases unlock packs just like PRODUCTION;
 *  the entitlement row records which environment granted it. */
export function environmentAllowed(environment: string | undefined): boolean {
  return environment === 'PRODUCTION' || environment === 'SANDBOX';
}

export type RcPurchase = {
  id?: string | number;
  is_sandbox?: boolean;
  purchase_date?: string;
  store?: string;
  refunded_at?: string | null;
  refunded?: boolean;
};

export type RcSubscriber = {
  non_subscriptions?: Record<string, RcPurchase[] | null>;
};

export type ActivePurchase = {
  productId: string;
  txn: string | null;
  eventMs: number;
  source: RevenueCatStoreSource;
  environment: RevenueCatEnvironment;
};

/** Delete a RevenueCat customer. 404 means already gone and counts as
 *  success; any other error is returned for the caller to queue for retry. */
export async function deleteRevenueCatCustomer(
  userId: string,
  apiKey: string,
): Promise<{ ok: boolean; status?: number; error?: string }> {
  try {
    const response = await fetch(
      `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (response.ok || response.status === 404) {
      return { ok: true, status: response.status };
    }
    return { ok: false, status: response.status, error: `HTTP ${response.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Flatten active non-subscription purchases, oldest first so re-purchases
 *  resolve deterministically through store_apply's timestamp. */
export function activePurchases(
  subscriber: RcSubscriber,
  fallbackMs = Date.now(),
): ActivePurchase[] {
  const out: ActivePurchase[] = [];
  const nonSubscriptions = subscriber.non_subscriptions;
  if (!nonSubscriptions || typeof nonSubscriptions !== 'object') return out;

  for (const [productId, entries] of Object.entries(nonSubscriptions)) {
    if (!productId || !Array.isArray(entries)) continue;
    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') continue;
      if (entry.refunded === true || entry.refunded_at) continue;
      const source = sourceForStore(entry.store);
      if (!source) continue;
      const parsed = entry.purchase_date ? Date.parse(entry.purchase_date) : NaN;
      const eventMs = Number.isFinite(parsed) ? parsed : fallbackMs;
      out.push({
        productId,
        txn: entry.id == null ? null : String(entry.id),
        eventMs,
        source,
        environment: entry.is_sandbox === true ? 'SANDBOX' : 'PRODUCTION',
      });
    }
  }
  return out.sort((a, b) => a.eventMs - b.eventMs);
}
