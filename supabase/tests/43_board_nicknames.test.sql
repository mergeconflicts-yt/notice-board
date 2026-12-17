-- Per-board nicknames (migration 20261217000052_board_nicknames).
begin;
select plan(21);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000e1', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000000e2', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000000e3', 'authenticated', 'authenticated');
update public.profiles set display_name = 'Alex' where id = 'a0000000-0000-0000-0000-0000000000e1';
update public.profiles set display_name = 'Sam' where id = 'a0000000-0000-0000-0000-0000000000e2';
update public.profiles set display_name = 'Stranger' where id = 'a0000000-0000-0000-0000-0000000000e3';
insert into public.boards (id, name, created_by) values
  ('b0000000-0000-0000-0000-0000000000e1', 'Family', 'a0000000-0000-0000-0000-0000000000e1'),
  ('b0000000-0000-0000-0000-0000000000e2', 'Friends', 'a0000000-0000-0000-0000-0000000000e1');
insert into public.board_members (board_id, user_id, role) values
  ('b0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e1', 'owner'),
  ('b0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e2', 'member'),
  ('b0000000-0000-0000-0000-0000000000e2', 'a0000000-0000-0000-0000-0000000000e1', 'owner'),
  ('b0000000-0000-0000-0000-0000000000e2', 'a0000000-0000-0000-0000-0000000000e2', 'member');

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e1', true);
set role authenticated;
select lives_ok(
  $$select public.set_board_nickname('b0000000-0000-0000-0000-0000000000e1', '  Mum  ')$$,
  'a member sets their name on one board');
select is(
  (select nickname from public.board_members
   where board_id = 'b0000000-0000-0000-0000-0000000000e1'
     and user_id = 'a0000000-0000-0000-0000-0000000000e1'),
  'Mum', 'the board nickname is trimmed and stored');
select is(
  (select display_name from public.profiles where id = 'a0000000-0000-0000-0000-0000000000e1'),
  'Alex', 'the global profile name is unchanged');
select is(
  (select nickname from public.board_members
   where board_id = 'b0000000-0000-0000-0000-0000000000e2'
     and user_id = 'a0000000-0000-0000-0000-0000000000e1'),
  null::text, 'another board still has no nickname');
select throws_ok(
  $$select public.set_board_nickname('b0000000-0000-0000-0000-0000000000e1',
      repeat('x', 41))$$,
  'P0001', 'invalid_input', 'a nickname over 40 chars is rejected');
select lives_ok(
  $$select public.set_board_nickname('b0000000-0000-0000-0000-0000000000e2', '  ')$$,
  'clearing a nickname falls back to the global name');
select is(
  (select nickname from public.board_members
   where board_id = 'b0000000-0000-0000-0000-0000000000e2'
     and user_id = 'a0000000-0000-0000-0000-0000000000e1'),
  null::text, 'clearing stores NULL');
reset role;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e2', true);
set role authenticated;
select lives_ok(
  $$select public.set_board_nickname('b0000000-0000-0000-0000-0000000000e1', 'Dad')$$,
  'another member sets their own board nickname');
reset role;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e3', true);
set role authenticated;
select throws_ok(
  $$select public.set_board_nickname('b0000000-0000-0000-0000-0000000000e1', 'Hacker')$$,
  'P0001', 'not_member', 'a non-member cannot set a board nickname');
reset role;

-- A only changes their own row, never another member's.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e1', true);
set role authenticated;
select lives_ok(
  $$select public.set_board_nickname('b0000000-0000-0000-0000-0000000000e1', 'NotDad')$$,
  'a member can update their own nickname');
select is(
  (select nickname from public.board_members
   where board_id = 'b0000000-0000-0000-0000-0000000000e1'
     and user_id = 'a0000000-0000-0000-0000-0000000000e2'),
  'Dad', 'another member''s nickname is untouched');
select is(
  (select nickname from public.board_members
   where board_id = 'b0000000-0000-0000-0000-0000000000e1'
     and user_id = 'a0000000-0000-0000-0000-0000000000e1'),
  'NotDad', 'the caller''s nickname changed');
select lives_ok(
  $$select public.set_board_nickname('b0000000-0000-0000-0000-0000000000e1', 'Mum')$$,
  'restore the caller nickname');
reset role;

-- Invite preview uses the board nickname, and accept_invite sets nickname.
insert into public.invites (board_id, token_hash, code_hash, secret_enc, created_by)
values (
  'b0000000-0000-0000-0000-0000000000e1',
  extensions.digest('nickname-token', 'sha256'),
  extensions.digest('NICK0-CODE1', 'sha256'),
  '\x00'::bytea,
  'a0000000-0000-0000-0000-0000000000e1'
);
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e3', true);
set role authenticated;
select is(
  (select invited_by from public.preview_invite('nickname-token')),
  'Mum', 'invite preview uses the inviter board nickname');
select is(
  (select public.accept_invite('nickname-token', 'Cousin')),
  'b0000000-0000-0000-0000-0000000000e1', 'joiner accepts with a board nickname');
select is(
  (select nickname from public.board_members
   where board_id = 'b0000000-0000-0000-0000-0000000000e1'
     and user_id = 'a0000000-0000-0000-0000-0000000000e3'),
  'Cousin', 'accept_invite stores the board nickname');
select is(
  (select display_name from public.profiles where id = 'a0000000-0000-0000-0000-0000000000e3'),
  'Stranger', 'accept_invite leaves the joiner global name unchanged');
reset role;

-- Report queue and widget feed use the board nickname.
insert into public.items (id, board_id, type, body, created_by) values
  ('c0000000-0000-0000-0000-0000000000e1', 'b0000000-0000-0000-0000-0000000000e1',
   'note', 'family note', 'a0000000-0000-0000-0000-0000000000e1');
insert into public.post_reports (item_id, board_id, reporter_id, reason) values
  ('c0000000-0000-0000-0000-0000000000e1', 'b0000000-0000-0000-0000-0000000000e1',
   'a0000000-0000-0000-0000-0000000000e2', 'check');
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e1', true);
set role authenticated;
select is(
  (select author_name from public.list_reported_items('b0000000-0000-0000-0000-0000000000e1')),
  'Mum', 'report queue uses the board nickname');
select is(
  (select n ->> 'author'
   from jsonb_array_elements(public.get_widget_boards()) b,
        jsonb_array_elements(b -> 'notes') n
   where b ->> 'id' = 'b0000000-0000-0000-0000-0000000000e1'),
  'Mum', 'widget feed uses the board nickname');
reset role;

-- Block snapshot keeps the nickname even though membership is deleted.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-0000000000e1', true);
set role authenticated;
select lives_ok(
  $$select public.block_member('b0000000-0000-0000-0000-0000000000e1',
      'a0000000-0000-0000-0000-0000000000e2')$$,
  'owner blocks a member with a nickname');
select is(
  (select display_name from public.list_blocked('b0000000-0000-0000-0000-0000000000e1')),
  'Dad', 'block list keeps the board nickname snapshot');
reset role;

select * from finish();
rollback;
