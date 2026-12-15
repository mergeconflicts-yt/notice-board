// Edge Function: cleanup-users (docs/plan.md §10). Service-role only.
// Deletes inactive anonymous users: memberless after 30 days, board members
// after 90 days (uninstall/device-loss grace; guest sign-out itself deletes
// the account immediately client-side).
//
// Candidate selection runs in SQL (inactive_anonymous_user_ids), joining
// auth.users against board_members so it scales and sees boards joined
// mid-run; activity includes token refreshes, not just last_sign_in_at. Each
// id is handed to cleanup_anonymous_user, which re-checks inactivity and
// tidies the target's boards (soft-delete memberless boards, promote a
// surviving owner, clear the avatar) before the auth user is deleted — so a
// board can never be orphaned without members.
//
// It also deletes each removed user's RevenueCat customer and retries any
// failed deletions from revenuecat_pending_deletions.
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2.116.0';
import { authorized } from '../_shared/auth.ts';
import { deleteRevenueCatCustomer } from '../_shared/revenuecat.ts';

const MAX_PER_RUN = 500;
const MAX_RETRIES_PER_RUN = 100;

async function queueRevenueCatDeletion(
  admin: SupabaseClient,
  userId: string,
  error: string,
): Promise<boolean> {
  const { error: queueError } = await admin
    .from('revenuecat_pending_deletions')
    .upsert(
      {
        user_id: userId,
        attempts: 0,
        last_error: error,
        next_attempt_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
  if (queueError) {
    console.error(`cleanup-users queue RevenueCat delete failed for ${userId}:`, queueError.message);
    return false;
  }
  return true;
}

Deno.serve(async (req: Request) => {
  if (!authorized(req)) return new Response('forbidden', { status: 403 });

  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey);
  const rcKey = Deno.env.get('REVENUECAT_SECRET_API_KEY') ?? '';

  const { data: ids, error } = await admin.rpc('inactive_anonymous_user_ids', {
    p_limit: MAX_PER_RUN,
  });
  if (error) return new Response(error.message, { status: 500 });

  let deleted = 0;
  let skipped = 0;
  let revenuecatDeleted = 0;
  let revenuecatQueued = 0;
  const failures: Array<{ id: string; step: string; message: string }> = [];
  for (const id of ids ?? []) {
    // Tidy board state and re-check inactivity in one atomic step; false
    // means a board was joined or a session refreshed since the candidate
    // query, so the account must be left alone (a skip, not a failure).
    const { data: cleaned, error: cleanupError } = await admin.rpc(
      'cleanup_anonymous_user',
      { p_id: id },
    );
    if (cleanupError) {
      console.error(`cleanup-users cleanup failed for ${id}:`, cleanupError.message);
      failures.push({ id, step: 'cleanup_anonymous_user', message: cleanupError.message });
      continue;
    }
    if (cleaned !== true) {
      skipped += 1;
      continue;
    }
    const { error: delError } = await admin.auth.admin.deleteUser(id);
    if (delError) {
      console.error(`cleanup-users auth delete failed for ${id}:`, delError.message);
      failures.push({ id, step: 'deleteUser', message: delError.message });
      continue;
    }
    deleted += 1;

    let rcError = '';
    if (!rcKey) {
      rcError = 'REVENUECAT_SECRET_API_KEY is not configured';
    } else {
      const result = await deleteRevenueCatCustomer(id, rcKey);
      if (!result.ok) {
        rcError = result.error ?? `HTTP ${result.status ?? 'unknown'}`;
        console.error(`cleanup-users RevenueCat delete failed for ${id}: ${rcError}`);
      }
    }
    if (rcError) {
      if (await queueRevenueCatDeletion(admin, id, rcError)) {
        revenuecatQueued += 1;
      } else {
        failures.push({ id, step: 'queueRevenueCatDeletion', message: rcError });
      }
    } else {
      revenuecatDeleted += 1;
    }
  }

  if (!rcKey) {
    console.warn('cleanup-users: REVENUECAT_SECRET_API_KEY is not set; pending deletions stay queued');
  } else {
    const { data: pending, error: pendingError } = await admin
      .from('revenuecat_pending_deletions')
      .select('user_id, attempts')
      .lte('next_attempt_at', new Date().toISOString())
      .order('created_at', { ascending: true })
      .limit(MAX_RETRIES_PER_RUN);
    if (pendingError) {
      console.error('cleanup-users pending RevenueCat lookup failed:', pendingError.message);
      failures.push({ id: 'queue', step: 'revenuecat_pending_lookup', message: pendingError.message });
    } else {
      for (const row of pending ?? []) {
        const result = await deleteRevenueCatCustomer(row.user_id, rcKey);
        if (result.ok) {
          const { error: removeError } = await admin
            .from('revenuecat_pending_deletions')
            .delete()
            .eq('user_id', row.user_id);
          if (removeError) {
            console.error(
              `cleanup-users could not clear pending RevCat deletion for ${row.user_id}:`,
              removeError.message,
            );
            failures.push({ id: row.user_id, step: 'pendingRevenueCatClear', message: removeError.message });
          } else {
            revenuecatDeleted += 1;
          }
        } else {
          const attempts = Number(row.attempts ?? 0) + 1;
          const delayHours = Math.min(24, 2 ** Math.min(attempts, 4));
          const message = result.error ?? `HTTP ${result.status ?? 'unknown'}`;
          console.error(
            `cleanup-users pending RevenueCat retry failed for ${row.user_id} (attempt ${attempts}): ${message}`,
          );
          const { error: updateError } = await admin
            .from('revenuecat_pending_deletions')
            .update({
              attempts,
              last_error: message,
              next_attempt_at: new Date(Date.now() + delayHours * 3600_000).toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq('user_id', row.user_id);
          if (updateError) {
            failures.push({ id: row.user_id, step: 'pendingRevenueCatUpdate', message: updateError.message });
          }
        }
      }
    }
  }

  const body = {
    candidates: ids?.length ?? 0,
    deleted,
    skipped,
    revenuecatDeleted,
    revenuecatQueued,
    failed: failures.length,
    failures: failures.slice(0, 20),
  };
  // Fail closed: a genuine backend error (RPC/ Auth failure) must surface as
  // non-2xx so cron monitoring / http_failures() notices instead of logging a
  // quiet 200. Skips (cleaned !== true) are normal races and stay 2xx.
  if (failures.length > 0) {
    return Response.json(body, { status: 500 });
  }
  return Response.json(body);
});
