-- Removed-post id replay and paper_style validation guards
-- (migration 20261215000047_content_guards).
begin;
select plan(8);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000000a2', 'authenticated', 'authenticated');
insert into public.boards (id, name, created_by) values
  ('b0000000-0000-0000-0000-0000000000a1', 'Guard board',
   'a0000000-0000-0000-0000-0000000000a1');
insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-0000000000a1', 'owner'),
  ('b0000000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-0000000000a2', 'member');
insert into public.pack_catalog (id, kind, name, status, spec) values
  ('guard_paper', 'theme', 'Guard paper', 'live',
   '{"papers":[{"id":"plain","name":"Plain","bg":"#FFFDF6","ink":"#3E362E"}]}'::jsonb);
insert into public.user_entitlements (user_id, pack_id, source) values
  ('a0000000-0000-0000-0000-0000000000a1', 'guard_paper', 'promo');

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000a1', true);
set role authenticated;
select lives_ok(
  $$select public.post_item_with_paper(
      'c0000000-0000-0000-0000-0000000000a1', 'b0000000-0000-0000-0000-0000000000a1',
      'note', 'butter', 'owner note', null, null, null, null, false, null,
      'guard_paper:plain')$$,
  'owner posts a note with an exact pack:paper value');
select lives_ok(
  $$select public.post_item(
      'c0000000-0000-0000-0000-0000000000a2', 'b0000000-0000-0000-0000-0000000000a1',
      'note', 'butter', 'owner live note', null, null, null, null, false, null)$$,
  'owner posts a second live note');
select throws_ok(
  $$select public.post_item_with_paper(
      'c0000000-0000-0000-0000-0000000000a3', 'b0000000-0000-0000-0000-0000000000a1',
      'note', 'butter', 'suffix', null, null, null, null, false, null,
      'guard_paper:plain:extra')$$,
  'P0001', 'unknown_paper', 'a trailing suffix is not an exact pack:paper match');
select throws_ok(
  $$select public.post_item_with_paper(
      'c0000000-0000-0000-0000-0000000000a4', 'b0000000-0000-0000-0000-0000000000a1',
      'note', 'butter', 'too long', null, null, null, null, false, null,
      'guard_paper:plain' || repeat('x', 200))$$,
  'P0001', 'invalid_input', 'an overlong paper_style is rejected');
reset role;

update public.items
set deleted_at = now(), deleted_by = 'a0000000-0000-0000-0000-0000000000a1'
where id = 'c0000000-0000-0000-0000-0000000000a1';

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000a2', true);
set role authenticated;
select is(
  (select count(*)::int from public.item_removals
    where item_id = 'c0000000-0000-0000-0000-0000000000a1'),
  1, 'the member sees the removed post id through tombstones');
select throws_ok(
  $$select public.post_item(
      'c0000000-0000-0000-0000-0000000000a1', 'b0000000-0000-0000-0000-0000000000a1',
      'note', 'butter', 'replay', null, null, null, null, false, null)$$,
  'P0001', 'invalid_input', 'a member cannot replay a removed post id via post_item');
select throws_ok(
  $$select public.post_item_with_paper(
      'c0000000-0000-0000-0000-0000000000a1', 'b0000000-0000-0000-0000-0000000000a1',
      'note', 'butter', 'replay', null, null, null, null, false, null,
      'guard_paper:plain')$$,
  'P0001', 'not_allowed', 'a member cannot replay a removed post id with a paper');
select throws_ok(
  $$select public.post_item(
      'c0000000-0000-0000-0000-0000000000a2', 'b0000000-0000-0000-0000-0000000000a1',
      'note', 'butter', 'replay live', null, null, null, null, false, null)$$,
  'P0001', 'invalid_input', 'a member cannot read another member live post via post_item');

reset role;
select * from finish();
rollback;
