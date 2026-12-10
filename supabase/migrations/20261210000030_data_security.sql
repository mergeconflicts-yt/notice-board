-- Data-security hardening (review 2026-12-10, findings 6–10).
--
-- 8. `items_select` exposed soft-deleted rows to every board member. The
--    table now exposes live rows only; removed/expired item ids still reach
--    clients through a content-free `item_removals` tombstone table (also on
--    Realtime) so an open board can drop a post without regaining its text,
--    title or photo path. `list_entries` follows its parent item, and
--    `list_removed_items` only shows a member the posts they removed
--    themselves (owners see all removed posts, as they can restore them).
--
-- 9. A signed board-photo URL only required current board membership, so a
--    removed post's photo (or a removed/blocked member) could still be read
--    until the 24h URL expired. The storage read policy now also requires the
--    path to belong to a live item on the caller's board. The app also lowers
--    the URL lifetime to 15 minutes and clears cached board photos when a
--    board is left/deleted or access is lost.
--
-- 10. `pack_art_select` ignored `pack_art.status`, so draft art in a live pack
--    was readable directly. Direct reads now require the art row to be live;
--    the shop tester path goes through the security-definer `get_pack_detail`
--    and is unaffected.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

-- ---------------------------------------------------------------------------
-- 8. Removed items: hide content, publish content-free tombstones
-- ---------------------------------------------------------------------------

create or replace function public.item_is_live(p_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path = '' as $$
  select exists (
    select 1
    from public.items i
    where i.id = p_item_id
      and i.deleted_at is null
      and (i.keep_until is null or i.keep_until > now())
  );
$$;

revoke all on function public.item_is_live(uuid) from public, anon;
grant execute on function public.item_is_live(uuid) to authenticated;

-- Content-free removal tombstones. Clients may read them to remove a post
-- from an open board, but they carry no note text, title, author or path.
create table if not exists public.item_removals (
  item_id    uuid primary key references public.items (id) on delete cascade,
  board_id   uuid not null references public.boards (id) on delete cascade,
  deleted_at timestamptz not null default now(),
  deleted_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists item_removals_board_updated_idx
  on public.item_removals (board_id, updated_at);

alter table public.item_removals enable row level security;
revoke all on public.item_removals from public, anon, authenticated;
grant select on public.item_removals to authenticated;

drop policy if exists item_removals_select on public.item_removals;
create policy item_removals_select on public.item_removals
  for select to authenticated
  using (public.is_member(board_id));

create or replace function public.track_item_removal()
returns trigger
language plpgsql
security definer
set search_path = '' as $$
begin
  if new.deleted_at is not null
     and new.deleted_at is distinct from old.deleted_at then
    insert into public.item_removals (
      item_id, board_id, deleted_at, deleted_by, updated_at
    )
    values (new.id, new.board_id, new.deleted_at, new.deleted_by, now())
    on conflict (item_id) do update
      set deleted_at = excluded.deleted_at,
          deleted_by = excluded.deleted_by,
          updated_at = excluded.updated_at;
  elsif new.deleted_at is null and old.deleted_at is not null then
    -- Restored: drop the tombstone. The items UPDATE itself is visible again
    -- under RLS and re-adds the post on open boards.
    delete from public.item_removals where item_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_track_item_removal on public.items;
create trigger trg_track_item_removal
after update of deleted_at on public.items
for each row execute function public.track_item_removal();

-- Backfill tombstones for items already removed within the restore window.
insert into public.item_removals (item_id, board_id, deleted_at, deleted_by, updated_at)
select i.id, i.board_id, i.deleted_at, i.deleted_by, i.updated_at
from public.items i
where i.deleted_at is not null
on conflict (item_id) do nothing;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'item_removals'
  ) then
    alter publication supabase_realtime add table public.item_removals;
  end if;
end
$$;

-- Live-only table read. Removed content is reachable only through the
-- author/owner-scoped list_removed_items RPC below.
drop policy if exists items_select on public.items;
create policy items_select on public.items
  for select to authenticated
  using (
    deleted_at is null
    and (keep_until is null or keep_until > now())
    and public.is_member(board_id)
  );

drop policy if exists list_entries_select on public.list_entries;
create policy list_entries_select on public.list_entries
  for select to authenticated
  using (
    public.is_member(board_id)
    and public.item_is_live(item_id)
  );

-- A member may see the posts they removed themselves; a board owner may see
-- every removed post (they can restore any of them). This stops a normal
-- member reading moderation-removed posts for 30 days.
create or replace function public.list_removed_items(p_board_id uuid)
returns setof public.items
language plpgsql
security definer
set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if not public.is_member(p_board_id) then
    if not exists (select 1 from public.boards where id = p_board_id) then
      raise exception 'not_found';
    end if;
    raise exception 'not_member';
  end if;
  return query
  select *
  from public.items
  where board_id = p_board_id
    and deleted_at is not null
    and deleted_at > now() - interval '30 days'
    and (
      deleted_by = auth.uid()
      or exists (
        select 1
        from public.board_members m
        where m.board_id = p_board_id
          and m.user_id = auth.uid()
          and m.role = 'owner'
      )
    )
  order by deleted_at desc;
end;
$$;

revoke all on function public.list_removed_items(uuid) from public, anon;
grant execute on function public.list_removed_items(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Board photos: only live items on the caller's board are readable
-- ---------------------------------------------------------------------------

create or replace function public.photo_path_is_live(p_path text)
returns boolean
language sql
stable
security definer
set search_path = '' as $$
  select
    public.is_member(public._path_board_id(p_path))
    and exists (
      select 1
      from public.items i
      where i.photo_path = p_path
        and i.deleted_at is null
        and (i.keep_until is null or i.keep_until > now())
    );
$$;

revoke all on function public.photo_path_is_live(text) from public, anon;
grant execute on function public.photo_path_is_live(text) to authenticated;

drop policy if exists "board_photos_member_read" on storage.objects;
create policy "board_photos_member_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'board-photos'
    and public.photo_path_is_live(name)
  );

-- ---------------------------------------------------------------------------
-- 10. Pack art: direct reads are live rows only
-- ---------------------------------------------------------------------------

drop policy if exists pack_art_select on public.pack_art;
create policy pack_art_select on public.pack_art
  for select to authenticated
  using (
    pack_art.status = 'live'
    and exists (
      select 1
      from public.pack_catalog c
      where c.id = pack_art.pack_id
        and (
          c.status = 'live'
          or (c.status = 'retired' and public.can_access_pack(c.id))
        )
    )
  );

comment on table public.item_removals is
  'Content-free tombstones so open boards can drop removed posts without exposing their text or photo path.';
