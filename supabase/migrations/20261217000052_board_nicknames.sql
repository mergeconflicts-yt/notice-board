-- Optional per-board nicknames.
--
-- profiles.display_name stays the account-wide default. A non-null
-- board_members.nickname overrides it only on that board (e.g. "Mum" in the
-- family fridge, "Alex" in a friends fridge). Blocked-member snapshots keep the
-- nickname they had on the board. accept_invite now writes this board nickname
-- instead of overwriting the global profile name.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

alter table public.board_members
  add column if not exists nickname text
  check (nickname is null or char_length(btrim(nickname)) between 1 and 40);

alter table public.board_blocks
  add column if not exists nickname text
  check (nickname is null or char_length(btrim(nickname)) between 1 and 40);

create or replace function public.set_board_nickname(p_board_id uuid, p_nickname text)
returns void
language plpgsql
security definer
set search_path = '' as $$
declare
  v_nickname text := nullif(btrim(coalesce(p_nickname, '')), '');
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if not public.is_member(p_board_id) then
    raise exception 'not_member';
  end if;
  if v_nickname is not null and char_length(v_nickname) > 40 then
    raise exception 'invalid_input';
  end if;
  perform public.hit_rate_limit('item_write', 600, interval '1 hour');
  update public.board_members
  set nickname = v_nickname
  where board_id = p_board_id and user_id = auth.uid();
end;
$$;

revoke all on function public.set_board_nickname(uuid, text) from public, anon;
grant execute on function public.set_board_nickname(uuid, text) to authenticated;

create or replace function public.accept_invite(p_token_or_code text, p_display_name text default null)
returns uuid
language plpgsql
security definer
set search_path = '' as $$
declare
  v_norm text := public.normalise_invite_code(p_token_or_code);
  v_inv public.invites%rowtype;
  v_board_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  -- Find the board without locking, then take the board lock before the invite
  -- lock. This matches delete_board/leave_board (board -> invite) and avoids
  -- the invite -> board deadlock the old order had.
  select board_id into v_board_id
  from public.invites
  where token_hash = extensions.digest(coalesce(p_token_or_code, ''), 'sha256')
     or code_hash = extensions.digest(v_norm, 'sha256');
  if v_board_id is not null then
    perform 1 from public.boards where id = v_board_id for update;
  end if;
  select * into v_inv
  from public.invites
  where token_hash = extensions.digest(coalesce(p_token_or_code, ''), 'sha256')
     or code_hash = extensions.digest(v_norm, 'sha256')
  for update;
  -- Check liveness now that the board is locked.
  -- Only failed lookups count toward invite_try (see preview_invite). A valid
  -- accept costs nothing; a wrong/expired/revoked code or a deleted board does.
  if v_inv.id is null
     or v_inv.revoked_at is not null
     or v_inv.expires_at <= now()
     or not exists (
       select 1 from public.boards
       where id = v_inv.board_id and deleted_at is null
     ) then
    perform public.hit_rate_limit('invite_try', 10, interval '1 hour');
    return null;
  end if;
  -- Blocked members stay out silently (same NULL as an invalid invite, so the
  -- error never reveals the block). Unblocking does not re-add membership;
  -- the person rejoins with a fresh invite link.
  if exists (
    select 1 from public.board_blocks
    where board_id = v_inv.board_id and user_id = auth.uid()
  ) then
    return null;
  end if;

  -- Cap realtime fan-out/payload size. The board row is locked above, so two
  -- new members cannot both pass the last slot. An existing member re-accepting
  -- the link stays idempotent even when the board is full.
  if not exists (
    select 1 from public.board_members
    where board_id = v_inv.board_id and user_id = auth.uid()
  ) and (
    select count(*) from public.board_members
    where board_id = v_inv.board_id
  ) >= 20 then
    raise exception 'board_member_limit';
  end if;

  insert into public.board_members (board_id, user_id, role)
  values (v_inv.board_id, auth.uid(), 'member')
  on conflict (board_id, user_id) do nothing;
  if p_display_name is not null then
    if char_length(btrim(p_display_name)) not between 1 and 40 then
      raise exception 'invalid_input';
    end if;
    update public.board_members
    set nickname = btrim(p_display_name)
    where board_id = v_inv.board_id and user_id = auth.uid();
  end if;
  return v_inv.board_id;
end;
$$;

