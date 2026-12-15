-- One free-pack rule across board_can_use, the door picker and the shop
-- (migration 20261215000046_free_pack_helper).
begin;
select plan(10);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-000000000091', 'authenticated', 'authenticated');
insert into public.boards (id, name, created_by) values
  ('b0000000-0000-0000-0000-000000000091', 'Free pack board',
   'a0000000-0000-0000-0000-000000000091');
insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-000000000091', 'a0000000-0000-0000-0000-000000000091', 'owner');
insert into public.shop_categories (id, title, layout, sort, status) values
  ('freecat', 'Free things', 'grid', 10, 'live');
insert into public.pack_catalog
  (id, kind, name, status, sort, category_id, store_product_id, spec)
values
  ('free_live', 'theme', 'Free live', 'live', 10, 'freecat', null,
   '{"door":{"base":"#112233","name":"Free finish"}}'::jsonb),
  ('free_draft', 'theme', 'Free draft', 'draft', 20, 'freecat', null,
   '{"door":{"base":"#445566","name":"Draft finish"}}'::jsonb);

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000091', true);
set role authenticated;

select is(
  public.board_can_use('b0000000-0000-0000-0000-000000000091', 'free_live'),
  true, 'a live free pack is usable by a board member');
select is(
  public.board_can_use('b0000000-0000-0000-0000-000000000091', 'free_draft'),
  false, 'a draft free pack is not usable');
select is(
  (select p->>'owned' from jsonb_array_elements(
    public.get_shop(3, 'US', 'b0000000-0000-0000-0000-000000000091') -> 'packs') p
   where p->>'id' = 'free_live'),
  'true', 'the shop marks a live free pack owned');
select is(
  public.get_pack_detail('free_live', 3, 'US',
    'b0000000-0000-0000-0000-000000000091') -> 'pack' ->> 'owned',
  'true', 'pack detail marks a live free pack owned');
select is(
  (select (o->>'owned')::boolean from jsonb_array_elements(
    public.get_door_options('b0000000-0000-0000-0000-000000000091')) o
   where o->>'id' = 'free_live'),
  true, 'the door picker marks a free door owned');
select is(
  (select count(*)::int from jsonb_array_elements(
    public.get_door_options('b0000000-0000-0000-0000-000000000091')) o
   where o->>'id' = 'free_draft'),
  0, 'the door picker excludes draft free packs');
select lives_ok(
  $$select public.set_board_door('b0000000-0000-0000-0000-000000000091', 'free_live')$$,
  'a free door can be applied without an entitlement');
select lives_ok(
  $$select public.set_board_theme('b0000000-0000-0000-0000-000000000091', 'free_live')$$,
  'a free theme can be applied without an entitlement');
select is(
  (select theme_pack from public.boards where id = 'b0000000-0000-0000-0000-000000000091'),
  'free_live', 'the free theme is persisted');
select throws_ok(
  $$select public.set_board_door('b0000000-0000-0000-0000-000000000091', 'free_draft')$$,
  'P0001', 'invalid_input', 'a draft free door is still rejected');

reset role;
select * from finish();
rollback;
