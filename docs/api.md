# API

Two surfaces (docs/plan.md): **reads** via PostgREST (tables + the
`visible_items` view under RLS), and **writes** via Postgres functions
(`supabase.rpc`). The app wraps both in `src/lib/api.ts`.

## Errors

Functions raise a stable code as the exception message; `src/lib/api.ts`
maps it to friendly copy (`ApiError`, `friendlyMessage`).

| Code | Meaning |
|---|---|
| `not_authenticated` | no session |
| `not_member` | caller is not on the board |
| `not_owner` | owner-only action |
| `not_author` | only the author may edit text/title/date/place |
| `not_found` | missing / removed / deleted-board target |
| `invalid_input` | validation failed |
| `version_conflict` | `expected_version` did not match |
| `rate_limited` | over the per-hour cap |
| `invite_invalid` | invalid/expired/revoked invite |

Invalid invites are deliberately **silent**: `preview_invite` returns zero
rows and `accept_invite` returns `NULL` (so the attempt still counts toward
the brute-force cap). See `docs/backend-plan-questions.md` #6.

Board-scoped actions (`delete_board`, `leave_board`, `remove_member`,
`reset_invite_link`) return `not_member` for a missing, soft-deleted or
foreign board alike, so the error never reveals that a board exists.

Every mutating function shares one `item_write` rate limit (600/hour) on top
of any per-action bucket (`post_item`, `add_entry`, invites).

## Reads (direct, RLS-scoped)

| What | Query |
|---|---|
| My boards | `boards` where `deleted_at is null` |
| Board | `boards` by id |
| Members | `board_members` + embedded `profiles` |
| Board content | `items` where live, + `list_entries` for the board |
| Removed posts | RPC `list_removed_items` (own removals; owners see all) |

`src/lib/api.ts`: `getMyBoards`, `getBoard`, `getMembers`,
`getBoardContent(boardId, since?)`, `getRemovedItems`.
`since` powers the reconnect delta (`updated_at > since`).

## Functions

### Profile / account
| Function | Access | Notes |
|---|---|---|
| `update_profile(p_display_name, p_avatar_path?, p_clear_avatar?)` | any user | own row; avatar is kept unless `p_clear_avatar` |
| `delete_account()` | any user | tidies boards; auth user + RevenueCat customer removed by Edge Function |

### Boards
| Function | Access | Notes |
|---|---|---|
| `create_board(p_name, p_color, p_timezone)` | any user | owner membership; `p_timezone` (IANA) drives date expiry; rate limit 10/h |
| `rename_board(p_board_id, p_name, p_color)` | owner | |
| `delete_board(p_board_id)` | owner | soft delete + revoke invite |
| `leave_board(p_board_id)` | member | promotes longest member or soft-deletes empty board |
| `remove_member(p_board_id, p_user_id)` | owner | cannot remove self |

### Safety (report + block)
| Function | Access | Notes |
|---|---|---|
| `report_post(p_item_id, p_reason?)` | member | idempotent per reporter/item; rate limit 20/h |
| `list_reported_items(p_board_id)` | owner | live reported posts with report counts |
| `dismiss_reports(p_item_id)` | owner | clears the queue for a kept post |
| `block_member(p_board_id, p_user_id)` | owner | removes membership, revokes invite, records a block; blocked users get silent NULL from `accept_invite` even with a fresh link |
| `unblock_member(p_board_id, p_user_id)` | owner | lifts the block; the person rejoins with a fresh invite link |
| `list_blocked(p_board_id)` | owner | blocked users with timestamps |

### Invites
| Function | Access | Notes |
|---|---|---|
| `get_invite_link(p_board_id)` → `{token, code, expires_at}` | member | decrypts the shared link, rotating if expired |
| `reset_invite_link(p_board_id)` | owner | revoke active invite |
| `preview_invite(p_token_or_code)` → `{board_name, invited_by, member_first_names, member_count}` | any user | no board content; rate limit 10/h |
| `accept_invite(p_token_or_code, p_display_name?)` → `board_id \| NULL` | any user | idempotent; same limits; a board is capped at 20 members (`board_member_limit`), but an existing member re-accepting still succeeds |

