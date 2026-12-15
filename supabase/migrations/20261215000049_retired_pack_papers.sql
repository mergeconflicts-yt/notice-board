-- Retired packs owned by the board keep their papers usable in the composer.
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
        and (
          pc.status = 'live'
          or (pc.status = 'retired' and public.can_access_pack(v_pack))
        )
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
