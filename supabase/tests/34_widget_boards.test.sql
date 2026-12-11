-- Home-screen widget feed (migration 20261211000039_widget_boards).
begin;
select plan(12);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000f1', 'authenticated', 'authenticated'), -- owner
  ('a0000000-0000-0000-0000-0000000000f2', 'authenticated', 'authenticated'); -- stranger

insert into public.boards (id, name, color, created_by) values
  ('b0000000-0000-0000-0000-0000000000f1', 'Widget board', 'blue',
   'a0000000-0000-0000-0000-0000000000f1'),
  ('b0000000-0000-0000-0000-0000000000f2', 'Empty board', 'sage',
   'a0000000-0000-0000-0000-0000000000f1'),
  ('b0000000-0000-0000-0000-0000000000f3', 'Deleted board', 'clay',
   'a0000000-0000-0000-0000-0000000000f1'),
  ('b0000000-0000-0000-0000-0000000000f4', 'Stranger board', 'mint',
   'a0000000-0000-0000-0000-0000000000f2');

insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-0000000000f1', 'a0000000-0000-0000-0000-0000000000f1', 'owner'),
  ('b0000000-0000-0000-0000-0000000000f2', 'a0000000-0000-0000-0000-0000000000f1', 'owner'),
  ('b0000000-0000-0000-0000-0000000000f3', 'a0000000-0000-0000-0000-0000000000f1', 'owner'),
  ('b0000000-0000-0000-0000-0000000000f4', 'a0000000-0000-0000-0000-0000000000f2', 'owner');

update public.boards
set deleted_at = now()
where id = 'b0000000-0000-0000-0000-0000000000f3';

insert into public.items (id, board_id, type, body, title, pinned, keep_until, created_by) values
  ('c0000000-0000-0000-0000-0000000000f1', 'b0000000-0000-0000-0000-0000000000f1',
   'note', 'Newest', null, false, null, 'a0000000-0000-0000-0000-0000000000f1'),
  ('c0000000-0000-0000-0000-0000000000f2', 'b0000000-0000-0000-0000-0000000000f1',
   'note', 'Pinned note', null, true, null, 'a0000000-0000-0000-0000-0000000000f1'),
  ('c0000000-0000-0000-0000-0000000000f3', 'b0000000-0000-0000-0000-0000000000f1',
   'list', null, 'Groceries', false, null, 'a0000000-0000-0000-0000-0000000000f1'),
  ('c0000000-0000-0000-0000-0000000000f4', 'b0000000-0000-0000-0000-0000000000f1',
   'note', 'Oldest', null, false, null, 'a0000000-0000-0000-0000-0000000000f1'),
  ('c0000000-0000-0000-0000-0000000000f5', 'b0000000-0000-0000-0000-0000000000f1',
   'note', 'Gone already', null, false, now() - interval '1 minute',
   'a0000000-0000-0000-0000-0000000000f1');

update public.items set created_at = now() - interval '4 hours'
where id = 'c0000000-0000-0000-0000-0000000000f4';
update public.items set created_at = now() - interval '1 hour'
where id = 'c0000000-0000-0000-0000-0000000000f3';
update public.items set created_at = now() - interval '30 minutes'
where id = 'c0000000-0000-0000-0000-0000000000f1';

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000f1', true);
set role authenticated;

select is(
  jsonb_array_length(public.get_widget_boards()),
  2,
  'only live boards the caller belongs to are returned');

select is(
  (select (b ->> 'count')::integer
   from jsonb_array_elements(public.get_widget_boards()) b
   where b ->> 'id' = 'b0000000-0000-0000-0000-0000000000f1'),
  4,
  'the count ignores expired posts');

select is(
  jsonb_array_length(
    (select b -> 'notes'
     from jsonb_array_elements(public.get_widget_boards()) b
     where b ->> 'id' = 'b0000000-0000-0000-0000-0000000000f1')),
  3,
  'at most three notes are carried');

select is(
  (select (b -> 'notes' -> 0 ->> 'text')
   from jsonb_array_elements(public.get_widget_boards()) b
   where b ->> 'id' = 'b0000000-0000-0000-0000-0000000000f1'),
  'Pinned note',
  'a pinned post is first');

select is(
  (select (b -> 'notes' -> 0 ->> 'pinned')::boolean
   from jsonb_array_elements(public.get_widget_boards()) b
   where b ->> 'id' = 'b0000000-0000-0000-0000-0000000000f1'),
  true,
  'the pinned flag is included');

select is(
  (select (b -> 'notes' -> 1 ->> 'text')
   from jsonb_array_elements(public.get_widget_boards()) b
   where b ->> 'id' = 'b0000000-0000-0000-0000-0000000000f1'),
  'Newest',
  'the remainder is newest first');

select is(
  (select (b -> 'notes' -> 0 ->> 'color')
   from jsonb_array_elements(public.get_widget_boards()) b
   where b ->> 'id' = 'b0000000-0000-0000-0000-0000000000f1'),
  'butter',
  'the paper colour is included');

select is(
  (select (b -> 'notes' -> 0 ->> 'author')
   from jsonb_array_elements(public.get_widget_boards()) b
   where b ->> 'id' = 'b0000000-0000-0000-0000-0000000000f1'),
  'Someone',
  'the author display name is resolved');

select is(
  (select b ->> 'color'
   from jsonb_array_elements(public.get_widget_boards()) b
   where b ->> 'id' = 'b0000000-0000-0000-0000-0000000000f1'),
  'blue',
  'the door colour is included');

select is(
  (select (b ->> 'count')::integer
   from jsonb_array_elements(public.get_widget_boards()) b
   where b ->> 'id' = 'b0000000-0000-0000-0000-0000000000f2'),
  0,
  'an empty board reports zero notes');

select is(
  (select jsonb_array_length(b -> 'notes')
   from jsonb_array_elements(public.get_widget_boards()) b
   where b ->> 'id' = 'b0000000-0000-0000-0000-0000000000f2'),
  0,
  'an empty board has an empty note list');

reset role;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000f2', true);
set role authenticated;

select is(
  jsonb_array_length(public.get_widget_boards()),
  1,
  'a caller only sees their own board');

reset role;
select * from finish();
rollback;