### Items
| Function | Access | Notes |
|---|---|---|
| `post_item(p_id, p_board_id, p_type, p_color, p_body, p_title, p_event_at, p_place, p_photo_path, p_pinned, p_entries)` → item | member | idempotent on `p_id`; photo paths must come from a live `start_photo_upload` intent for the same item (consumed on link, so forged or replayed paths are rejected); validates photo path `<board_id>/<item_id>/…` and that fields match the type (finite `event_at`, dates only); title list/date, place date; rate limit 300/h; 500 live items/board (`board_full`, existing-id retries still pass) |
| `edit_item(p_id, p_expected_version, p_body, p_title, p_event_at, p_place, p_color)` | author | `version_conflict` on stale version; same type rules; a date's lifetime is recomputed only when `event_at` changes |
| `set_pinned(p_id, p_pinned)` | member | pinned = `keep_until NULL`; no-op if already in that state |
| `set_done(p_id, p_done)` | member | notes/dates only; first done wins; no-op if already in that state |
| `keep_longer(p_id)` | member | +7 days, capped at 30 days from now; not pinned/lists |
| `set_item_position(p_id, p_x, p_y)` | member | hand-place a note (`items.layout`); NULL clears to auto; does **not** bump `version` or stamp `updated_by` |
| `remove_item(p_id)` | author or owner | soft delete; members otherwise get `not_allowed`; former-member posts (`created_by` NULL) are owner-only |
| `restore_item(p_id)` | deleter or owner | restore within 30 days; other members get `not_allowed`; expiry-purge rows (`deleted_by` NULL) are owner-only; refused with `board_full` at 500 live items |
| `post_shared_item(…, p_shared_from_app?, p_shared_from_author?)` → item | member | wraps `post_item` with all its validation, then stamps attribution only onto the caller's own row; reusing another member's id fails with `invalid_input` |
| `list_removed_items(p_board_id)` | member | last 30 days; the caller's own removals, or every removed post for a board owner |

### List entries| Function | Access | Notes |
|---|---|---|
| `add_entry(p_id, p_item_id, p_text)` | member | idempotent; `position = max+1` |
| `set_entry_checked(p_id, p_checked)` | member | first tick wins; runs list lifetime |
| `edit_entry(p_id, p_text)` | member | |
| `remove_entry(p_id)` | member | hard delete; runs list lifetime |

Ticking/removing an entry locks the parent list first, so two people ticking
the last two entries can't both recompute `keep_until` from stale state.

### Magnets
| Function | Access | Notes |
|---|---|---|
| `place_magnet(p_board_id, p_art_id, p_x, p_y, p_item_id?, p_rotation?, p_gift_note?)` | member | pack must be usable via `board_can_use`; 24-magnet cap per board; rate limit 600/h |
| `move_magnet(p_id, p_x, p_y, p_item_id?, p_expected_version?)` | member | any member may move; `version_conflict` on stale version |
| `remove_magnet(p_id)` | placer or owner | other members get `not_allowed`; orphaned magnets (`placed_by` NULL) are owner-only |
| `board_can_use(p_board_id, p_pack_id)` | member | `starter` is free; paid packs need a live entitlement from a current member; strangers get `false` |
| `set_board_theme(p_board_id, p_pack_id)` | owner | pack must be usable via `board_can_use`; also applies the pack's door finish (Starter/plain clears it) |
| `set_board_door(p_board_id, p_pack_id?)` | owner | changes only `door_pack`; NULL restores the plain board colour; pack must have `spec.door` and be usable |
| `set_board_plain_door(p_board_id, p_color)` | owner | sets the plain board colour and clears `door_pack` in one step |
| `get_door_options(p_board_id)` → `[{id, name, door, owned, premium}]` | member | door finishes for the settings sheet: owned/free plus unowned premium packs (star + pack detail) |

