-- Content guards from the December review:
--   * post_item() only returns an existing id to its author, so item_removals
--     ids cannot be replayed to read another member's removed (or live) post.
--   * paper_style must be exactly pack:paper (no trailing suffix), is capped at
--     128 characters in the RPC, and has a matching table CHECK constraint.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

create or replace function public.post_item_with_paper(
  p_id uuid,
  p_board_id uuid,
  p_type public.item_type,
  p_color public.item_color,
  p_body text,
  p_title text,
  p_event_at timestamptz,
  p_place text,
  p_photo_path text,
  p_pinned boolean,
  p_entries jsonb,
  p_paper_style text
)
returns public.items
language plpgsql
security definer
set search_path = '' as $$
declare
  v_item public.items%rowtype;
  v_pack text;
  v_paper text;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  if not public.is_member(p_board_id) then
    raise exception 'not_member';
  end if;

  if p_paper_style is not null then
    if char_length(p_paper_style) > 128 then
      raise exception 'invalid_input';
    end if;
    if position(':' in p_paper_style) = 0 then
      raise exception 'unknown_paper';
    end if;
    v_pack := split_part(p_paper_style, ':', 1);
    v_paper := split_part(p_paper_style, ':', 2);
    if v_pack = '' or v_paper = ''
       or p_paper_style <> v_pack || ':' || v_paper then
      raise exception 'unknown_paper';
    end if;
    if not public.board_can_use(p_board_id, v_pack) then
      raise exception 'not_entitled';
    end if;
    if not exists (
      select 1
      from public.pack_catalog pc
      cross join lateral jsonb_array_elements(
        coalesce(pc.spec -> 'papers', '[]'::jsonb)
      ) as p(paper)
      where pc.id = v_pack
        and pc.status = 'live'
        and coalesce(p.paper ->> 'id', '') = v_paper
    ) then
      raise exception 'unknown_paper';
    end if;
  end if;

  if exists (
    select 1 from public.items
    where id = p_id
      and board_id = p_board_id
      and created_by is distinct from auth.uid()
  ) then
    raise exception 'not_allowed';
  end if;

  v_item := public.post_item(
    p_id, p_board_id, p_type, p_color, p_body, p_title,
    p_event_at, p_place, p_photo_path, p_pinned, p_entries
  );

  if p_paper_style is not null then
    -- post_item() returns the existing row when p_id is already on this
    -- board. Anyone but its author must not touch it. (The paper was already
    -- checked against this board above.)
    if v_item.created_by is distinct from auth.uid() then
      raise exception 'not_allowed';
    end if;
    -- A retry of the same create must not bump the version again, so only a
    -- row that has no paper yet is updated.
    if v_item.paper_style is null then
      update public.items
      set paper_style = p_paper_style,
          version = version + 1,
          updated_at = now()
      where id = p_id
        and board_id = p_board_id
        and created_by = auth.uid()
        and paper_style is null;
      select * into v_item
      from public.items
      where id = p_id and board_id = p_board_id;
    end if;
  end if;

  return v_item;
end;
$$;

revoke all on function public.post_item_with_paper(
  uuid, uuid, public.item_type, public.item_color, text, text,
  timestamptz, text, text, boolean, jsonb, text
) from public, anon;
grant execute on function public.post_item_with_paper(
  uuid, uuid, public.item_type, public.item_color, text, text,
  timestamptz, text, text, boolean, jsonb, text
) to authenticated;

alter table public.items
  drop constraint if exists items_paper_style_len_check;
alter table public.items
  add constraint items_paper_style_len_check
  check (paper_style is null or char_length(paper_style) <= 128);

