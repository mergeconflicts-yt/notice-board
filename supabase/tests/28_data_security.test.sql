-- Data-security hardening (migration 20261210000030_data_security).
-- Covers: removed items are not directly readable, tombstones are content-free,
-- list entries follow their parent, removed photos stop resolving, and draft
-- pack art is hidden from direct reads.
begin;
select plan(24);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated'), -- owner
  ('a0000000-0000-0000-0000-0000000000a2', 'authenticated', 'authenticated'), -- member
  ('a0000000-0000-0000-0000-0000000000a3', 'authenticated', 'authenticated'); -- stranger

insert into public.boards (id, name, created_by) values
  ('b0000000-0000-0000-0000-0000000000a1', 'Security board',
   'a0000000-0000-0000-0000-0000000000a1');
insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-0000000000a1', 'owner'),
  ('b0000000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-0000000000a2', 'member');

-- Live, removed and expired rows. Photo paths use the real <board>/<item>/file
-- shape (the table check requires UUID segments).
insert into public.items (id, board_id, type, body, photo_path, keep_until, created_by) values
  ('c0000000-0000-0000-0000-0000000000a1', 'b0000000-0000-0000-0000-0000000000a1',
   'photo', 'live photo',
   'b0000000-0000-0000-0000-0000000000a1/c0000000-0000-0000-0000-0000000000a1/photo.jpg',
   null, 'a0000000-0000-0000-0000-0000000000a1'),
  ('c0000000-0000-0000-0000-0000000000a2', 'b0000000-0000-0000-0000-0000000000a1',
   'photo', 'member removed photo',
   'b0000000-0000-0000-0000-0000000000a1/c0000000-0000-0000-0000-0000000000a2/photo.jpg',
   null, 'a0000000-0000-0000-0000-0000000000a2'),
  ('c0000000-0000-0000-0000-0000000000a3', 'b0000000-0000-0000-0000-0000000000a1',
   'note', 'owner removed note', null, null, 'a0000000-0000-0000-0000-0000000000a2'),
  ('c0000000-0000-0000-0000-0000000000a4', 'b0000000-0000-0000-0000-0000000000a1',
   'note', 'expired note', null, now() - interval '1 hour',
   'a0000000-0000-0000-0000-0000000000a1'),
  ('c0000000-0000-0000-0000-0000000000a5', 'b0000000-0000-0000-0000-0000000000a1',
   'list', null, null, null, 'a0000000-0000-0000-0000-0000000000a2'),
  ('c0000000-0000-0000-0000-0000000000a6', 'b0000000-0000-0000-0000-0000000000a1',
   'list', null, null, null, 'a0000000-0000-0000-0000-0000000000a2');

insert into public.list_entries (id, item_id, board_id, text, position, created_by) values
  ('d0000000-0000-0000-0000-0000000000a1', 'c0000000-0000-0000-0000-0000000000a5',
   'b0000000-0000-0000-0000-0000000000a1', 'live entry', 0,
   'a0000000-0000-0000-0000-0000000000a2'),
  ('d0000000-0000-0000-0000-0000000000a2', 'c0000000-0000-0000-0000-0000000000a6',
   'b0000000-0000-0000-0000-0000000000a1', 'removed entry', 0,
   'a0000000-0000-0000-0000-0000000000a2');

insert into storage.objects (bucket_id, name, owner) values
  ('board-photos',
   'b0000000-0000-0000-0000-0000000000a1/c0000000-0000-0000-0000-0000000000a1/photo.jpg',
   'a0000000-0000-0000-0000-0000000000a1'),
  ('board-photos',
   'b0000000-0000-0000-0000-0000000000a1/c0000000-0000-0000-0000-0000000000a2/photo.jpg',
   'a0000000-0000-0000-0000-0000000000a2');

insert into public.pack_catalog (id, kind, name, status) values
  ('sec_art_pack', 'theme', 'Security art pack', 'live');
insert into public.pack_art (art_id, pack_id, kind, label, path, status, sort) values
  ('sec_live_art', 'sec_art_pack', 'magnet', 'Live art', 'packs/sec/live.png', 'live', 1),
  ('sec_draft_art', 'sec_art_pack', 'magnet', 'Draft art', 'packs/sec/draft.png', 'draft', 2);

-- Remove one item as the member, one as the owner; both write tombstones.
update public.items
set deleted_at = now(), deleted_by = 'a0000000-0000-0000-0000-0000000000a2'
where id in ('c0000000-0000-0000-0000-0000000000a2', 'c0000000-0000-0000-0000-0000000000a6');
update public.items
set deleted_at = now(), deleted_by = 'a0000000-0000-0000-0000-0000000000a1'
where id = 'c0000000-0000-0000-0000-0000000000a3';

