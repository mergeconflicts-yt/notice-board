-- Board door finish as its own setting (owner-only).
--
-- `theme_pack` still controls the pack theme (holder/pin style). `door_pack`
-- independently selects an owned pack's `spec.door`; NULL means the plain
-- board colour. The shop's "Use on this fridge" applies both: it sets
-- `theme_pack`, and copies the pack's door into `door_pack` when it has one.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

alter table public.boards
  add column if not exists door_pack text
    references public.pack_catalog (id) on delete set null;

-- Door finishes the board can actually use (owned by any current member, or
-- free). The client renders these as swatches in the fridge settings sheet.
create or replace function public.get_owned_doors(p_board_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = '' as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', pc.id,
        'name', pc.name,
        'door', pc.spec -> 'door'
      ) order by pc.sort, pc.id
    ),
    '[]'::jsonb
  )
  from public.pack_catalog pc
  where pc.kind = 'theme'
    and pc.id <> 'starter'
    and pc.spec ? 'door'
    and pc.status <> 'draft'
    and (
      pc.store_product_id is null
      or public.board_can_use(p_board_id, pc.id)
    );
$$;

revoke all on function public.get_owned_doors(uuid) from public, anon;
grant execute on function public.get_owned_doors(uuid) to authenticated;

create or replace function public.set_board_door(p_board_id uuid, p_pack_id text)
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

  if p_pack_id is not null then
    if not exists (
      select 1 from public.pack_catalog
      where id = p_pack_id
        and kind = 'theme'
        and status <> 'draft'
        and spec ? 'door'
    ) then
      raise exception 'invalid_input';
    end if;
    if not exists (
      select 1 from public.pack_catalog
      where id = p_pack_id
        and (
          store_product_id is null
          or public.board_can_use(p_board_id, p_pack_id)
        )
    ) then
      raise exception 'not_entitled';
    end if;
  end if;

  perform public.hit_rate_limit('item_write', 600, interval '1 hour');
  update public.boards
  set door_pack = p_pack_id,
      updated_at = now()
  where id = p_board_id;
end;
$$;

revoke all on function public.set_board_door(uuid, text) from public, anon;
grant execute on function public.set_board_door(uuid, text) to authenticated;

-- Applying a pack theme also applies its door (Starter/plain keeps the board
-- colour). The settings picker can then override the door independently.
create or replace function public.set_board_theme(p_board_id uuid, p_pack_id text)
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
  if not exists (select 1 from public.boards where id = p_board_id and deleted_at is null) then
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
  if p_pack_id is null then
    raise exception 'invalid_input';
  end if;
  if not exists (
    select 1 from public.pack_catalog
    where id = p_pack_id
      and (
        status = 'live'
        or (status = 'retired' and public.can_access_pack(p_pack_id))
      )
  ) then
    raise exception 'invalid_input';
  end if;
  if not public.board_can_use(p_board_id, p_pack_id) then
    raise exception 'not_entitled';
  end if;
  perform public.hit_rate_limit('item_write', 600, interval '1 hour');
  update public.boards
  set theme_pack = p_pack_id,
      door_pack = case
        when p_pack_id = 'starter' then null
        when exists (
          select 1 from public.pack_catalog
          where id = p_pack_id and spec ? 'door'
        ) then p_pack_id
        else null
      end,
      updated_at = now()
  where id = p_board_id;
end;
$$;

revoke all on function public.set_board_theme(uuid, text) from public, anon;
grant execute on function public.set_board_theme(uuid, text) to authenticated;
