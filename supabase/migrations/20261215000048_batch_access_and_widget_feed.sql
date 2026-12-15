-- Good-to-have review fixes:
--   * board_can_use_many(): one RPC for the shop poll, tray and paper picker.
--   * get_widget_boards(): start from the caller's board_members rows instead
--     of scanning every board/items row through RLS.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

create or replace function public.board_can_use_many(
  p_board_id uuid,
  p_pack_ids text[]
) returns jsonb
language sql
stable
security definer
set search_path = '' as $$
  with requested as (
    select distinct t.id
    from unnest(coalesce(p_pack_ids, '{}'::text[])) as t(id)
    where t.id is not null and t.id <> ''
  ),
  member as (
    select public.is_member(p_board_id) as ok
  ),
  granted as (
    select distinct e.pack_id
    from public.board_members m
    join public.user_entitlements e on e.user_id = m.user_id
    join public.boards b on b.id = m.board_id
    where m.board_id = p_board_id
      and e.revoked_at is null
      and b.deleted_at is null
  )
  select coalesce(
    jsonb_object_agg(
      r.id,
      coalesce((select ok from member), false)
      and (
        public.pack_is_free(r.id)
        or r.id in (select pack_id from granted)
      )
    ),
    '{}'::jsonb
  )
  from requested r;
$$;

revoke all on function public.board_can_use_many(uuid, text[]) from public, anon;
grant execute on function public.board_can_use_many(uuid, text[]) to authenticated;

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
      coalesce(p.display_name, 'Someone') as author,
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

revoke all on function public.get_widget_boards() from public, anon;
grant execute on function public.get_widget_boards() to authenticated;