### Shop / packs
| Function | Access | Notes |
|---|---|---|
| `get_shop(p_renderer, p_region, p_board_id?)` → `{categories, packs, hiddenForUpdate}` | any user | server-side visibility/sort; returns live packs plus hidden owned packs (`hidden: true`) for the Owned chip; `owned` uses `board_can_use(p_board_id, pack)` (direct entitlement when no board id) while `can_access_pack` only keeps retired/past packs visible; a free pack is owned only when not draft; featured bundles include `bundleItems` |
| `get_pack_detail(p_pack_id, p_renderer, p_region, p_board_id?)` → `{pack, art}` | any user | same visibility/ownership as `get_shop` (hidden owned packs open too; free packs only when not draft); evaluated directly for the requested pack instead of building the whole shop; adds `spec` and every live/draft-visible art row |
| `is_shop_tester()` | authenticated | policy helper for the `shop_testers` allow-list; drafts are visible only to these accounts |
| `board_can_use_many(p_board_id, p_pack_ids)` → `{packId: boolean}` | member | one batched ownership map for the shop poll, tray and paper picker; mirrors `board_can_use` |
| `store_apply(p_user_id, p_product_ids, p_grant, p_source, p_txn, p_event_ms, p_environment?)` → `{packs, reason}` | service_role | RevenueCat webhook + sync-purchases only: records per-product grants in `store_entitlement_grants` and keeps the aggregate pack entitlement (guests included), expands bundles, ignores older events, records the PRODUCTION/SANDBOX environment; a refund only removes the matching product grant; `reason` is `applied`, `stale`, `profile_missing`, or `unknown_product` |
| `store_sync_rate_limit(p_user_id)` | service_role | Per-user 20/hour cap for `sync-purchases` RevenueCat REST reads |
| `store_transfer(p_from, p_to, p_event_ms)` | service_role | RevenueCat webhook only: moves live store entitlements to the destination profile (guests included) |

### Photo uploads
| Function | Access | Notes |
|---|---|---|
| `start_photo_upload(p_board_id, p_item_id)` → path | member | issues a one-time intent path; 20 intents/hour/account, ≤20 pending/user, ≤500 live photos/board, 64 MB/anonymous account (256 MB identified), 512 MB shared guest budget, 768 MB/project |

Every photo upload is bound to a server-issued intent and the bytes go
through the `upload-photo` Edge Function — never a direct storage write (the
`board-photos` policy admits no client writes). The client prepares a ≤2048px
JPEG first; the function validates/strips metadata and decodes the exact bytes
to prove they are image data, then stores them at the intent path and records
`byte_size` for the account and project quotas. Non-JPEG or oversized payloads
are rejected; there is no server-side resize/re-encode fallback. `post_item`
consumes the intent when the photo is linked.
Intent issuance is serialized across accounts before the project ceiling is checked.

### Home-screen widget
| Function | Access | Notes |
|---|---|---|
| `get_widget_boards()` → `[{id, name, color, timezone, doorPack, count, updatedAt, notes: [{id, type, color, text, title, body, eventAt, place, photoPath, author, pinned, createdAt, updatedAt, entryCount, checkedCount, entries}]}]` | member | starts from the caller's `board_members` rows, returns live boards ordered by urgency (nearest upcoming date, then pinned/newest); RLS applies (security invoker); max four notes/board and four list entries/note, no photo bytes |

The iOS widget (`BoardWidget`) receives a snapshot of all boards so each
instance can pick one via `environment.configuration.board` (`auto` follows
the last-opened fridge). Notes carry their type-specific data: list entries
and counts, date event time, and the photo storage path. The app formats the
date in the board timezone, copies the hero photo into the shared widget
directory, and refreshes the snapshot from the hub, the board screen
(debounced after changes), and on foreground; sign-out pushes an empty
snapshot. Widgets require a development/production build — Expo Go cannot
load `expo-widgets`.

## Realtime

Publication `supabase_realtime` carries `items`, `item_removals` (content-free
removal tombstones), `list_entries`, and `boards`.
`board_members` is deliberately **not** published: Supabase doesn't apply RLS
to DELETE events, so every subscriber would learn who left any board. The app
opens one channel per board, filtered by `board_id=eq.<id>`, applies row
changes in place, and runs a delta read on reconnect (the member list refreshes
on focus/foreground).
