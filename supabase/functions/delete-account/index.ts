// Edge Function: delete-account (docs/plan.md §5, §10).
//
// The app calls this with the user's JWT; the function runs delete_account()
// as that user (board cleanup), writes a pending RevenueCat-deletion row,
// removes the auth user via the admin API, deletes the RevenueCat customer,
// and clears the pending row on success. If RevenueCat fails or the function
// stops after the auth delete, the nightly cleanup-users job retries the
// queued deletion. A user can only delete themselves. It is retryable:
// delete_account() is safe to run again. The gateway verifies the JWT before
// this function runs; if the auth user is already gone we return 410
// account_gone so the app can distinguish "already deleted" from a revoked
// session or a missing function.
import { createClient } from 'jsr:@supabase/supabase-js@2.116.0';
import { deleteRevenueCatCustomer } from '../_shared/revenuecat.ts';

const INITIAL_RETRY_MS = 2 * 3600_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function jwtSub(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { sub?: unknown };
    return typeof payload.sub === 'string' && UUID_RE.test(payload.sub)
      ? payload.sub
      : null;
  } catch {
    return null;
  }
}

function isUserMissing(error: { status?: number; code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.status === 404 || error.code === 'user_not_found') return true;
  return /not found|does not exist|user_not_found/i.test(error.message ?? '');
}

Deno.serve(async (req: Request) => {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return new Response('missing authorization', { status: 401 });
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const anon = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: authError,
  } = await anon.auth.getUser();

  let verifiedUser = user;
  if (authError || !verifiedUser) {
    const sub = token ? jwtSub(token) : null;
    if (!sub) {
      return new Response('not authenticated', { status: 401 });
    }
    const { data: lookedUp, error: lookupError } = await admin.auth.admin.getUserById(sub);
    if (lookedUp?.user) {
      // The user still exists (e.g. the session was revoked on another
      // device); do not report the account as deleted.
      return new Response('not authenticated', { status: 401 });
    }
    if (isUserMissing(lookupError)) {
      return new Response('account_gone', { status: 410 });
    }
    console.error('delete-account auth lookup failed:', lookupError?.message ?? 'unknown error');
    return new Response('could not verify account', { status: 500 });
  }

  // Tidy board state first (as the user), so this can't orphan boards even if
  // the function is invoked directly. Safe to repeat.
  const { error: cleanupError } = await anon.rpc('delete_account');
  if (cleanupError) {
    console.error('delete-account cleanup failed:', cleanupError.message);
    return new Response('could not delete account', { status: 500 });
  }

  const now = new Date().toISOString();
  const { error: queueError } = await admin
    .from('revenuecat_pending_deletions')
    .upsert(
      {
        user_id: verifiedUser.id,
        attempts: 0,
        last_error: null,
        next_attempt_at: new Date(Date.now() + INITIAL_RETRY_MS).toISOString(),
        created_at: now,
        updated_at: now,
      },
      { onConflict: 'user_id' },
    );
  if (queueError) {
    console.error('delete-account could not queue RevenueCat deletion:', queueError.message);
    return new Response('could not delete account', { status: 500 });
  }

  const { error } = await admin.auth.admin.deleteUser(verifiedUser.id);
  if (error) {
    // The account still exists; drop the pending RevenueCat deletion row.
    const { error: clearError } = await admin
      .from('revenuecat_pending_deletions')
      .delete()
      .eq('user_id', verifiedUser.id);
    if (clearError) {
      console.error('delete-account could not clear queued deletion:', clearError.message);
    }
    // Cleanup already ran; a retry will just attempt the user delete again.
    console.error('delete-account admin delete failed:', error.message);
    return new Response('could not delete account', { status: 500 });
  }

  const rcKey = Deno.env.get('REVENUECAT_SECRET_API_KEY') ?? '';
  let rcFailure = '';
  if (!rcKey) {
    rcFailure = 'REVENUECAT_SECRET_API_KEY is not configured';
    console.warn('delete-account: REVENUECAT_SECRET_API_KEY is not set; deletion stays queued');
  } else {
    const result = await deleteRevenueCatCustomer(verifiedUser.id, rcKey);
    if (!result.ok) {
      rcFailure = result.error ?? `HTTP ${result.status ?? 'unknown'}`;
      console.error(`delete-account RevenueCat delete failed (${rcFailure}); retry queued`);
    }
  }

  if (rcFailure) {
    const { error: updateError } = await admin
      .from('revenuecat_pending_deletions')
      .update({
        attempts: 1,
        last_error: rcFailure,
        next_attempt_at: new Date(Date.now() + INITIAL_RETRY_MS).toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', verifiedUser.id);
    if (updateError) {
      console.error('delete-account could not update queued deletion:', updateError.message);
    }
  } else {
    const { error: clearError } = await admin
      .from('revenuecat_pending_deletions')
      .delete()
      .eq('user_id', verifiedUser.id);
    if (clearError) {
      // Leaving the row is safe: the retry will get 404 and clear it later.
      console.error('delete-account could not clear queued deletion:', clearError.message);
    }
  }

  return new Response(null, { status: 204 });
});
