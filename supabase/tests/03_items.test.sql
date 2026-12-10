-- Phase 1d: item RPCs — validation, authorship, versions, lifetimes.
-- Roles: O owner/author, M member, S stranger.
begin;
select plan(115);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-000000000021', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-000000000022', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-000000000023', 'authenticated', 'authenticated');
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000021', true);
set role authenticated;
select lives_ok($$select public.create_board('Items', 'sage')$$, 'board created');
reset role;
create temp table t_b as
  select id from public.boards where name = 'Items' limit 1;
grant select on t_b to authenticated;
insert into public.board_members (board_id, user_id, role)
select id, 'a0000000-0000-0000-0000-000000000022', 'member' from t_b;

-- post_item validation and defaults, as O.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000021', true);
set role authenticated;
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000021', (select id from t_b),
    'note', 'butter', 'hello', null, null, null, null, false, null)$$,
  'post note');
select ok(
  (select keep_until > now() + interval '6 days' and keep_until < now() + interval '8 days'
   from public.items where id = 'c0000000-0000-0000-0000-000000000021'),
  'note keep_until is 7 days');
select is(
  (select created_by from public.items where id = 'c0000000-0000-0000-0000-000000000021'),
  'a0000000-0000-0000-0000-000000000021', 'item attributed to poster');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000022', (select id from t_b),
    'note', 'butter', '   ', null, null, null, null, false, null)$$,
  'P0001', 'invalid_input', 'blank note rejected');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000023', (select id from t_b),
    'date', 'butter', null, 'Party', null, null, null, false, null)$$,
  'P0001', 'invalid_input', 'dateless date rejected');
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000024', (select id from t_b),
    'date', 'sky', null, 'Party', '2026-10-02T15:00:00Z', 'Park', null, false, null)$$,
  'post date');
-- Inspect as the table owner: this fixed date is already in the past, so the
-- live-only items policy would hide it from an authenticated reader.
reset role;
select is(
  (select keep_until from public.items where id = 'c0000000-0000-0000-0000-000000000024'),
  '2026-10-03T00:00:00+00'::timestamptz, 'date keep_until is the day after the event');
set role authenticated;
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000025', (select id from t_b),
    'photo', 'paper', 'cap', null, null, null, null, false, null)$$,
  'P0001', 'invalid_input', 'pathless photo rejected');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000025', (select id from t_b),
    'photo', 'paper', 'cap', null, null, null, 'other-board/c0000000-0000-0000-0000-000000000025/f.jpg', false, null)$$,
  'P0001', 'invalid_input', 'foreign photo path rejected');
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000025', (select id from t_b),
    'photo', 'paper', 'cap', null, null, null,
    public.start_photo_upload((select id from t_b), 'c0000000-0000-0000-0000-000000000025'),
    false, null)$$,
  'post photo with an intent path');
select ok(
  (select keep_until > now() + interval '13 days' and keep_until < now() + interval '15 days'
   from public.items where id = 'c0000000-0000-0000-0000-000000000025'),
  'photo keep_until is 14 days');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000026', (select id from t_b),
    'note', 'butter', 'hi', null, null, null, null, false, '[{"id":"d0000000-0000-0000-0000-000000000021","text":"x"}]')$$,
  'P0001', 'invalid_input', 'entries rejected for non-lists');
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000021', (select id from t_b),
    'note', 'sky', 'CHANGED', null, null, null, null, false, null)$$,
  'repost with same id succeeds');
select is(
  (select body from public.items where id = 'c0000000-0000-0000-0000-000000000021'),
  'hello', 'first write wins on id reuse');
select is(
  (select count(*)::integer from public.items where id = 'c0000000-0000-0000-0000-000000000021'),
  1, 'no duplicate row on repost');
reset role;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000023', true);
set role authenticated;
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000027', (select id from t_b),
    'note', 'butter', 'sneak', null, null, null, null, false, null)$$,
  'P0001', 'not_member', 'stranger cannot post');
reset role;

-- Null/oversize input raises invalid_input, never a raw Postgres error.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000021', true);
set role authenticated;
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000030', (select id from t_b),
    null, 'butter', 'x', null, null, null, null, false, null)$$,
  'P0001', 'invalid_input', 'null type rejected');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000030', (select id from t_b),
    'note', null, 'x', null, null, null, null, false, null)$$,
  'P0001', 'invalid_input', 'null color rejected');