create or replace function public.preview_invite(p_token_or_code text)
returns table (board_name text, invited_by text, member_first_names text[], member_count integer)
language plpgsql
security definer
set search_path = '' as $$
declare
  v_norm text := public.normalise_invite_code(p_token_or_code);
  v_inv public.invites%rowtype;
  v_board public.boards%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  -- Count EVERY attempt before the lookup. A scripted guess (even a GET that
  -- skips the app) is throttled; a valid join (preview then accept) is charged
  -- once here, since accept only counts failed lookups.
  perform public.hit_rate_limit('invite_try', 10, interval '1 hour');
  select * into v_inv
  from public.invites
  where token_hash = extensions.digest(coalesce(p_token_or_code, ''), 'sha256')
     or code_hash = extensions.digest(v_norm, 'sha256');
  select * into v_board
  from public.boards
  where id = v_inv.board_id and deleted_at is null;
  if v_inv.id is null
     or v_inv.revoked_at is not null
     or v_inv.expires_at <= now()
     or v_board.id is null then
    return;
  end if;
  -- No board content: name, inviter, member first names and count only.
  board_name := v_board.name;
  select coalesce(nullif(btrim(m.nickname), ''), p.display_name)
    into invited_by
  from public.profiles p
  left join public.board_members m
    on m.board_id = v_board.id and m.user_id = p.id
  where p.id = v_inv.created_by;
  select coalesce(
    array_agg(
      split_part(coalesce(nullif(btrim(m.nickname), ''), p.display_name), ' ', 1)
      order by m.joined_at, m.user_id
    ),
    '{}'
  )
    into member_first_names
  from public.board_members m
  join public.profiles p on p.id = m.user_id
  where m.board_id = v_board.id;
  select count(*)::integer into member_count
  from public.board_members
  where board_id = v_board.id;
  return next;
end;
$$;

create or replace function public.preview_invite_token(p_token text)
returns table (board_name text, invited_by text, member_first_names text[], member_count integer)
language plpgsql
security definer
set search_path = '' as $$
declare
  v_inv public.invites%rowtype;
  v_board public.boards%rowtype;
begin
  select * into v_inv
  from public.invites
  where token_hash = extensions.digest(coalesce(p_token, ''), 'sha256');
  select * into v_board
  from public.boards
  where id = v_inv.board_id and deleted_at is null;
  if v_inv.id is null
     or v_inv.revoked_at is not null
     or v_inv.expires_at <= now()
     or v_board.id is null then
    return;
  end if;
  board_name := v_board.name;
  select coalesce(nullif(btrim(m.nickname), ''), p.display_name)
    into invited_by
  from public.profiles p
  left join public.board_members m
    on m.board_id = v_board.id and m.user_id = p.id
  where p.id = v_inv.created_by;
  select coalesce(
    array_agg(
      split_part(coalesce(nullif(btrim(m.nickname), ''), p.display_name), ' ', 1)
      order by m.joined_at, m.user_id
    ),
    '{}'
  )
    into member_first_names
  from public.board_members m
  join public.profiles p on p.id = m.user_id
  where m.board_id = v_board.id;
  select count(*)::integer into member_count from public.board_members where board_id = v_board.id;
  return next;
end;
$$;

create or replace function public.list_reported_items(p_board_id uuid)
returns table (
  id uuid, board_id uuid, type public.item_type, color public.item_color,
  body text, title text, event_at timestamptz, place text, photo_path text,
  pinned boolean, keep_until timestamptz, created_by uuid, version integer,
  created_at timestamptz, updated_at timestamptz, report_count integer,
  reasons text[], author_name text
)
language plpgsql
security definer
set search_path = '' as $$
declare
  v_role public.member_role;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  -- A soft-deleted board keeps its memberships for 30 days, but the report
  -- queue dies with the board: require a live board first.
  if not exists (select 1 from public.boards where boards.id = p_board_id and deleted_at is null) then
    raise exception 'not_member';
  end if;
  select role into v_role
  from public.board_members
  where board_members.board_id = p_board_id and user_id = auth.uid();
  if v_role is null then
    raise exception 'not_member';
  end if;
  if v_role is distinct from 'owner' then
    raise exception 'not_owner';
  end if;
  -- Reporter identities never leave the database: only the count and the
  -- distinct reasons are exposed (even an owner whose own post was reported
  -- learns nothing about who reported it).
  return query
  select i.id, i.board_id, i.type, i.color, i.body, i.title, i.event_at,
    i.place, i.photo_path, i.pinned, i.keep_until, i.created_by, i.version,
    i.created_at, i.updated_at, count(r.id)::integer,
    array_remove(array_agg(distinct nullif(btrim(r.reason), '')) filter (where r.reason is not null), null),
    coalesce(nullif(btrim(m.nickname), ''), a.display_name)
  from public.items i
  join public.post_reports r on r.item_id = i.id
  left join public.profiles a on a.id = i.created_by
  left join public.board_members m
    on m.board_id = i.board_id and m.user_id = i.created_by
  where i.board_id = p_board_id and i.deleted_at is null
  group by i.id, a.display_name, m.nickname
  order by max(r.created_at) desc;
