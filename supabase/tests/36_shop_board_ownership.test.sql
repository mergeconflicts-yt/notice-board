-- Shop ownership is scoped to the selected board, not any board the caller
-- belongs to (migration 20261215000044_shop_board_ownership).
begin;
select plan(7);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-000000000071', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-000000000072', 'authenticated', 'authenticated');
insert into public.boards (id, name, created_by) values
  ('b0000000-0000-0000-0000-000000000071', 'Caller board',
   'a0000000-0000-0000-0000-000000000071'),
  ('b0000000-0000-0000-0000-000000000072', 'Shared board',
   'a0000000-0000-0000-0000-000000000072');
insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-000000000071', 'a0000000-0000-0000-0000-000000000071', 'owner'),
  ('b0000000-0000-0000-0000-000000000072', 'a0000000-0000-0000-0000-000000000071', 'member'),
  ('b0000000-0000-0000-0000-000000000072', 'a0000000-0000-0000-0000-000000000072', 'owner');

insert into public.shop_categories (id, title, layout, sort, status)
values ('boardowncat', 'Board ownership', 'grid', 10, 'live');
insert into public.pack_catalog
  (id, kind, name, status, sort, category_id, store_product_id)
values
  ('own_shared_pack', 'theme', 'Shared pack', 'live', 10, 'boardowncat', 'prod_own_shared'),
  ('own_direct_pack', 'theme', 'Direct pack', 'live', 20, 'boardowncat', 'prod_own_direct');

insert into public.user_entitlements (user_id, pack_id, source) values
  ('a0000000-0000-0000-0000-000000000072', 'own_shared_pack', 'app_store'),
  ('a0000000-0000-0000-0000-000000000071', 'own_direct_pack', 'app_store');

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000071', true);
set role authenticated;

select is(
  (select p->>'owned' from jsonb_array_elements(
    public.get_shop(3, 'US', 'b0000000-0000-0000-0000-000000000071') -> 'packs') p
   where p->>'id' = 'own_shared_pack'),
  'false', 'a co-member pack on another board is not owned in the shop');
select is(
  (select p->>'owned' from jsonb_array_elements(
    public.get_shop(3, 'US', 'b0000000-0000-0000-0000-000000000072') -> 'packs') p
   where p->>'id' = 'own_shared_pack'),
  'true', 'the same pack is owned on the board where a member owns it');
select is(
  (select p->>'owned' from jsonb_array_elements(
    public.get_shop(3, 'US', 'b0000000-0000-0000-0000-000000000071') -> 'packs') p
   where p->>'id' = 'own_direct_pack'),
  'true', 'a direct entitlement is owned on every board');
select is(
  public.get_pack_detail('own_shared_pack', 3, 'US',
    'b0000000-0000-0000-0000-000000000071') -> 'pack' ->> 'owned',
  'false', 'detail does not show a co-member pack as owned on another board');
select is(
  public.get_pack_detail('own_shared_pack', 3, 'US',
    'b0000000-0000-0000-0000-000000000072') -> 'pack' ->> 'owned',
  'true', 'detail shows the pack as owned on the shared board');
select is(
  public.get_pack_detail('own_shared_pack', 3, 'US') -> 'pack' ->> 'owned',
  'false', 'without a board id only direct entitlements count');
select is(
  public.get_pack_detail('own_direct_pack', 3, 'US') -> 'pack' ->> 'owned',
  'true', 'without a board id a direct entitlement still counts');

reset role;
select * from finish();
rollback;
