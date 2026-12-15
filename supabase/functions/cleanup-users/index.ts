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
// RevenueCat deletion is protected by a durable queue: the pending row is
// written BEFORE the auth delete, then removed after RevenueCat confirms
// deletion (404 also counts). Failed attempts stay queued with backoff and
// are retried on later runs, respecting a time budget.
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2.116.0';
import { authorized } from '../_shared/auth.ts';
import { deleteRevenueCatCustomer } from '../_shared/revenuecat.ts';

const MAX_PER_RUN = 100;
const MAX_RETRIES_PER_RUN = 50;
const RUN_BUDGET_MS = 90_000;
const INITIAL_RETRY_MS = 2 * 3600_000;
const ALERT_AFTER_ATTEMPTS = 5;

function queueRows(admin: SupabaseClient, userId: string) {
  const now = new Date().toISOString();
  return admin.from('revenuecat_pending_deletions').upsert(
    {
      user_id: userId,
      attempts: 0,
      last_error: null,
      next_attempt_at: new Date(Date.now() + INITIAL_RETRY_MS).toISOString(),
      created_at: now,
      updated_at: now,
    },
    { onConflict: 'user_id' },
  );
}

async function clearQueuedDeletion(
  admin: SupabaseClient,
  userId: string,
  failures: Array<{ id: string; step: string; message: string }>,
): Promise<void> {
  const { error } = await admin
    .from('revenuecat_pending_deletions')
    .delete()
    .eq('user_id', userId);
  if (error) {
    console.error(`cleanup-users could not clear RevCat deletion for ${userId}:`, error.message);
    failures.push({ id: userId, step: 'revenuecatQueueClear', message: error.message });
  }
}

async function deferQueuedDeletion(
  admin: SupabaseClient,
  userId: string,
  attempts: number,
  error: string,
  failures: Array<{ id: string; step: string; message: string }>,
): Promise<void> {
  const delayHours = Math.min(24, 2 ** Math.min(attempts, 4));
  const { error: updateError } = await admin
    .from('revenuecat_pending_deletions')
    .update({
      attempts,
      last_error: error,
      next_attempt_at: new Date(Date.now() + delayHours * 3600_000).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);
  if (updateError) {
    failures.push({ id: userId, step: 'revenuecatQueueUpdate', message: updateError.message });
  }
}

function isAuthUserNotFound(error: { message?: string; status?: number }): boolean {
  return (
    error.status === 404 ||
    /not found|user_not_found/i.test(error.message ?? '')
  );
}

Deno.serve(async (req: Request) => {
  if (!authorized(req)) return new Response('forbidden', { status: 403 });

  const startedAt = Date.now();
  const outOfTime = () => Date.now() - startedAt >= RUN_BUDGET_MS;
  let timedOut = false;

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
  let revenuecatFailures = 0;
  let alerts = 0;
  const failures: Array<{ id: string; step: string; message: string }> = [];
  for (const id of ids ?? []) {
    if (outOfTime()) {
      timedOut = true;
      break;
    }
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

    // Queue first: if the function stops after the auth delete, the nightly
    // retry still knows to delete the RevenueCat customer.
    const { error: queueError } = await queueRows(admin, id);
    if (queueError) {
      console.error(`cleanup-users queue RevenueCat delete failed for ${id}:`, queueError.message);
      failures.push({ id, step: 'queueRevenueCatDeletion', message: queueError.message });
      continue;
    }

    const { error: delError } = await admin.auth.admin.deleteUser(id);
    if (delError) {
      console.error(`cleanup-users auth delete failed for ${id}:`, delError.message);
      await clearQueuedDeletion(admin, id, failures);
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
      revenuecatQueued += 1;
      await deferQueuedDeletion(admin, id, 1, rcError, failures);
    } else {
      revenuecatDeleted += 1;
      await clearQueuedDeletion(admin, id, failures);
    }
  }

  if (!rcKey) {
    console.warn('cleanup-users: REVENUECAT_SECRET_API_KEY is not set; pending deletions stay queued');
  } else if (!outOfTime()) {
    const { data: pending, error: pendingError } = await admin
      .from('revenuecat_pending_deletions')
      .select('user_id, attempts')
      .lte('next_attempt_at', new Date().toISOString())
      .order('next_attempt_at', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(MAX_RETRIES_PER_RUN);
    if (pendingError) {
      console.error('cleanup-users pending RevenueCat lookup failed:', pendingError.message);
      failures.push({ id: 'queue', step: 'revenuecat_pending_lookup', message: pendingError.message });
    } else {
      for (const row of pending ?? []) {
        if (outOfTime()) {
          timedOut = true;
          break;
        }
        // A crash between queueing and the auth delete can leave a row for a
        // live account. Never delete RevenueCat data for a user that still
        // exists; clear the stale row instead.
        const { data: authData, error: authLookupError } =
          await admin.auth.admin.getUserById(row.user_id);
        if (authData?.user) {
          console.warn(
            `cleanup-users clearing queued RevenueCat deletion for live user ${row.user_id}`,
          );
          await clearQueuedDeletion(admin, row.user_id, failures);
          continue;
        }
        if (authLookupError && !isAuthUserNotFound(authLookupError)) {
          const attempts = Number(row.attempts ?? 0) + 1;
          const message = `auth lookup failed: ${authLookupError.message ?? 'unknown'}`;
          revenuecatFailures += 1;
          if (attempts >= ALERT_AFTER_ATTEMPTS) {
            alerts += 1;
            console.error(
              `ALERT: RevenueCat deletion for ${row.user_id} failed ${attempts} times: ${message}`,
            );
          } else {
            console.error(
              `cleanup-users auth lookup failed for ${row.user_id} (attempt ${attempts}): ${message}`,
            );
          }
          await deferQueuedDeletion(admin, row.user_id, attempts, message, failures);
          continue;
        }

        const result = await deleteRevenueCatCustomer(row.user_id, rcKey);
        if (result.ok) {
          revenuecatDeleted += 1;
          await clearQueuedDeletion(admin, row.user_id, failures);
        } else {
          const attempts = Number(row.attempts ?? 0) + 1;
          const message = result.error ?? `HTTP ${result.status ?? 'unknown'}`;
          revenuecatFailures += 1;
          if (attempts >= ALERT_AFTER_ATTEMPTS) {
            alerts += 1;
            console.error(
              `ALERT: RevenueCat deletion for ${row.user_id} failed ${attempts} times: ${message}`,
            );
          } else {
            console.error(
              `cleanup-users pending RevenueCat retry failed for ${row.user_id} (attempt ${attempts}): ${message}`,
            );
          }
          await deferQueuedDeletion(admin, row.user_id, attempts, message, failures);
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
    revenuecatFailures,
    alerts,
    timedOut,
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