end;
$$;

create or replace function public.block_member(p_board_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = '' as $$
declare
  v_caller_role public.member_role;
  v_remaining integer;
  v_nickname text;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'invalid_input';
  end if;
  -- Same lock-then-check order as remove_member (board -> member rows).
  perform 1 from public.boards where id = p_board_id for update;
  if not exists (select 1 from public.boards where id = p_board_id and deleted_at is null) then
    raise exception 'not_member';
  end if;
  select role into v_caller_role
  from public.board_members
  where board_id = p_board_id and user_id = auth.uid();
  if v_caller_role is null then
    raise exception 'not_member';
  end if;
  if v_caller_role is distinct from 'owner' then
    raise exception 'not_owner';
  end if;
  perform public.hit_rate_limit('item_write', 600, interval '1 hour');
  select nickname into v_nickname
  from public.board_members
  where board_id = p_board_id and user_id = p_user_id;
  delete from public.board_members
  where board_id = p_board_id and user_id = p_user_id;
  -- The target must be a real account — otherwise the block insert would fail
  -- on the raw foreign key instead of a stable error code.
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'not_found';
  end if;
  insert into public.board_blocks (board_id, user_id, blocked_by, nickname)
  values (p_board_id, p_user_id, auth.uid(), v_nickname)
  on conflict (board_id, user_id) do update
    set nickname = coalesce(excluded.nickname, public.board_blocks.nickname);
  select count(*)::integer into v_remaining
  from public.board_members
  where board_id = p_board_id;
  if v_remaining = 0 then
    update public.boards
    set deleted_at = now(), updated_at = now()
    where id = p_board_id and deleted_at is null;
  else
    perform public.promote_longest_member(p_board_id);
  end if;
  -- A blocked member must not rejoin with the current link either.
  update public.invites
  set revoked_at = now()
  where board_id = p_board_id and revoked_at is null;
end;
$$;

create or replace function public.remove_and_block(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = '' as $$
declare
  v_row public.items%rowtype;
  v_caller_role public.member_role;
  v_remaining integer;
  v_nickname text;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if p_item_id is null then
    raise exception 'invalid_input';
  end if;
  select * into v_row from public.items where id = p_item_id for update;
  if v_row.id is null then
    raise exception 'not_found';
  end if;
  -- Same lock-then-check order as remove_member (board -> member rows).
  perform 1 from public.boards where id = v_row.board_id for update;
  if not exists (
    select 1 from public.boards where id = v_row.board_id and deleted_at is null
  ) then
    raise exception 'not_member';
  end if;
  select role into v_caller_role
  from public.board_members
  where board_id = v_row.board_id and user_id = auth.uid();
  if v_caller_role is null then
    raise exception 'not_member';
  end if;
  if v_caller_role is distinct from 'owner' then
    raise exception 'not_owner';
  end if;
  perform public.hit_rate_limit('item_write', 600, interval '1 hour');
  if v_row.deleted_at is null then
    update public.items
    set deleted_at = now(),
        deleted_by = auth.uid(),
        updated_by = auth.uid(),
        updated_at = now(),
        version = v_row.version + 1
    where id = p_item_id and version = v_row.version;
  end if;
  delete from public.post_reports where item_id = p_item_id;
  if v_row.created_by is null or v_row.created_by = auth.uid() then
    return;
  end if;
  select nickname into v_nickname
  from public.board_members
  where board_id = v_row.board_id and user_id = v_row.created_by;
  delete from public.board_members
  where board_id = v_row.board_id and user_id = v_row.created_by;
  insert into public.board_blocks (board_id, user_id, blocked_by, nickname)
  values (v_row.board_id, v_row.created_by, auth.uid(), v_nickname)
  on conflict (board_id, user_id) do update
    set nickname = coalesce(excluded.nickname, public.board_blocks.nickname);
  select count(*)::integer into v_remaining
  from public.board_members
  where board_id = v_row.board_id;
  if v_remaining = 0 then
    update public.boards
    set deleted_at = now(), updated_at = now()
    where id = v_row.board_id and deleted_at is null;
  else
    perform public.promote_longest_member(v_row.board_id);
  end if;
  update public.invites
  set revoked_at = now()
  where board_id = v_row.board_id and revoked_at is null;
end;
$$;

create or replace function public.list_blocked(p_board_id uuid)
returns table (user_id uuid, display_name text, blocked_at timestamptz)
language plpgsql
security definer
set search_path = '' as $$
declare
  v_role public.member_role;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  -- The block list dies with the board: require a live board first.
  if not exists (select 1 from public.boards where boards.id = p_board_id and deleted_at is null) then
    raise exception 'not_member';
  end if;
  select role into v_role
  from public.board_members
  where board_members.board_id = p_board_id and board_members.user_id = auth.uid();
  if v_role is null then
    raise exception 'not_member';
  end if;
  if v_role is distinct from 'owner' then
    raise exception 'not_owner';
  end if;
  return query
  select b.user_id,
         coalesce(nullif(btrim(b.nickname), ''), p.display_name),
         b.blocked_at
  from public.board_blocks b
  join public.profiles p on p.id = b.user_id
  where b.board_id = p_board_id
  order by b.blocked_at desc;
end;
$$;

create or replace function public.get_widget_boards()
returns jsonb
language sql
stable
security invoker
set search_path = '' as $$
  with my_boards as (
    select
      b.id,
      b.name,
      b.color,
      b.timezone,
      b.door_pack,
      b.created_at,
      b.updated_at
    from public.board_members m
    join public.boards b on b.id = m.board_id
    where m.user_id = auth.uid()
      and b.deleted_at is null
  ),
  ranked as (
    select
      i.board_id,
      i.id,
      i.type::text as type,
      i.color::text as color,
      i.pinned,
      i.created_at,
      i.updated_at,
      i.title,
      i.body,
      i.event_at,
      i.place,
      i.photo_path,
      coalesce(nullif(btrim(i.title), ''), nullif(btrim(i.body), ''), '') as text,
      coalesce(nullif(btrim(bm.nickname), ''), p.display_name, 'Someone') as author,
      row_number() over (
        partition by i.board_id
        order by
          case
            when i.type = 'date' and i.event_at >= now() - interval '12 hours'
            then 0
            else 1
          end,
          case
            when i.type = 'date' and i.event_at >= now() - interval '12 hours'
            then i.event_at
          end asc nulls last,
          i.pinned desc,
          i.created_at desc
      ) as position
    from public.items i
    join my_boards mb on mb.id = i.board_id
    left join public.profiles p on p.id = i.created_by
    left join public.board_members bm
      on bm.board_id = i.board_id and bm.user_id = i.created_by
    where i.deleted_at is null
      and (i.keep_until is null or i.keep_until > now())
  ),
  notes as (
    select
      r.board_id,
      count(*) as total,
      max(r.updated_at) as updated_at,
      jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'type', r.type,
          'color', r.color,
          'text', r.text,
          'title', r.title,
          'body', r.body,
          'eventAt', r.event_at,
          'place', r.place,
          'photoPath', r.photo_path,
          'author', r.author,
          'pinned', r.pinned,
          'createdAt', r.created_at,
          'updatedAt', r.updated_at,
          'entryCount', case
            when r.type = 'list'
            then (select count(*) from public.list_entries e where e.item_id = r.id)
            else 0
          end,
          'checkedCount', case
            when r.type = 'list'
            then (select count(*) from public.list_entries e
                  where e.item_id = r.id and e.checked_at is not null)
            else 0
          end,
          'entries', case
            when r.type = 'list'
            then (
              select coalesce(
                jsonb_agg(
                  jsonb_build_object('text', le.text, 'checked', le.checked_at is not null)
                  order by le.position
                ),
                '[]'::jsonb
              )
              from (
                select text, checked_at, position
                from public.list_entries
                where item_id = r.id
                order by position
                limit 4
              ) le
            )
            else '[]'::jsonb
          end
        )
        order by r.position
      ) filter (where r.position <= 4) as list
    from ranked r
    group by r.board_id
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', b.id,
        'name', b.name,
        'color', b.color,
        'timezone', b.timezone,
        'doorPack', b.door_pack,
        'count', coalesce(n.total, 0),
        'updatedAt', coalesce(n.updated_at, b.updated_at),
        'notes', coalesce(n.list, '[]'::jsonb)
      )
      order by b.created_at asc, b.id asc
    ),
    '[]'::jsonb
  )
  from my_boards b
  left join notes n on n.board_id = b.id;
$$;
