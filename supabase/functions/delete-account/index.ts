// Edge Function: delete-account (docs/plan.md §5, §10).
//
// The app calls this with the user's JWT; the function runs delete_account()
// as that user (board cleanup), deletes the RevenueCat customer when the
// secret REST key is configured, and then removes the auth user via the admin
// API. A user can only delete themselves. It is retryable: delete_account()
// and the RevenueCat delete are safe to run again, so a failure after cleanup
// can simply be retried.
import { createClient } from 'jsr:@supabase/supabase-js@2.116.0';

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

  const rcKey = Deno.env.get('REVENUECAT_SECRET_API_KEY') ?? '';
  if (rcKey) {
    try {
      const rcResponse = await fetch(
        `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(user.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${rcKey}` },
        },
      );
      if (!rcResponse.ok && rcResponse.status !== 404) {
        console.error(`delete-account RevenueCat delete failed: HTTP ${rcResponse.status}`);
        return new Response('could not delete account', { status: 500 });
      }
    } catch (e) {
      console.error('delete-account RevenueCat delete failed:', e);
      return new Response('could not delete account', { status: 500 });
    }
  } else {
    console.warn(
      'delete-account: REVENUECAT_SECRET_API_KEY is not set; skipping RevenueCat customer deletion',
    );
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

  return new Response(null, { status: 204 });
});

