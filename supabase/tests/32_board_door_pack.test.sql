-- Board door finish setting (migration 20261210000035_board_door_pack).
begin;
select plan(18);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000e1', 'authenticated', 'authenticated'), -- owner
  ('a0000000-0000-0000-0000-0000000000e2', 'authenticated', 'authenticated'), -- member
  ('a0000000-0000-0000-0000-0000000000e3', 'authenticated', 'authenticated'); -- stranger
insert into public.boards (id, name, created_by) values
  ('b0000000-0000-0000-0000-0000000000e1', 'Doors',
   'a0000000-0000-0000-0000-0000000000e1');
insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e1', 'owner'),
  ('b0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e2', 'member');
-- The local seed grants every pack to every new profile; clear it so this
-- test sees only the entitlement it creates.
delete from public.user_entitlements
where user_id in (
  'a0000000-0000-0000-0000-0000000000e1',
  'a0000000-0000-0000-0000-0000000000e2',
  'a0000000-0000-0000-0000-0000000000e3'
);
insert into public.pack_catalog (id, kind, name, status, store_product_id, spec) values
  ('door_owned', 'theme', 'Owned door', 'live', 'com.test.door.owned',
   '{"door":{"base":"#123456","name":"Owned finish"}}'::jsonb),
  ('door_unowned', 'theme', 'Unowned door', 'live', 'com.test.door.unowned',
   '{"door":{"base":"#654321","name":"Unowned finish"}}'::jsonb),
  ('no_door', 'theme', 'No door', 'live', 'com.test.no.door', '{}'::jsonb);
insert into public.user_entitlements (user_id, pack_id, source) values
  ('a0000000-0000-0000-0000-0000000000e2', 'door_owned', 'promo');

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e2', true);
set role authenticated;
select is(
  (select count(*)::integer
   from jsonb_array_elements(
     public.get_door_options('b0000000-0000-0000-0000-0000000000e1')
   ) o
   where o ->> 'id' in ('door_owned', 'door_unowned')),
  2, 'the picker returns owned and premium finishes');
select is(
  (select (o ->> 'owned')::boolean
   from jsonb_array_elements(
     public.get_door_options('b0000000-0000-0000-0000-0000000000e1')
   ) o
   where o ->> 'id' = 'door_owned'),
  true, 'an owned finish is marked owned');
select is(
  (select (o ->> 'owned')::boolean
   from jsonb_array_elements(
     public.get_door_options('b0000000-0000-0000-0000-0000000000e1')
   ) o
   where o ->> 'id' = 'door_unowned'),
  false, 'an unowned finish is marked premium');
reset role;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e1', true);
set role authenticated;
select lives_ok(
  $$select public.set_board_door('b0000000-0000-0000-0000-0000000000e1', 'door_owned')$$,
  'the owner can choose an owned door');
select is(
  (select door_pack from public.boards where id = 'b0000000-0000-0000-0000-0000000000e1'),
  'door_owned', 'the door pack is stored');
select throws_ok(
  $$select public.set_board_door('b0000000-0000-0000-0000-0000000000e1', 'door_unowned')$$,
  'P0001', 'not_entitled', 'an unowned door is refused');
select throws_ok(
  $$select public.set_board_door('b0000000-0000-0000-0000-0000000000e1', 'no_door')$$,
  'P0001', 'invalid_input', 'a pack without a door is refused');
select lives_ok(
  $$select public.set_board_door('b0000000-0000-0000-0000-0000000000e1', null)$$,
  'the owner can restore the plain door');
select is(
  (select door_pack from public.boards where id = 'b0000000-0000-0000-0000-0000000000e1'),
  null::text, 'the plain door clears door_pack');
select lives_ok(
  $$select public.set_board_theme('b0000000-0000-0000-0000-0000000000e1', 'door_owned')$$,
  'applying an owned theme also applies its door');
select is(
  (select door_pack from public.boards where id = 'b0000000-0000-0000-0000-0000000000e1'),
  'door_owned', 'theme apply copies the door finish');
select lives_ok(
  $$select public.set_board_theme('b0000000-0000-0000-0000-0000000000e1', 'starter')$$,
  'starter can be applied again');
select lives_ok(
  $$select public.set_board_plain_door('b0000000-0000-0000-0000-0000000000e1', 'blue')$$,
  'the owner can choose a plain door colour');
select is(
  (select color from public.boards where id = 'b0000000-0000-0000-0000-0000000000e1'),
  'blue', 'the plain door sets the board colour');
select is(
  (select door_pack from public.boards where id = 'b0000000-0000-0000-0000-0000000000e1'),
  null::text, 'the plain door clears the pack door');
select throws_ok(
  $$select public.set_board_plain_door('b0000000-0000-0000-0000-0000000000e1', 'neon')$$,
  'P0001', 'invalid_input', 'an unknown plain colour is refused');
reset role;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e2', true);
set role authenticated;
select throws_ok(
  $$select public.set_board_door('b0000000-0000-0000-0000-0000000000e1', 'door_owned')$$,
  'P0001', 'not_owner', 'a member cannot change the door');
reset role;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e3', true);
set role authenticated;
select throws_ok(
  $$select public.set_board_door('b0000000-0000-0000-0000-0000000000e1', 'door_owned')$$,
  'P0001', 'not_member', 'a stranger cannot change the door');

reset role;
select * from finish();
rollback;