select throws_ok(
  $$select public.post_item(null, (select id from t_b),
    'note', 'butter', 'x', null, null, null, null, false, null)$$,
  'P0001', 'invalid_input', 'null item id rejected');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000030', (select id from t_b),
    'note', 'butter', repeat('x', 2001), null, null, null, null, false, null)$$,
  'P0001', 'invalid_input', 'oversize body rejected');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000030', (select id from t_b),
    'note', 'butter', 'x', repeat('t', 121), null, null, null, false, null)$$,
  'P0001', 'invalid_input', 'oversize title rejected');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000031', (select id from t_b),
    'list', 'paper', null, 'Bad', null, null, null, false, '[{"text":"no id"}]')$$,
  'P0001', 'invalid_input', 'entry without an id rejected');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000032', (select id from t_b),
    'list', 'paper', null, 'Bad', null, null, null, false,
    '[{"id":"000000000000000000000000000000000000","text":"x"}]')$$,
  'P0001', 'invalid_input', 'malformed 36-char entry id rejected');
select throws_ok(
  $$select public.edit_item('c0000000-0000-0000-0000-000000000021', 1, 'x', null, null, null, null)$$,
  'P0001', 'invalid_input', 'null color on edit rejected');
select throws_ok(
  $$select public.set_pinned('c0000000-0000-0000-0000-000000000021', null)$$,
  'P0001', 'invalid_input', 'null pinned rejected');
select throws_ok(
  $$select public.set_done('c0000000-0000-0000-0000-000000000021', null)$$,
  'P0001', 'invalid_input', 'null done rejected');
reset role;

-- edit_item authorship and versions, as O (author) and M (non-author).
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000022', true);
set role authenticated;
select throws_ok(
  $$select public.edit_item('c0000000-0000-0000-0000-000000000021', 1, 'sneak', null, null, null, 'butter')$$,
  'P0001', 'not_author', 'non-author cannot edit text');
select lives_ok(
  $$select public.set_pinned('c0000000-0000-0000-0000-000000000021', true)$$,
  'non-author can pin');
select lives_ok(
  $$select public.set_pinned('c0000000-0000-0000-0000-000000000021', false)$$,
  'non-author can unpin');
select ok(
  (select pinned = false and keep_until > now() + interval '6 days'
   from public.items where id = 'c0000000-0000-0000-0000-000000000021'),
  'unpin restores the type default');
select throws_ok(
  $$select public.set_done('c0000000-0000-0000-0000-000000000025', true)$$,
  'P0001', 'invalid_input', 'photos cannot be marked done');
reset role;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000021', true);
set role authenticated;
select lives_ok(
  $$select public.edit_item('c0000000-0000-0000-0000-000000000021', 3, 'hello!', null, null, null, 'blush')$$,
  'author edits');
select is(
  (select body || '/' || color::text || '/' || version::text from public.items
   where id = 'c0000000-0000-0000-0000-000000000021'),
  'hello!/blush/4', 'edit persists with version bump');
select throws_ok(
  $$select public.edit_item('c0000000-0000-0000-0000-000000000021', 1, 'stale', null, null, null, 'butter')$$,
  'P0001', 'version_conflict', 'stale version rejected');
select lives_ok(
  $$select public.set_done('c0000000-0000-0000-0000-000000000021', true)$$,
  'author marks done');
select ok(
  (select done_by = 'a0000000-0000-0000-0000-000000000021'
      and keep_until > now() and keep_until < now() + interval '3 days'
   from public.items where id = 'c0000000-0000-0000-0000-000000000021'),
  'done stamps actor with 2-day keep');
select lives_ok(
  $$select public.set_done('c0000000-0000-0000-0000-000000000021', false)$$,
  'author undoes done');
select ok(
  (select done_at is null and done_by is null and keep_until > now() + interval '6 days'
   from public.items where id = 'c0000000-0000-0000-0000-000000000021'),
  'undo restores the type default');
select lives_ok(
  $$select public.keep_longer('c0000000-0000-0000-0000-000000000021')$$,
  'keep longer');
select ok(
  (select keep_until > now() + interval '13 days'
   from public.items where id = 'c0000000-0000-0000-0000-000000000021'),
  'keep extended by 7 days');
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000028', (select id from t_b),
    'list', 'paper', null, 'Tasks', null, null, null, false, null)$$,
  'post list');
select throws_ok(
  $$select public.keep_longer('c0000000-0000-0000-0000-000000000028')$$,
  'P0001', 'invalid_input', 'lists cannot keep longer');
select lives_ok(
  $$select public.set_pinned('c0000000-0000-0000-0000-000000000028', true)$$,
  'pin list');
select throws_ok(
  $$select public.keep_longer('c0000000-0000-0000-0000-000000000028')$$,
  'P0001', 'invalid_input', 'pinned items cannot keep longer');
