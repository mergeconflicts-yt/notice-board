# Database

Postgres via Supabase. Schema is defined by ordered migrations in
`supabase/migrations/`. Migrations were edited in place while the project had
no data (deviation #16); once a migration has been applied anywhere that
matters, add a new one instead of editing it. Everything lives in `public`.

Structure (docs/plan.md): **clients never write tables**. All mutations go
through `SECURITY DEFINER` functions; reads use tables/views under RLS.
`[api] auto_expose_new_tables = false`, so grants are explicit.

## Enums

- `member_role`: `owner`, `member`
- `item_type`: `note`, `list`, `date`, `photo`
- `item_color`: `butter`, `blush`, `sage`, `sky`, `lavender`, `peach`, `paper`

## Tables

### `profiles`
`id uuid PK → auth.users ON DELETE CASCADE`, `display_name` (1–40 chars),
`avatar_path` (`NULL`, else `<=200` chars and `<user_id>/<file>`), `created_at`,
`updated_at`. A row is inserted automatically by `on_auth_user_created`
(default name `Someone`).

### `boards`
`id`, `name` (1–60), `color` (`sage|blue|clay|cream|charcoal`), `timezone`,
`theme_pack` (holder/pin theme), `door_pack` (`NULL` = plain colour, else an
owned pack's `spec.door`), `created_by → profiles ON DELETE SET NULL`,
`created_at/updated_at`, `deleted_at` (soft delete).

### `board_members`
PK (`board_id`, `user_id`). `role`, `joined_at`. `board_id → boards CASCADE`,
`user_id → profiles CASCADE`. Only the RPCs create rows. `accept_invite` caps a
board at 20 members (checked under the board lock).

### `items`
`id uuid PK` (**client-generated** — safe retries), `board_id`, `type`,
`color`, `body`, `title`, `event_at`, `place`, `photo_path`, `pinned`,
`keep_until`, `done_at`, `done_by`, `layout jsonb` (`NULL` = auto-placed, else
`{x, y, manual: true}` — x a fraction of board width, y in layout ref points),
`created_by` / `updated_by` / `deleted_by`
(all `→ profiles ON DELETE SET NULL`), `deleted_at`, `version`, timestamps.
`unique (id, board_id)` is the target of `list_entries`' composite FK.
`photo_path` (`NULL`, else `<=200` chars and `<board_id>/<item_id>/<file>`).
Checks: date needs `event_at`, photo needs `photo_path`, note needs a body.
Soft-deleted rows are **not readable** by clients; only the author/remover or
an owner can fetch them through `list_removed_items` for 30 days. `post_item`
caps a board at 500 live items; retries of an existing id still succeed.

### `item_removals`
`item_id PK → items CASCADE`, `board_id → boards CASCADE`, `deleted_at`,
`deleted_by → profiles SET NULL`, `updated_at`. A content-free tombstone
written/removed by an `items.deleted_at` trigger. Board members can select it
(and it is on Realtime) so open screens drop a removed post without being able
to read its text, title or photo path.

### `list_entries`
`id uuid PK` (client-generated), `item_id` + `board_id` with a **composite FK**
to `items (id, board_id)` (an entry can never point at another board),
`text` (1–200), `position double precision`, `checked_at/checked_by`,
`created_by`, timestamps.

### `invites`
`id`, `board_id`, `token_hash bytea UNIQUE`, `code_hash bytea UNIQUE`,
`secret_enc bytea` (token+code encrypted under Vault secret `invite`),
`created_by`, `created_at`, `expires_at` (default +7 days), `revoked_at`.
Partial unique index `invites_one_active_idx` = one active invite per board.

### `rate_limits`
`(user_id, action, window_start, count)` PK. `hit_rate_limit` upserts the
current window; the hourly job deletes windows older than 2 hours.

## Lifetime (`keep_until`)

`public.default_keep_until(type, event_at, pinned, now, timezone)` is the
single source (the board's IANA `timezone` makes the date boundary local):

| Case | `keep_until` |
|---|---|
| pinned | `NULL` (stays) |
| note | `now() + 7 days` |
| photo | `now() + 14 days` |
| date | start of the day after `event_at` |
| list | `NULL` until all entries checked, then `now() + 2 days` |
| done (note/date) | `done_at + 2 days` |

## RLS and grants

RLS is enabled on every table. `authenticated` gets **SELECT only** on
`profiles`, `boards`, `board_members`, `items`, `list_entries`, plus the
`visible_items` view. No table has insert/update/delete policies. `invites`
and `rate_limits` have no grants at all.

| Table | Policy | Effect |
|---|---|---|
| `boards` | `is_member(id)` | members only |
| `board_members` | `is_member(board_id)` | members of that board only |
| `items` | live + `is_member(board_id)` | live, unexpired rows only |
| `item_removals` | `is_member(board_id)` | content-free tombstones only |
| `list_entries` | live parent + `is_member(board_id)` | entries of live items only |
| `profiles` | self or shares a board | attribution without a user directory |

`public.is_member(board)` is `SECURITY DEFINER` and ignores soft-deleted
boards, so policies never recurse. `visible_items` (`security_invoker`) is the
board view: `deleted_at is null and (keep_until is null or keep_until > now())`.
It is rebuilt in `..._item_position` so its expanded columns also carry
`layout` (added after the view was first created).

## Storage

| Bucket | Visibility | Access |
|---|---|---|
| `board-photos` | private | path `<board_id>/<item_id>/<uuid>.jpg`; read = member of the board **and** a live item with that exact path; no client insert/update/delete (only the service-role `upload-photo` function writes, and purge deletes) |
| `avatars` | private | path `<user_id>/<uuid>.jpg`; read = self or someone sharing a board; no client writes (write policies dropped — uploads unused) |

Photo bytes are resized/re-encoded client-side (stripping EXIF) before upload.
Intent issuance is limited to 20/hour and 20 pending per account, 500 live
photos per board, 64 MB per anonymous account (256 MB per identified account),
and 768 MB project-wide. Anonymous accounts share a 512 MB project budget, so
disposable guests cannot consume the whole photo quota. Photo-intent rows
survive profile deletion (`user_id` becomes `NULL`) while their bytes exist.
Display uses 15-minute signed URLs (re-signed on a cache miss / foreground, so
images aren't reloaded often).

## Functions

All `SECURITY DEFINER`, empty `search_path`, schema-qualified. Every API
function guards `auth.uid()`, checks membership/role, stamps actor fields from
`auth.uid()` (never parameters), and raises a stable code as the exception
message. See `docs/api.md` for signatures.

State-changing calls are idempotent no-ops when the target is already in the
requested state (`set_pinned`, `set_done`, `set_entry_checked`, an `add_entry`
retry), and board actions return `not_member` for missing, soft-deleted or
foreign boards alike so an error cannot reveal that a board exists. Locks are
taken board-first everywhere (then invite or member rows). Every mutating
function charges a shared `item_write` rate limit (600/hour). `update_profile`
coalesces `avatar_path` (a rename keeps it; `p_clear_avatar` removes it) and
`run_list_lifetime` bumps `updated_at` (not `version`) so expiry changes reach
delta reads.

Internal (no client grants): `hit_rate_limit`, `promote_longest_member`,
`run_list_lifetime`, `expire_items`, `cleanup_rate_limits`,
`purge_stale_invites`, `run_edge_job`, `invite_key`, `pick_invite_code`,
`normalise_invite_code`, `default_keep_until`, `store_target_packs`.
`is_member`/`_path_board_id`/`can_access_pack`/`item_is_live`/
`photo_path_is_live`/`entry_visible` are granted to `authenticated` only
(RLS/storage policies run as the caller).
Service-role only (the Edge jobs and RevenueCat webhook): `expired_for_purge`,
`photo_paths_in_use`, `project_photo_bytes_used`, `purge_items`,
`purge_boards`, `inactive_anonymous_user_ids`, `is_inactive_anonymous_user`,
`job_failures`, `http_failures`, `store_apply`, `store_transfer`,
`orphan_photo_paths`.

## Triggers

- `touch_updated_at` on profiles/boards/items/list_entries.
- `on_auth_user_created` → insert a `profiles` row.
- `trg_track_item_removal` (after update of `items.deleted_at`) → insert/delete
  the content-free `item_removals` tombstone.
- `profiles_archive_store_entitlements` (before delete on profiles) → copy live
  store entitlements to `store_entitlement_history`, so Restore can still find
  them after a guest sign-out deletes the account.

## Scheduled jobs (`pg_cron` + `pg_net`)

| Job | Schedule | Does |
|---|---|---|
| `expire-items` | every 15 min | `expire_items()` — soft-delete lapsed `keep_until` |
| `cleanup-rate-limits` | hourly | `cleanup_rate_limits()` — drop `rate_limits` windows older than 2 h |
| `cleanup-invites` | hourly | `purge_stale_invites()` — drop invites revoked/expired > 7 days |
| `purge-nightly` | 03:00 | `run_edge_job('/purge')` — Edge Function purge |
| `cleanup-users-nightly` | 03:30 | `run_edge_job('/cleanup-users')` — Edge Function cleanup-users |

The Edge-Function jobs read the functions base URL and a dedicated job secret
from Vault (`functions_url`, `job_secret`) at run time and send the secret as a
bearer token; the functions verify it (constant-time) against `JOB_SECRET`. If
the secrets are absent the job raises a `WARNING` and does nothing. Check
`public.job_failures()` / `public.http_failures()` for recent failures; nothing
sensitive lives in a session setting. `net` is owned by `supabase_admin`, so
its default grants can't be revoked by migrations (the API never exposes it).

## Migrations

1. `..._init` — enums, tables, indexes, triggers, RLS, grants, view, realtime, buckets, `default_keep_until`.
2. `..._functions_core` — rate limit, profile, boards, items, entries.
3. `..._functions_invites` — invite functions.
4. `..._storage_policies` — board-photos/avatars policies.
5. `..._accounts` — `delete_account`.
6. `..._jobs` — extensions, `expire_items`, `cleanup_rate_limits`,
   `run_edge_job`, schedules.
7. `..._item_position` — `items.layout` + `set_item_position`.
8. `..._boards_realtime` — adds `boards` to the realtime publication.
9. `..._lock_helpers` — revokes client EXECUTE on internal helpers, drops
   `_shares_board_with` (inlined into the avatars policy).
10. `..._service_role` — grants the Edge jobs (service_role) their reads/RPCs.
11. `..._service_cleanup` — service-role cleanup-user candidate/re-check RPCs
    (activity includes token refreshes/sessions, not just `last_sign_in_at`).
