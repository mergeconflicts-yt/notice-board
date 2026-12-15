-- Security hardening (migration 20261210000029_security_hardening).
-- Covers: paper author check, anonymous photo budgets, and preserving store
-- entitlements after the profile is deleted.
begin;
select plan(25);

-- ---------------------------------------------------------------------------
-- Paper style: only the author may set it, and a retry does not bump version
-- ---------------------------------------------------------------------------

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000f1', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000000f2', 'authenticated', 'authenticated');
insert into public.boards (id, name, created_by)
values ('b0000000-0000-0000-0000-0000000000f1', 'Paper board',
        'a0000000-0000-0000-0000-0000000000f1');
insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-0000000000f1', 'a0000000-0000-0000-0000-0000000000f1', 'owner'),
  ('b0000000-0000-0000-0000-0000000000f1', 'a0000000-0000-0000-0000-0000000000f2', 'member');
insert into public.pack_catalog (id, kind, name, status, spec) values
  ('sec_paper', 'theme', 'Security paper', 'live',
   '{"papers":[{"id":"gingham","name":"Gingham","bg":"#FBEFF2","ink":"#6E4550"}]}'::jsonb);
insert into public.user_entitlements (user_id, pack_id, source) values
  ('a0000000-0000-0000-0000-0000000000f1', 'sec_paper', 'promo');

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000f1', true);
set role authenticated;
select lives_ok(
  $$select public.post_item_with_paper(
      'c0000000-0000-0000-0000-0000000000f1', 'b0000000-0000-0000-0000-0000000000f1',
      'note', 'butter', 'paper note', null, null, null, null, false, null,
      'sec_paper:gingham')$$,
  'author posts a note with a paper');
reset role;

select is(
  (select paper_style from public.items where id = 'c0000000-0000-0000-0000-0000000000f1'),
  'sec_paper:gingham', 'the chosen paper is stored');
select is(
  (select version from public.items where id = 'c0000000-0000-0000-0000-0000000000f1'),
  2, 'adding the paper bumps the version once');