select lives_ok(
  $$select public.remove_item('c0000000-0000-0000-0000-000000000028')$$,
  'remove list');
reset role;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000023', true);
set role authenticated;
select throws_ok(
  $$select public.edit_item('c0000000-0000-0000-0000-000000000021', 5, 'sneak', null, null, null, 'butter')$$,
  'P0001', 'not_member', 'stranger cannot edit');
reset role;
-- Owner may remove a member's post.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000022', true);
set role authenticated;
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000029', (select id from t_b),
    'note', 'butter', 'mine', null, null, null, null, false, null)$$,
  'member posts a note');
reset role;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000021', true);
set role authenticated;
select lives_ok(
  $$select public.remove_item('c0000000-0000-0000-0000-000000000029')$$,
  'owner removes a member''s post');
select lives_ok(
  $$select public.restore_item('c0000000-0000-0000-0000-000000000029')$$,
  'owner restores it');
reset role;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000022', true);
set role authenticated;
select throws_ok(
  $$select public.remove_item('c0000000-0000-0000-0000-000000000021')$$,
  'P0001', 'not_allowed', 'member cannot remove another member''s post');
reset role;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000021', true);
set role authenticated;
select lives_ok(
  $$select public.remove_item('c0000000-0000-0000-0000-000000000021')$$,
  'author removes');
select is(
  (select count(*)::integer from public.visible_items where id = 'c0000000-0000-0000-0000-000000000021'),
  0, 'removed item hidden from the board view');
select is(
  (select count(*)::integer from public.list_removed_items((select id from t_b))),
  2, 'removed items listed for restore');
reset role;
-- Age one removal past the restore window (superuser setup).
update public.items
set deleted_at = now() - interval '31 days'
where id = 'c0000000-0000-0000-0000-000000000028';
update public.items
set keep_until = now() - interval '1 day'
where id = 'c0000000-0000-0000-0000-000000000021';
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000021', true);
set role authenticated;
select throws_ok(
  $$select public.restore_item('c0000000-0000-0000-0000-000000000028')$$,
  'P0001', 'invalid_input', 'restore after 30 days rejected');
select throws_ok(
  $$select public.edit_item('c0000000-0000-0000-0000-000000000021', 8, 'sneak', null, null, null, 'butter')$$,
  'P0001', 'not_found', 'removed items cannot be edited');
select lives_ok(
  $$select public.restore_item('c0000000-0000-0000-0000-000000000021')$$,
  'restore within window');
select ok(
  (select deleted_at is null and keep_until > now() and keep_until < now() + interval '3 days'
   from public.items where id = 'c0000000-0000-0000-0000-000000000021'),
  'restore refreshes a lapsed keep_until');
select is(
  (select count(*)::integer from public.visible_items where id = 'c0000000-0000-0000-0000-000000000021'),
  1, 'restored item visible again');
select lives_ok(
  $$select public.edit_item('c0000000-0000-0000-0000-000000000024', 1, null, 'Party!', (now() + interval '2 days'), 'Beach', 'sky')$$,
  'edit date');
select is(
  (select keep_until from public.items where id = 'c0000000-0000-0000-0000-000000000024'),
  (date_trunc('day', now() + interval '2 days') + interval '1 day'), 'date edit recomputes keep_until');
reset role;

-- Pinning & done interactions.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000021', true);
set role authenticated;
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000091', (select id from t_b),
    'note', 'butter', 'pin me', null, null, null, null, false, null)$$,
  'post note for pin tests');
select lives_ok(
  $$select public.set_pinned('c0000000-0000-0000-0000-000000000091', true)$$,
  'pin the note');
select lives_ok(
  $$select public.set_done('c0000000-0000-0000-0000-000000000091', true)$$,
  'mark the pinned note done');
select ok(
  (select pinned and keep_until is null from public.items
   where id = 'c0000000-0000-0000-0000-000000000091'),
  'a pinned done note still stays forever');
select lives_ok(
  $$select public.set_pinned('c0000000-0000-0000-0000-000000000091', false)$$,
  'unpin the done note');
select ok(
  (select keep_until > done_at + interval '1 day 23 hours'
      and keep_until < done_at + interval '2 days 1 hour'
   from public.items where id = 'c0000000-0000-0000-0000-000000000091'),
  'unpinning a done note keeps its 2-day done window');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000092', (select id from t_b),
    'note', 'butter', 'sneaky', null, null, null,
    'b0000000-0000-0000-0000-000000000099/c0000000-0000-0000-0000-000000000092/x.jpg', false, null)$$,
  'P0001', 'invalid_input', 'a note cannot carry a photo path');

