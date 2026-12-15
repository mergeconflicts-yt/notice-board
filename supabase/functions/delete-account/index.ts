// Edge Function: delete-account (docs/plan.md §5, §10).
//
// The app calls this with the user's JWT; the function runs delete_account()
// as that user (board cleanup), removes the auth user via the admin API, and
// deletes the RevenueCat customer when the secret REST key is configured.
// Failed/skipped RevenueCat deletes are queued in
// revenuecat_pending_deletions and retried by the nightly cleanup-users job.
// A user can only delete themselves. It is retryable: delete_account() is safe
// to run again, so a failure after cleanup can simply be retried.
import { createClient } from 'jsr:@supabase/supabase-js@2.116.0';
import { deleteRevenueCatCustomer } from '../_shared/revenuecat.ts';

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
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    // Cleanup already ran; a retry will just attempt the user delete again.
    console.error('delete-account admin delete failed:', error.message);
    return new Response('could not delete account', { status: 500 });
  }

  const rcKey = Deno.env.get('REVENUECAT_SECRET_API_KEY') ?? '';
  let rcFailure = '';
  if (!rcKey) {
    rcFailure = 'REVENUECAT_SECRET_API_KEY is not configured';
    console.warn('delete-account: REVENUECAT_SECRET_API_KEY is not set; queuing deletion');
  } else {
    const result = await deleteRevenueCatCustomer(user.id, rcKey);
    if (!result.ok) {
      rcFailure = result.error ?? `HTTP ${result.status ?? 'unknown'}`;
      console.error(
        `delete-account RevenueCat delete failed (${rcFailure}); queuing retry`,
      );
    }
  }

  if (rcFailure) {
    const { error: queueError } = await admin
      .from('revenuecat_pending_deletions')
      .upsert(
        {
          user_id: user.id,
          attempts: 0,
          last_error: rcFailure,
          next_attempt_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );
    if (queueError) {
      console.error(
        'delete-account could not queue RevenueCat deletion:',
        queueError.message,
      );
    }
  }

  return new Response(null, { status: 204 });
});
