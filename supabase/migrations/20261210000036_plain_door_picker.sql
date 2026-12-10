-- One-tap plain door: set the board colour and clear door_pack together.
-- Used by the merged Door picker in the fridge settings sheet.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

create or replace function public.set_board_plain_door(p_board_id uuid, p_color text)
returns void
language plpgsql
security definer
set search_path = '' as $$
declare
  v_role public.member_role;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  perform 1 from public.boards where id = p_board_id for update;
  if not exists (
    select 1 from public.boards
    where id = p_board_id and deleted_at is null
  ) then
    raise exception 'not_member';
  end if;
  select role into v_role
  from public.board_members
  where board_id = p_board_id and user_id = auth.uid();
  if v_role is null then
    raise exception 'not_member';
  end if;
  if v_role is distinct from 'owner' then
    raise exception 'not_owner';
  end if;
  if p_color is null
     or p_color not in (
       'sage', 'blue', 'clay', 'cream', 'charcoal',
       'mint', 'butter', 'blush', 'powder',
       'vintage_mint', 'vintage_butter', 'vintage_blush', 'vintage_powder'
     ) then
    raise exception 'invalid_input';
  end if;
  perform public.hit_rate_limit('item_write', 600, interval '1 hour');
  update public.boards
  set color = p_color,
      door_pack = null,
      updated_at = now()
  where id = p_board_id;
end;
$$;

revoke all on function public.set_board_plain_door(uuid, text) from public, anon;
grant execute on function public.set_board_plain_door(uuid, text) to authenticated;
