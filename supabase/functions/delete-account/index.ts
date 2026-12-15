// Edge Function: delete-account (docs/plan.md §5, §10).
//
// The app calls this with the user's JWT; the function runs delete_account()
// as that user (board cleanup), writes a pending RevenueCat-deletion row,
// removes the auth user via the admin API, deletes the RevenueCat customer,
// and clears the pending row on success. If RevenueCat fails or the function
// stops after the auth delete, the nightly cleanup-users job retries the
// queued deletion. A user can only delete themselves. It is retryable:
// delete_account() is safe to run again.
import { createClient } from 'jsr:@supabase/supabase-js@2.116.0';
import { deleteRevenueCatCustomer } from '../_shared/revenuecat.ts';

const INITIAL_RETRY_MS = 2 * 3600_000;

Deno.serve(async (req: Request) => {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return new Response('missing authorization', { status: 401 });
  }

  const anon = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: authError,
  } = await anon.auth.getUser();
  if (authError || !user) {
    return new Response('not authenticated', { status: 401 });
  }

  // Tidy board state first (as the user), so this can't orphan boards even if
  // the function is invoked directly. Safe to repeat.
  const { error: cleanupError } = await anon.rpc('delete_account');
  if (cleanupError) {
    console.error('delete-account cleanup failed:', cleanupError.message);
    return new Response('could not delete account', { status: 500 });
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const now = new Date().toISOString();
  const { error: queueError } = await admin
    .from('revenuecat_pending_deletions')
    .upsert(
      {
        user_id: user.id,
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

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    // The account still exists; drop the pending RevenueCat deletion row.
    const { error: clearError } = await admin
      .from('revenuecat_pending_deletions')
      .delete()
      .eq('user_id', user.id);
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
    const result = await deleteRevenueCatCustomer(user.id, rcKey);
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
      .eq('user_id', user.id);
    if (updateError) {
      console.error('delete-account could not update queued deletion:', updateError.message);
    }
  } else {
    const { error: clearError } = await admin
      .from('revenuecat_pending_deletions')
      .delete()
      .eq('user_id', user.id);
    if (clearError) {
      // Leaving the row is safe: the retry will get 404 and clear it later.
      console.error('delete-account could not clear queued deletion:', clearError.message);
    }
  }

  return new Response(null, { status: 204 });
});
