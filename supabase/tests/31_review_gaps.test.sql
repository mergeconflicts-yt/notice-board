-- Review follow-ups: draft free packs and the restore item cap.
begin;
select plan(7);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000c1', 'authenticated', 'authenticated');
insert into public.shop_categories (id, title, layout, sort, status)
values ('gapcat', 'Gap things', 'grid', 10, 'live');
insert into public.pack_catalog
  (id, kind, name, status, sort, category_id, store_product_id)
values
  ('gap_draft_free', 'theme', 'Draft free', 'draft', 10, 'gapcat', null),
  ('gap_live_free', 'theme', 'Live free', 'live', 20, 'gapcat', null);

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000c1', true);
set role authenticated;

select is(
  (select count(*)::integer
   from jsonb_array_elements(public.get_shop(3, 'US') -> 'packs') p
   where p ->> 'id' = 'gap_draft_free'),
  0, 'a draft free pack is not shown as owned');
select is(
  public.get_pack_detail('gap_draft_free', 3, 'US'),
  null, 'a draft free pack does not open');
select is(
  (select count(*)::integer
   from jsonb_array_elements(public.get_shop(3, 'US') -> 'packs') p
   where p ->> 'id' = 'gap_live_free'),
  1, 'a live free pack still appears');
select isnt(
  public.get_pack_detail('gap_live_free', 3, 'US'),
  null, 'a live free pack still opens');
reset role;

-- 500 live items + one removed item. Restoring would make 501, so it must be
-- refused until one live item is removed.
insert into public.boards (id, name, created_by) values
  ('b0000000-0000-0000-0000-0000000000c1', 'Restore cap',
   'a0000000-0000-0000-0000-0000000000c1');
insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-0000000000c1', 'a0000000-0000-0000-0000-0000000000c1', 'owner');
insert into public.items (id, board_id, type, body, created_by)
select extensions.gen_random_uuid(), 'b0000000-0000-0000-0000-0000000000c1',
       'note', 'live', 'a0000000-0000-0000-0000-0000000000c1'
from generate_series(1, 500);
insert into public.items (id, board_id, type, body, created_by) values
  ('c0000000-0000-0000-0000-0000000000c1', 'b0000000-0000-0000-0000-0000000000c1',
   'note', 'removed', 'a0000000-0000-0000-0000-0000000000c1');
update public.items
set deleted_at = now(), deleted_by = 'a0000000-0000-0000-0000-0000000000c1'
where id = 'c0000000-0000-0000-0000-0000000000c1';

select is(
  (select count(*)::integer from public.items
    where board_id = 'b0000000-0000-0000-0000-0000000000c1'
      and deleted_at is null),
  500, 'the board is at the live-item cap');

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000c1', true);
set role authenticated;
select throws_ok(
  $$select public.restore_item('c0000000-0000-0000-0000-0000000000c1')$$,
  'P0001', 'board_full', 'restore is refused at the live-item cap');
reset role;

update public.items
set deleted_at = now(), deleted_by = 'a0000000-0000-0000-0000-0000000000c1'
where id = (select id from public.items
            where board_id = 'b0000000-0000-0000-0000-0000000000c1'
              and deleted_at is null
            limit 1);

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000c1', true);
set role authenticated;
select lives_ok(
  $$select public.restore_item('c0000000-0000-0000-0000-0000000000c1')$$,
  'restore succeeds after one live item is removed');
reset role;

select * from finish();
rollback;