-- Editing a note must not undo "keep longer" (only dates recompute expiry).
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000093', (select id from t_b),
    'note', 'butter', 'keep', null, null, null, null, false, null)$$,
  'post a note to keep longer');
select lives_ok(
  $$select public.keep_longer('c0000000-0000-0000-0000-000000000093')$$,
  'keep it longer');
select ok(
  (select keep_until > now() + interval '13 days' from public.items
   where id = 'c0000000-0000-0000-0000-000000000093'),
  'keep_longer extends the lifetime');
select lives_ok(
  $$select public.edit_item('c0000000-0000-0000-0000-000000000093', 2, 'edited', null, null, null, 'butter')$$,
  'edit the note');
select ok(
  (select keep_until > now() + interval '13 days' from public.items
   where id = 'c0000000-0000-0000-0000-000000000093'),
  'editing the note keeps the extended lifetime');

-- A pinned date that is done must still never expire (pinned beats done).
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000094', (select id from t_b),
    'date', 'sky', null, 'Party', '2026-12-01T10:00:00Z', null, null, false, null)$$,
  'post a date');
select lives_ok($$select public.set_pinned('c0000000-0000-0000-0000-000000000094', true)$$, 'pin the date');
select lives_ok($$select public.set_done('c0000000-0000-0000-0000-000000000094', true)$$, 'mark the date done');
select lives_ok(
  $$select public.edit_item('c0000000-0000-0000-0000-000000000094', 3, null, 'Party!', '2026-12-02T10:00:00Z', null, 'sky')$$,
  'edit the pinned done date');
select ok(
  (select keep_until is null from public.items where id = 'c0000000-0000-0000-0000-000000000094'),
  'a pinned done date still never expires');

-- Re-posting an existing item id must not attach new entries to it.
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000095', (select id from t_b),
    'list', 'paper', null, 'Once', null, null, null, false,
    '[{"id":"d0000000-0000-0000-0000-000000000003","text":"first"}]')$$,
  'post a list');
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-000000000095', (select id from t_b),
    'list', 'paper', null, 'Once', null, null, null, false,
    '[{"id":"d0000000-0000-0000-0000-000000000004","text":"second"}]')$$,
  're-post the same list id');
select is(
  (select count(*)::integer from public.list_entries
   where item_id = 'c0000000-0000-0000-0000-000000000095'),
  1, 're-post does not attach entries to the existing item');

-- ---------------------------------------------------------------------------
-- Hardening: finite/per-type fields, stale unpin/undo floors, keep_longer
-- cap, idempotent no-ops, and date edits that keep an extended lifetime.
-- ---------------------------------------------------------------------------

-- Non-finite or wrong-type fields are rejected as invalid_input.
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-0000000000a6', (select id from t_b),
    'date', 'sky', null, 'Far', 'infinity', null, null, false, null)$$,
  'P0001', 'invalid_input', 'infinite event_at rejected');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-0000000000a7', (select id from t_b),
    'note', 'butter', 'x', null, '2027-01-01T00:00:00Z', null, null, false, null)$$,
  'P0001', 'invalid_input', 'a note cannot carry event_at');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-0000000000a8', (select id from t_b),
    'note', 'butter', 'x', 'Title', null, null, null, false, null)$$,
  'P0001', 'invalid_input', 'a note cannot carry a title');
select throws_ok(
  $$select public.post_item('c0000000-0000-0000-0000-0000000000a9', (select id from t_b),
    'note', 'butter', 'x', null, null, 'Park', null, false, null)$$,
  'P0001', 'invalid_input', 'a note cannot carry a place');

-- Unpinning an old done item floors its lifetime at now + 2 days.
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-0000000000a1', (select id from t_b),
    'note', 'butter', 'stale done', null, null, null, null, false, null)$$,
  'post note for stale-unpin test');
select lives_ok($$select public.set_pinned('c0000000-0000-0000-0000-0000000000a1', true)$$, 'pin it');
select lives_ok($$select public.set_done('c0000000-0000-0000-0000-0000000000a1', true)$$, 'mark it done');
reset role;
update public.items
set done_at = now() - interval '10 days'
where id = 'c0000000-0000-0000-0000-0000000000a1';
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000021', true);
set role authenticated;
select lives_ok(
  $$select public.set_pinned('c0000000-0000-0000-0000-0000000000a1', false)$$,
  'unpin the stale done item');
select ok(
  (select keep_until > now() + interval '1 day 23 hours'
      and keep_until < now() + interval '2 days 1 hour'
   from public.items where id = 'c0000000-0000-0000-0000-0000000000a1'),
  'unpinning floors the lifetime at now + 2 days');

