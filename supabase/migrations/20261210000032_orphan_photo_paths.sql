-- Orphan-photo listing for the nightly purge (load finding 21).
--
-- The purge used to recursively list the whole `board-photos` bucket, making
-- one Storage API call per item folder with no deadline check. This RPC reads
-- the storage metadata table once and returns only objects that are:
--   * in board-photos,
--   * at least the cutoff age old, and
--   * referenced by no item row (live, soft-deleted or restorable).
-- The Edge Function still deletes the bytes through the Storage API.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

create or replace function public.orphan_photo_paths(
  p_cutoff timestamptz,
  p_limit integer default 1000
)
returns setof text
language sql
stable
security definer
set search_path = '' as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'board-photos'
    and o.created_at <= coalesce(p_cutoff, now())
    and not exists (
      select 1
      from public.items i
      where i.photo_path = o.name
    )
  order by o.created_at, o.name
  limit greatest(coalesce(p_limit, 1000), 0);
$$;

revoke all on function public.orphan_photo_paths(timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.orphan_photo_paths(timestamptz, integer)
  to service_role;

comment on function public.orphan_photo_paths(timestamptz, integer) is
  'Storage paths in board-photos older than the cutoff and referenced by no item (purge use).';