-- ---------------------------------------------------------------------------
-- Member view
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000a2', true);
set role authenticated;

select is(
  (select count(*)::integer from public.items
    where board_id = 'b0000000-0000-0000-0000-0000000000a1'),
  2, 'member sees only live items');
select is(
  (select count(*)::integer from public.items
    where id = 'c0000000-0000-0000-0000-0000000000a2'),
  0, 'removed item content is not directly readable');
select is(
  (select count(*)::integer from public.items
    where id = 'c0000000-0000-0000-0000-0000000000a3'),
  0, 'owner-removed item is not directly readable');
select is(
  (select count(*)::integer from public.item_removals
    where board_id = 'b0000000-0000-0000-0000-0000000000a1'),
  3, 'content-free removal tombstones are visible');
select is(
  (select count(*)::integer from public.list_entries
    where item_id = 'c0000000-0000-0000-0000-0000000000a6'),
  0, 'entries of a removed list are hidden');
select is(
  (select count(*)::integer from public.list_entries
    where board_id = 'b0000000-0000-0000-0000-0000000000a1'),
  1, 'only live list entries are readable');
select is(
  (select count(*)::integer from public.list_removed_items(
    'b0000000-0000-0000-0000-0000000000a1')),
  2, 'member sees only the posts they removed');
select is(
  (select count(*)::integer from public.list_removed_items(
    'b0000000-0000-0000-0000-0000000000a1')
    where id = 'c0000000-0000-0000-0000-0000000000a3'),
  0, 'member cannot list an owner-removed post');

select is(
  (select count(*)::integer from storage.objects
    where bucket_id = 'board-photos'
      and name = 'b0000000-0000-0000-0000-0000000000a1/c0000000-0000-0000-0000-0000000000a1/photo.jpg'),
  1, 'live item photo is readable');
select is(
  (select count(*)::integer from storage.objects
    where bucket_id = 'board-photos'
      and name = 'b0000000-0000-0000-0000-0000000000a1/c0000000-0000-0000-0000-0000000000a2/photo.jpg'),
  0, 'removed item photo is not readable');

select is(
  (select count(*)::integer from public.pack_art where pack_id = 'sec_art_pack'),
  1, 'direct pack_art reads return live art only');
select is(
  (select count(*)::integer from public.pack_art
    where art_id = 'sec_draft_art'),
  0, 'draft art in a live pack is hidden');
select ok(public.item_is_live('c0000000-0000-0000-0000-0000000000a1'),
  'live item helper is true');
select ok(not public.item_is_live('c0000000-0000-0000-0000-0000000000a2'),
  'removed item helper is false');
select ok(not public.item_is_live('c0000000-0000-0000-0000-0000000000a4'),
  'expired item helper is false');
reset role;

-- Owner sees every removed post.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000a1', true);
set role authenticated;
select is(
  (select count(*)::integer from public.list_removed_items(
    'b0000000-0000-0000-0000-0000000000a1')),
  3, 'owner sees every removed post');
reset role;

-- Restoring a post drops its tombstone and makes its photo readable again.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000a2', true);
set role authenticated;
select lives_ok(
  $$select public.restore_item('c0000000-0000-0000-0000-0000000000a2')$$,
  'member restores their own removed post');
select is(
  (select count(*)::integer from public.item_removals
    where item_id = 'c0000000-0000-0000-0000-0000000000a2'),
  0, 'the tombstone is removed on restore');
select is(
  (select body from public.items
    where id = 'c0000000-0000-0000-0000-0000000000a2'),
  'member removed photo', 'the restored post is readable again');
select is(
  (select count(*)::integer from storage.objects
    where bucket_id = 'board-photos'
      and name = 'b0000000-0000-0000-0000-0000000000a1/c0000000-0000-0000-0000-0000000000a2/photo.jpg'),
  1, 'the restored photo is readable again');
reset role;

-- Stranger sees neither content nor tombstones.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000a3', true);
set role authenticated;
select is(
  (select count(*)::integer from public.item_removals
    where board_id = 'b0000000-0000-0000-0000-0000000000a1'),
  0, 'stranger sees no tombstones');
select is(
  (select count(*)::integer from public.items
    where board_id = 'b0000000-0000-0000-0000-0000000000a1'),
  0, 'stranger sees no items');

select ok(
  (select 'search_path=""' = any(p.proconfig)
    from pg_proc p
    where p.oid = 'public.store_apply(uuid,text[],boolean,text,text,bigint,text)'::regprocedure),
  'store_apply pins an empty search_path');
select ok(
  (select 'search_path=""' = any(p.proconfig)
    from pg_proc p
    where p.oid = 'public.store_transfer(uuid,uuid,bigint)'::regprocedure),
  'store_transfer pins an empty search_path');

reset role;
select * from finish();
rollback;
