-- Load hardening (migration 20261210000031_load_hardening).
-- Indexes, list-lifetime no-op, board caps, store-event retention.
begin;
select plan(20);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::integer from pg_indexes
    where schemaname = 'public' and indexname = 'items_photo_path_idx'),
  1, 'items.photo_path has an index');
select is(
  (select count(*)::integer from pg_indexes
    where schemaname = 'public' and indexname = 'list_entries_board_position_idx'),
  1, 'board entry pagination has an index');

-- ---------------------------------------------------------------------------
-- run_list_lifetime: no writes when keep_until does not change
-- ---------------------------------------------------------------------------
insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-000000000091', 'authenticated', 'authenticated');
insert into public.boards (id, name, created_by) values
  ('b0000000-0000-0000-0000-000000000091', 'Load board',
   'a0000000-0000-0000-0000-000000000091');
insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-000000000091', 'a0000000-0000-0000-0000-000000000091', 'owner');

insert into public.items (id, board_id, type, title, pinned, keep_until, updated_at, created_by) values
  ('c0000000-0000-0000-0000-000000000091', 'b0000000-0000-0000-0000-000000000091',
   'list', 'Pinned', true, null, now() - interval '1 hour',
   'a0000000-0000-0000-0000-000000000091'),
  ('c0000000-0000-0000-0000-000000000092', 'b0000000-0000-0000-0000-000000000091',
   'list', 'Open', false, null, now() - interval '1 hour',
   'a0000000-0000-0000-0000-000000000091'),
  ('c0000000-0000-0000-0000-000000000093', 'b0000000-0000-0000-0000-000000000091',
   'list', 'Done', false, null, now() - interval '1 hour',
   'a0000000-0000-0000-0000-000000000091');
insert into public.list_entries (id, item_id, board_id, text, position, checked_at, created_by) values
  ('d0000000-0000-0000-0000-000000000091', 'c0000000-0000-0000-0000-000000000092',
   'b0000000-0000-0000-0000-000000000091', 'open', 0, null,
   'a0000000-0000-0000-0000-000000000091'),
  ('d0000000-0000-0000-0000-000000000092', 'c0000000-0000-0000-0000-000000000093',
   'b0000000-0000-0000-0000-000000000091', 'done', 0, now(),
   'a0000000-0000-0000-0000-000000000091');

alter table public.items disable trigger trg_touch_items_updated_at;
update public.items
set updated_at = now() - interval '1 hour'
where id in (
  'c0000000-0000-0000-0000-000000000091',
  'c0000000-0000-0000-0000-000000000092',
  'c0000000-0000-0000-0000-000000000093'
);
alter table public.items enable trigger trg_touch_items_updated_at;

select public.run_list_lifetime('c0000000-0000-0000-0000-000000000091');
select public.run_list_lifetime('c0000000-0000-0000-0000-000000000092');
select public.run_list_lifetime('c0000000-0000-0000-0000-000000000093');

select ok(
  (select updated_at < now() - interval '30 minutes'
   from public.items where id = 'c0000000-0000-0000-0000-000000000091'),
  'a pinned list does not write on a tick');
select ok(
  (select updated_at < now() - interval '30 minutes'
   from public.items where id = 'c0000000-0000-0000-0000-000000000092'),
  'an unchecked list does not write on a tick');
select ok(
  (select keep_until > now() and keep_until < now() + interval '3 days'
   from public.items where id = 'c0000000-0000-0000-0000-000000000093'),
  'a completed list still gets its 2-day lifetime');
select ok(
  (select updated_at > now() - interval '1 minute'
   from public.items where id = 'c0000000-0000-0000-0000-000000000093'),
  'a real lifetime change bumps updated_at');

-- ---------------------------------------------------------------------------
-- Board cap: 500 live items
-- ---------------------------------------------------------------------------
insert into public.items (id, board_id, type, body, created_by)
values ('c0000000-0000-0000-0000-000000000094', 'b0000000-0000-0000-0000-000000000091',
        'note', 'known', 'a0000000-0000-0000-0000-000000000091');
insert into public.items (id, board_id, type, body, created_by)
select extensions.gen_random_uuid(), 'b0000000-0000-0000-0000-000000000091',
       'note', 'filler', 'a0000000-0000-0000-0000-000000000091'
from generate_series(1, 496);

select is(
  (select count(*)::integer from public.items
    where board_id = 'b0000000-0000-0000-0000-000000000091'
      and deleted_at is null
      and (keep_until is null or keep_until > now())),
  500, 'the board has 500 live items');

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000091', true);
set role authenticated;
select throws_ok(
  $$select public.post_item(
      extensions.gen_random_uuid(), 'b0000000-0000-0000-0000-000000000091',
      'note', 'butter', 'one more', null, null, null, null, false, null)$$,
  'P0001', 'board_full', 'a new item is refused at the 500-item cap');
