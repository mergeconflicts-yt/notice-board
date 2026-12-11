-- Widget feed: one small, read-only payload for the home-screen board
-- widget. Returns every live board the caller belongs to, each with up to
-- three notes (pinned first, then newest) so a widget configured for any
-- fridge has content without opening that board first.
--
-- RLS still applies (security invoker), so the caller sees only their own
-- boards and profiles. Guest accounts are authenticated and may use it.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

create or replace function public.get_widget_boards()
returns jsonb
language sql
stable
security invoker
set search_path = '' as $$
  with ranked as (
    select
      i.board_id,
      i.id,
      i.type::text as type,
      i.color::text as color,
      i.pinned,
      i.created_at,
      i.title,
      i.body,
      i.event_at,
      i.place,
      i.photo_path,
      coalesce(nullif(btrim(i.title), ''), nullif(btrim(i.body), ''), '') as text,
      coalesce(p.display_name, 'Someone') as author,
      row_number() over (
        partition by i.board_id
        order by i.pinned desc, i.created_at desc
      ) as position
    from public.items i
    left join public.profiles p on p.id = i.created_by
    where i.deleted_at is null
      and (i.keep_until is null or i.keep_until > now())
  ),
  notes as (
    select
      r.board_id,
      count(*) as total,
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
        order by r.pinned desc, r.created_at desc
      ) filter (where r.position <= 3) as list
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
        'notes', coalesce(n.list, '[]'::jsonb)
      )
      order by b.created_at asc, b.id asc
    ),
    '[]'::jsonb
  )
  from public.boards b
  left join notes n on n.board_id = b.id
  where b.deleted_at is null;
$$;

revoke all on function public.get_widget_boards() from public, anon;
grant execute on function public.get_widget_boards() to authenticated;