-- keep_longer cannot extend an item beyond 30 days from now.
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-0000000000a2', (select id from t_b),
    'note', 'butter', 'cap me', null, null, null, null, false, null)$$,
  'post note for the cap test');
select lives_ok($$select public.keep_longer('c0000000-0000-0000-0000-0000000000a2')$$, 'keep longer 1');
select lives_ok($$select public.keep_longer('c0000000-0000-0000-0000-0000000000a2')$$, 'keep longer 2');
select lives_ok($$select public.keep_longer('c0000000-0000-0000-0000-0000000000a2')$$, 'keep longer 3');
select lives_ok($$select public.keep_longer('c0000000-0000-0000-0000-0000000000a2')$$, 'keep longer 4');
select lives_ok($$select public.keep_longer('c0000000-0000-0000-0000-0000000000a2')$$, 'keep longer 5');
select ok(
  (select keep_until > now() + interval '29 days'
      and keep_until < now() + interval '30 days 1 minute'
   from public.items where id = 'c0000000-0000-0000-0000-0000000000a2'),
  'keep_longer is capped at now + 30 days');
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-0000000000aa', (select id from t_b),
    'date', 'sky', null, 'Next year', '2027-06-01T10:00:00Z', null, null, false, null)$$,
  'post a far-future date');
select lives_ok($$select public.keep_longer('c0000000-0000-0000-0000-0000000000aa')$$, 'keep longer on a far date');
select is(
  (select keep_until from public.items where id = 'c0000000-0000-0000-0000-0000000000aa'),
  '2027-06-02T00:00:00+00'::timestamptz, 'keep_longer never shortens a far-future date');

-- Repeating a state change is a no-op.
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-0000000000a3', (select id from t_b),
    'note', 'butter', 'done once', null, null, null, null, false, null)$$,
  'post note for done-idempotency');
select lives_ok($$select public.set_done('c0000000-0000-0000-0000-0000000000a3', true)$$, 'mark done');
select is(
  (select version from public.items where id = 'c0000000-0000-0000-0000-0000000000a3'),
  2, 'done bumps the version');
select lives_ok($$select public.set_done('c0000000-0000-0000-0000-0000000000a3', true)$$, 're-mark done');
select is(
  (select version from public.items where id = 'c0000000-0000-0000-0000-0000000000a3'),
  2, 're-marking done is a no-op');
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-0000000000a4', (select id from t_b),
    'note', 'butter', 'never changed', null, null, null, null, false, null)$$,
  'post note for pin/undo idempotency');
select lives_ok($$select public.set_pinned('c0000000-0000-0000-0000-0000000000a4', false)$$, 'unpin an unpinned note');
select is(
  (select version from public.items where id = 'c0000000-0000-0000-0000-0000000000a4'),
  1, 'unpin on an unpinned note is a no-op');
select lives_ok($$select public.set_done('c0000000-0000-0000-0000-0000000000a4', false)$$, 'undo a not-done note');
select is(
  (select version from public.items where id = 'c0000000-0000-0000-0000-0000000000a4'),
  1, 'undo on a not-done note is a no-op');

-- Editing a date only recomputes the lifetime when the event changes.
select lives_ok(
  $$select public.post_item('c0000000-0000-0000-0000-0000000000a5', (select id from t_b),
    'date', 'sky', null, 'Far Away', '2027-03-01T10:00:00Z', 'Park', null, false, null)$$,
  'post date for the keep-longer edit test');
reset role;
update public.items
set keep_until = now() + interval '20 days'
where id = 'c0000000-0000-0000-0000-0000000000a5';
create temp table t_date_keep as
  select keep_until from public.items where id = 'c0000000-0000-0000-0000-0000000000a5';
grant select on t_date_keep to authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000021', true);
set role authenticated;
select lives_ok(
  $$select public.edit_item('c0000000-0000-0000-0000-0000000000a5', 1, null, 'Far Away!', '2027-03-01T10:00:00Z', 'Park', 'sky')$$,
  'edit the date title without changing the event');
select is(
  (select keep_until from public.items where id = 'c0000000-0000-0000-0000-0000000000a5'),
  (select keep_until from t_date_keep),
  'editing without a new event keeps the existing lifetime');
select lives_ok(
  $$select public.edit_item('c0000000-0000-0000-0000-0000000000a5', 2, null, 'Moved', '2027-04-01T10:00:00Z', 'Park', 'sky')$$,
  'edit the date event');
select is(
  (select keep_until from public.items where id = 'c0000000-0000-0000-0000-0000000000a5'),
  '2027-04-02T00:00:00+00'::timestamptz, 'a changed event recomputes the expiry');
reset role;

select * from finish();
rollback;
