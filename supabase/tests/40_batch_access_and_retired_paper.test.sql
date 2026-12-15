-- Batched board_can_use RPC and retired-pack papers
-- (migrations 20261215000048 / 20261215000049).
begin;
select plan(11);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000b1', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000000b2', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000000b3', 'authenticated', 'authenticated');
insert into public.boards (id, name, created_by) values
  ('b0000000-0000-0000-0000-0000000000b1', 'Batch board',
   'a0000000-0000-0000-0000-0000000000b1'),
  ('b0000000-0000-0000-0000-0000000000b2', 'Other board',
   'a0000000-0000-0000-0000-0000000000b2');
insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-0000000000b1', 'owner'),
  ('b0000000-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-0000000000b2', 'member'),
  ('b0000000-0000-0000-0000-0000000000b2', 'a0000000-0000-0000-0000-0000000000b2', 'owner');
insert into public.pack_catalog
  (id, kind, name, status, store_product_id, spec)
values
  ('batch_free', 'theme', 'Batch free', 'live', null, '{}'::jsonb),
  ('batch_paid', 'theme', 'Batch paid', 'live', 'com.test.batch.paid', '{}'::jsonb),
  ('retired_paper_pack', 'theme', 'Retired paper', 'retired', 'com.test.retired.paper',
   '{"papers":[{"id":"plain","name":"Plain","bg":"#FFFDF6","ink":"#3E362E"}]}'::jsonb);
insert into public.user_entitlements (user_id, pack_id, source) values
  ('a0000000-0000-0000-0000-0000000000b2', 'batch_paid', 'app_store'),
  ('a0000000-0000-0000-0000-0000000000b1', 'retired_paper_pack', 'promo');

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000b1', true);
set role authenticated;
select is(
  public.board_can_use_many('b0000000-0000-0000-0000-0000000000b1',
    array['batch_free', 'batch_paid', 'missing_pack']),
  jsonb_build_object('batch_free', true, 'batch_paid', true, 'missing_pack', false),
  'one RPC returns the board ownership map');
select is(
  public.board_can_use_many('b0000000-0000-0000-0000-0000000000b1',
    array['retired_paper_pack']),
  jsonb_build_object('retired_paper_pack', true),
  'a retired pack owned on the board stays usable');
select lives_ok(
  $$select public.post_item_with_paper(
      'c0000000-0000-0000-0000-0000000000b1', 'b0000000-0000-0000-0000-0000000000b1',
      'note', 'butter', 'retired paper note', null, null, null, null, false, null,
      'retired_paper_pack:plain')$$,
  'a paper from an owned retired pack is accepted');
select is(
  (select paper_style from public.items where id = 'c0000000-0000-0000-0000-0000000000b1'),
  'retired_paper_pack:plain', 'the retired pack paper is stored');
reset role;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000b2', true);
set role authenticated;
select is(
  public.board_can_use_many('b0000000-0000-0000-0000-0000000000b1',
    array['batch_paid']),
  jsonb_build_object('batch_paid', true),
  'a co-member entitlement is included');
select is(
  public.board_can_use_many('b0000000-0000-0000-0000-0000000000b1',
    array[]::text[]),
  '{}'::jsonb,
  'an empty pack list returns an empty map');
reset role;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000b3', true);
set role authenticated;
select is(
  public.board_can_use_many('b0000000-0000-0000-0000-0000000000b1',
    array['batch_free', 'batch_paid']),
  jsonb_build_object('batch_free', false, 'batch_paid', false),
  'a non-member gets false for every pack');
select throws_ok(
  $$select public.post_item_with_paper(
      'c0000000-0000-0000-0000-0000000000b2', 'b0000000-0000-0000-0000-0000000000b1',
      'note', 'butter', 'no access', null, null, null, null, false, null,
      'retired_paper_pack:plain')$$,
  'P0001', 'not_member', 'a non-member cannot use a retired pack paper');
reset role;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000b2', true);
set role authenticated;
select throws_ok(
  $$select public.post_item_with_paper(
      'c0000000-0000-0000-0000-0000000000b3', 'b0000000-0000-0000-0000-0000000000b2',
      'note', 'butter', 'retired no access', null, null, null, null, false, null,
      'retired_paper_pack:plain')$$,
  'P0001', 'not_entitled', 'a retired pack paper is refused when the board cannot access it');
select throws_ok(
  $$select public.post_item_with_paper(
      'c0000000-0000-0000-0000-0000000000b4', 'b0000000-0000-0000-0000-0000000000b1',
      'note', 'butter', 'retired bad paper', null, null, null, null, false, null,
      'batch_free:nope')$$,
  'P0001', 'unknown_paper', 'an unknown paper on a free pack is still rejected');
select is(
  public.board_can_use_many('b0000000-0000-0000-0000-0000000000b1',
    array['batch_free']) -> 'batch_free',
  'true'::jsonb,
  'a free pack is usable by a member');
reset role;

select * from finish();
rollback;