-- A different member re-posts the same id with a paper. The paper is validated
-- against the board (the owner's entitlement covers the board), then the
-- author check must stop the write.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000f2', true);
set role authenticated;
select throws_ok(
  $$select public.post_item_with_paper(
      'c0000000-0000-0000-0000-0000000000f1', 'b0000000-0000-0000-0000-0000000000f1',
      'note', 'butter', 'hijacked', null, null, null, null, false, null,
      'sec_paper:gingham')$$,
  'P0001', 'not_allowed', 'another member cannot repost the item with a paper');
reset role;

select is(
  (select paper_style from public.items where id = 'c0000000-0000-0000-0000-0000000000f1'),
  'sec_paper:gingham', 'the paper is unchanged after the rejected write');
select is(
  (select version from public.items where id = 'c0000000-0000-0000-0000-0000000000f1'),
  2, 'the version is unchanged after the rejected write');

-- An author retry must not bump the version again.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000f1', true);
set role authenticated;
select lives_ok(
  $$select public.post_item_with_paper(
      'c0000000-0000-0000-0000-0000000000f1', 'b0000000-0000-0000-0000-0000000000f1',
      'note', 'butter', 'paper note', null, null, null, null, false, null,
      'sec_paper:gingham')$$,
  'an author retry of the same create is a no-op');
reset role;

select is(
  (select version from public.items where id = 'c0000000-0000-0000-0000-0000000000f1'),
  2, 'the retry did not bump the version again');

-- ---------------------------------------------------------------------------
-- Anonymous photo budgets
-- ---------------------------------------------------------------------------

insert into auth.users (id, aud, role, is_anonymous) values
  ('a0000000-0000-0000-0000-0000000000e1', 'authenticated', 'authenticated', true),
  ('a0000000-0000-0000-0000-0000000000e2', 'authenticated', 'authenticated', false),
  ('a0000000-0000-0000-0000-0000000000e3', 'authenticated', 'authenticated', true),
  ('a0000000-0000-0000-0000-0000000000e4', 'authenticated', 'authenticated', true),
  ('a0000000-0000-0000-0000-0000000000e5', 'authenticated', 'authenticated', true),
  ('a0000000-0000-0000-0000-0000000000e6', 'authenticated', 'authenticated', false);
insert into public.boards (id, name, created_by)
values ('b0000000-0000-0000-0000-0000000000e1', 'Photo board',
        'a0000000-0000-0000-0000-0000000000e1');
insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e1', 'owner'),
  ('b0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e2', 'member'),
  ('b0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e3', 'member'),
  ('b0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e4', 'member'),
  ('b0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e5', 'member'),
  ('b0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e6', 'member');

-- 64 MiB is the whole anonymous account allowance (256 MiB for signed-in).
insert into public.photo_upload_intents (path, board_id, item_id, user_id, byte_size) values
  ('b0000000-0000-0000-0000-0000000000e1/a0000000-0000-0000-0000-0000000000e1/p.jpg',
   'b0000000-0000-0000-0000-0000000000e1', 'c0000000-0000-0000-0000-0000000000e1',
   'a0000000-0000-0000-0000-0000000000e1', 67108864),
  ('b0000000-0000-0000-0000-0000000000e1/a0000000-0000-0000-0000-0000000000e2/p.jpg',
   'b0000000-0000-0000-0000-0000000000e1', 'c0000000-0000-0000-0000-0000000000e2',
   'a0000000-0000-0000-0000-0000000000e2', 67108864);

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e1', true);
set role authenticated;
select throws_ok(
  $$select public.start_photo_upload('b0000000-0000-0000-0000-0000000000e1',
    'c0000000-0000-0000-0000-0000000000e1')$$,
  'P0001', 'rate_limited', 'a guest is stopped at the 64 MiB account cap');
reset role;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e2', true);
set role authenticated;
select lives_ok(
  $$select public.start_photo_upload('b0000000-0000-0000-0000-0000000000e1',
    'c0000000-0000-0000-0000-0000000000e2')$$,
  'a signed-in account can still upload above 64 MiB');
reset role;

-- Two more anonymous accounts take the shared guest total to 576 MiB.
insert into public.photo_upload_intents (path, board_id, item_id, user_id, byte_size) values
  ('b0000000-0000-0000-0000-0000000000e1/a0000000-0000-0000-0000-0000000000e3/p.jpg',
   'b0000000-0000-0000-0000-0000000000e1', 'c0000000-0000-0000-0000-0000000000e3',
   'a0000000-0000-0000-0000-0000000000e3', 268435456),
  ('b0000000-0000-0000-0000-0000000000e1/a0000000-0000-0000-0000-0000000000e4/p.jpg',
   'b0000000-0000-0000-0000-0000000000e1', 'c0000000-0000-0000-0000-0000000000e4',
   'a0000000-0000-0000-0000-0000000000e4', 268435456);

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e5', true);
set role authenticated;
select throws_ok(
  $$select public.start_photo_upload('b0000000-0000-0000-0000-0000000000e1',
    'c0000000-0000-0000-0000-0000000000e5')$$,
  'P0001', 'rate_limited', 'the shared 512 MiB guest budget is enforced');
reset role;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e6', true);
set role authenticated;
select lives_ok(
  $$select public.start_photo_upload('b0000000-0000-0000-0000-0000000000e1',
    'c0000000-0000-0000-0000-0000000000e6')$$,
  'identified accounts keep the reserved quota after the guest budget is full');
reset role;

-- A deleted account's photo intent keeps counting (it becomes user_id NULL).
insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000e7', 'authenticated', 'authenticated');
insert into public.items (id, board_id, type, photo_path, created_by) values
  ('c0000000-0000-0000-0000-0000000000e7', 'b0000000-0000-0000-0000-0000000000e1',
   'photo', 'b0000000-0000-0000-0000-0000000000e1/c0000000-0000-0000-0000-0000000000e7/full.jpg',
   'a0000000-0000-0000-0000-0000000000e7');
insert into public.photo_upload_intents (path, board_id, item_id, user_id, consumed, byte_size) values
  ('b0000000-0000-0000-0000-0000000000e1/c0000000-0000-0000-0000-0000000000e7/full.jpg',
   'b0000000-0000-0000-0000-0000000000e1', 'c0000000-0000-0000-0000-0000000000e7',
   'a0000000-0000-0000-0000-0000000000e7', true, 4096);
delete from auth.users where id = 'a0000000-0000-0000-0000-0000000000e7';

select is(
  (select user_id from public.photo_upload_intents
    where path = 'b0000000-0000-0000-0000-0000000000e1/c0000000-0000-0000-0000-0000000000e7/full.jpg'),
  null::uuid, 'the intent survives profile deletion with a NULL owner');
select ok(
  public.project_photo_bytes_used() >= 4096,
  'deleted-account bytes still count toward the project quota');

-- ---------------------------------------------------------------------------
-- Store entitlements survive account deletion and transfer back
-- ---------------------------------------------------------------------------

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000d1', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000000d2', 'authenticated', 'authenticated');
insert into public.pack_catalog (id, kind, name, status, store_product_id) values
  ('sec_store', 'theme', 'Security store pack', 'live', 'com.test.sec.store'),
  ('sec_promo', 'theme', 'Security promo pack', 'live', null);