create or replace function public.post_item(
  p_id uuid,
  p_board_id uuid,
  p_type public.item_type,
  p_color public.item_color,
  p_body text,
  p_title text,
  p_event_at timestamptz,
  p_place text,
  p_photo_path text,
  p_pinned boolean default false,
  p_entries jsonb default null
)
returns public.items
language plpgsql
security definer
set search_path = '' as $$
declare
  v_item public.items%rowtype;
  v_tz text;
  v_new_id uuid;
  v_e record;
  v_eid text;
  v_etext text;
  v_pos integer := 0;
  v_live_items integer;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if not public.is_member(p_board_id) then
    raise exception 'not_member';
  end if;
  -- Reject NULLs explicitly: they would otherwise slip past the comparisons
  -- and fail later as a raw not-null or check-constraint error.
  if p_id is null or p_type is null or p_color is null then
    raise exception 'invalid_input';
  end if;
  select timezone into v_tz from public.boards where id = p_board_id;
  if p_type = 'date' and p_event_at is null then
    raise exception 'invalid_input';
  end if;
  -- event_at is dates only and must be a real instant: 'infinity' would
  -- otherwise mean "never expires". title is list/date, place is date.
  if p_event_at is not null and (p_type <> 'date' or not isfinite(p_event_at)) then
    raise exception 'invalid_input';
  end if;
  if p_title is not null and p_type not in ('list', 'date') then
    raise exception 'invalid_input';
  end if;
  if p_place is not null and p_type <> 'date' then
    raise exception 'invalid_input';
  end if;
  -- A photo_path belongs to a photo only, and must live under this item's
  -- folder. Otherwise a note could carry another board's path and the purge
  -- job would delete that board's file.
  if p_photo_path is not null then
    if p_type <> 'photo' then
      raise exception 'invalid_input';
    end if;
    if p_photo_path not like p_board_id::text || '/' || p_id::text || '/%' then
      raise exception 'invalid_input';
    end if;
    -- The path must come from a live upload intent issued to this caller for
    -- this exact item (consumes the intent, so a path cannot be linked twice
    -- or replayed onto another item). Retries of the same item id still pass.
    perform public._consume_photo_intent(p_board_id, p_id, p_photo_path);
  end if;
  if p_type = 'photo' and p_photo_path is null then
    raise exception 'invalid_input';
  end if;
  if p_type = 'note'
     and (p_body is null or char_length(btrim(p_body)) = 0) then
    raise exception 'invalid_input';
  end if;
  -- Column check constraints cap raw lengths; catch them as invalid_input.
  if p_body is not null and char_length(p_body) > 2000 then
    raise exception 'invalid_input';
  end if;
  if p_title is not null and char_length(p_title) > 120 then
    raise exception 'invalid_input';
  end if;
  if p_place is not null and char_length(p_place) > 120 then
    raise exception 'invalid_input';
  end if;
  if p_entries is not null then
    if jsonb_typeof(p_entries) != 'array' or p_type != 'list' then
      raise exception 'invalid_input';
    end if;
    if jsonb_array_length(p_entries) > 500 then
      raise exception 'invalid_input';
    end if;
  end if;
  perform public.hit_rate_limit('post_item', 300, interval '1 hour');

  -- 500 live items per board. A retry of an existing id skips the check, and
  -- a per-board advisory lock serialises concurrent new posts so they cannot
  -- all slip under the last slot.
  if not exists (select 1 from public.items where id = p_id) then
    perform pg_advisory_xact_lock(
      pg_catalog.hashtextextended('board-items:' || p_board_id::text, 0)
    );
    if not exists (select 1 from public.items where id = p_id) then
      select count(*)::integer into v_live_items
      from public.items
      where board_id = p_board_id
        and deleted_at is null
        and (keep_until is null or keep_until > now());
      if v_live_items >= 500 then
        raise exception 'board_full';
      end if;
    end if;
  end if;

  insert into public.items (
    id, board_id, type, color, body, title, event_at, place, photo_path,
    pinned, keep_until, created_by, updated_by
  )
  values (
    p_id, p_board_id, p_type, p_color, p_body, p_title, p_event_at, p_place,
    p_photo_path,
    coalesce(p_pinned, false),
    public.default_keep_until(p_type, p_event_at, coalesce(p_pinned, false), now(), v_tz),
    auth.uid(), auth.uid()
  )
  on conflict (id) do nothing
  returning id into v_new_id;
  -- Only insert entries when THIS call created the item. A re-post with an
  -- existing id (e.g. someone else's item, or a retry) must never attach
  -- entries to it.
  if p_entries is not null and v_new_id is not null then
    for v_e in select value from jsonb_array_elements(p_entries) loop
      if jsonb_typeof(v_e.value) != 'object' then
        raise exception 'invalid_input';
      end if;
      v_eid := v_e.value ->> 'id';
      v_etext := v_e.value ->> 'text';
      if v_eid is null
         or v_eid !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception 'invalid_input';
      end if;
      if v_etext is null or char_length(btrim(v_etext)) not between 1 and 200 then
        raise exception 'invalid_input';
      end if;
      insert into public.list_entries (id, item_id, board_id, text, position, created_by)
      values (v_eid::uuid, p_id, p_board_id, btrim(v_etext), v_pos, auth.uid())
      on conflict (id) do nothing;
      v_pos := v_pos + 1;
    end loop;
  end if;
  select * into v_item
  from public.items
  where id = p_id and board_id = p_board_id;
  if v_item.id is null then
    -- The id is taken by another board's row: retries must reuse their own id.
    raise exception 'invalid_input';
  end if;
  if v_item.created_by is distinct from auth.uid() then
    -- Never return another member's row (including a removed post whose id is
    -- visible through item_removals) to a caller guessing/replaying the id.
    raise exception 'invalid_input';
  end if;
  return v_item;
end;
$$;

revoke all on function public.post_item(uuid, uuid, item_type, item_color, text, text, timestamptz, text, text, boolean, jsonb) from public, anon;
grant execute on function public.post_item(uuid, uuid, item_type, item_color, text, text, timestamptz, text, text, boolean, jsonb) to authenticated;