select lives_ok(
  $$select public.post_item(
      'c0000000-0000-0000-0000-000000000094', 'b0000000-0000-0000-0000-000000000091',
      'note', 'butter', 'retry', null, null, null, null, false, null)$$,
  'retrying an existing item still succeeds at the cap');
reset role;

-- ---------------------------------------------------------------------------
-- Board cap: 20 members
-- ---------------------------------------------------------------------------
insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-000000000092', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-000000000093', 'authenticated', 'authenticated');
insert into public.boards (id, name, created_by) values
  ('b0000000-0000-0000-0000-000000000092', 'Full board',
   'a0000000-0000-0000-0000-000000000092');
insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-000000000092', 'a0000000-0000-0000-0000-000000000092', 'owner');

create temp table t_extra_members as
  select extensions.gen_random_uuid() as id from generate_series(1, 19);
insert into auth.users (id, aud, role)
select id, 'authenticated', 'authenticated' from t_extra_members;
insert into public.board_members (board_id, user_id, role)
select 'b0000000-0000-0000-0000-000000000092', id, 'member' from t_extra_members;

select is(
  (select count(*)::integer from public.board_members
    where board_id = 'b0000000-0000-0000-0000-000000000092'),
  20, 'the board has 20 members');

insert into public.invites (board_id, token_hash, code_hash, secret_enc, expires_at) values
  ('b0000000-0000-0000-0000-000000000092',
   extensions.digest('full-board-token', 'sha256'),
   extensions.digest('FULLBOARD', 'sha256'),
   extensions.gen_random_bytes(16), now() + interval '1 day');

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000093', true);
set role authenticated;
select throws_ok(
  $$select public.accept_invite('full-board-token', null)$$,
  'P0001', 'board_member_limit', 'a 21st member is refused');
reset role;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000092', true);
set role authenticated;
select is(
  public.accept_invite('full-board-token', null),
  'b0000000-0000-0000-0000-000000000092'::uuid,
  'an existing member re-accepting stays idempotent at the cap');
reset role;

-- ---------------------------------------------------------------------------
-- Orphan photo listing (purge no longer walks the bucket)
-- ---------------------------------------------------------------------------
insert into public.items (id, board_id, type, photo_path, created_by) values
  ('c0000000-0000-0000-0000-000000000095', 'b0000000-0000-0000-0000-000000000092',
   'photo',
   'b0000000-0000-0000-0000-000000000092/c0000000-0000-0000-0000-000000000095/kept.jpg',
   'a0000000-0000-0000-0000-000000000092');
insert into storage.objects (bucket_id, name, owner, created_at) values
  ('board-photos',
   'b0000000-0000-0000-0000-000000000092/c0000000-0000-0000-0000-000000000095/kept.jpg',
   'a0000000-0000-0000-0000-000000000092', now() - interval '2 days'),
  ('board-photos',
   'b0000000-0000-0000-0000-000000000092/c0000000-0000-0000-0000-000000000095/orphan.jpg',
   'a0000000-0000-0000-0000-000000000092', now() - interval '2 days'),
  ('board-photos',
   'b0000000-0000-0000-0000-000000000092/c0000000-0000-0000-0000-000000000095/fresh.jpg',
   'a0000000-0000-0000-0000-000000000092', now());

select is(
  (select count(*)::integer from public.orphan_photo_paths(now() - interval '24 hours', 1000)),
  1, 'only the old unreferenced object is an orphan');
select is(
  (select path from public.orphan_photo_paths(now() - interval '24 hours', 1000) as p(path)),
  'b0000000-0000-0000-0000-000000000092/c0000000-0000-0000-0000-000000000095/orphan.jpg',
  'a referenced or fresh object is not returned');
select ok(
  has_function_privilege('service_role', 'public.orphan_photo_paths(timestamptz, integer)', 'execute'),
  'service_role can list orphan photos');
select ok(
  not has_function_privilege('authenticated', 'public.orphan_photo_paths(timestamptz, integer)', 'execute'),
  'authenticated cannot list orphan photos');

-- ---------------------------------------------------------------------------
-- store_events retention
-- ---------------------------------------------------------------------------
insert into public.store_events (event_id, type, event_timestamp_ms, received_at) values
  ('evt-old', 'INITIAL_PURCHASE', 1, now() - interval '100 days'),
  ('evt-new', 'INITIAL_PURCHASE', 2, now() - interval '1 day');

select is(public.purge_store_events(), 1, 'purge_store_events removes only the old event');
select is(
  (select count(*)::integer from public.store_events where event_id = 'evt-old'),
  0, 'the old event is gone');
select is(
  (select count(*)::integer from public.store_events where event_id = 'evt-new'),
  1, 'the recent event is kept');
select is(
  (select count(*)::integer from cron.job where jobname = 'purge-store-events'),
  1, 'purge-store-events is scheduled');

select * from finish();
rollback;