insert into public.user_entitlements (user_id, pack_id, source) values
  ('a0000000-0000-0000-0000-0000000000d1', 'sec_promo', 'promo');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000d1', array['com.test.sec.store'],
    true, 'app_store', 'txn-sec', 1000) ->> 'packs')::integer),
  1, 'purchase grants the store pack');

-- Simulate guest sign-out / account deletion.
delete from auth.users where id = 'a0000000-0000-0000-0000-0000000000d1';

select is(
  (select count(*)::int from public.store_entitlement_history
    where user_id = 'a0000000-0000-0000-0000-0000000000d1'),
  1, 'deleting the profile archives the live store entitlement');
select ok(
  not exists (
    select 1 from public.store_entitlement_history
    where user_id = 'a0000000-0000-0000-0000-0000000000d1'
      and pack_id = 'sec_promo'
  ),
  'promo entitlements are not archived');

select ok(
  public.store_transfer('a0000000-0000-0000-0000-0000000000d1',
    'a0000000-0000-0000-0000-0000000000d2', 2000) > 0,
  'TRANSFER moves an archived entitlement');
select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000d2'
      and pack_id = 'sec_store' and revoked_at is null),
  1, 'the destination owns the restored pack');
select is(
  (select count(*)::int from public.store_entitlement_history
    where user_id = 'a0000000-0000-0000-0000-0000000000d1'),
  0, 'the archive is cleared after the transfer');

-- A purchase event that arrives after the account is already gone is kept.
select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000d3', array['com.test.sec.store'],
    true, 'app_store', 'txn-late', 3000) ->> 'packs')::integer),
  0, 'a purchase for a deleted account grants no live row');
select is(
  (select count(*)::int from public.store_entitlement_history
    where user_id = 'a0000000-0000-0000-0000-0000000000d3'),
  1, 'the late purchase is archived for a future transfer');
select ok(
  public.store_transfer('a0000000-0000-0000-0000-0000000000d3',
    'a0000000-0000-0000-0000-0000000000d2', 4000) > 0,
  'a later TRANSFER recovers the late purchase');
select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000d2'
      and pack_id = 'sec_store' and revoked_at is null),
  1, 'the destination still owns the pack');
select is(
  (select count(*)::int from public.store_entitlement_history
    where user_id = 'a0000000-0000-0000-0000-0000000000d3'),
  0, 'the late-purchase archive is cleared after the transfer');

select * from finish();
rollback;
