-- Door picker: include premium (unowned paid) finishes so they can be shown
-- with a star and opened in the shop. Owned/free finishes keep applying
-- directly. `get_owned_doors` is retired from client access.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

create or replace function public.get_door_options(p_board_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = '' as $$
  with doors as (
    select
      pc.*,
      (pc.store_product_id is null
       or public.board_can_use(p_board_id, pc.id)) as is_owned
    from public.pack_catalog pc
    where pc.kind = 'theme'
      and pc.id <> 'starter'
      and pc.spec ? 'door'
      and pc.status <> 'draft'
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', d.id,
        'name', d.name,
        'door', d.spec -> 'door',
        'owned', d.is_owned,
        'premium', not d.is_owned
      ) order by d.sort, d.id
    ),
    '[]'::jsonb
  )
  from doors d
  where d.status = 'live' or d.is_owned;
$$;

revoke all on function public.get_door_options(uuid) from public, anon;
grant execute on function public.get_door_options(uuid) to authenticated;

-- The picker now needs unowned options too; the old name/API is no longer
-- used by the app. Keep the function for auditability but close it off.
revoke all on function public.get_owned_doors(uuid) from public, anon, authenticated;
