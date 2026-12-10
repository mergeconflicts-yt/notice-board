-- Security hardening (review 2026-12-10).
--
-- 1. post_item_with_paper() trusted any member once the item id existed. A
--    member could re-post another member's item id with a paper and rewrite
--    paper_style + version, causing a version_conflict for the author. The
--    paper is now only written by the author, and only when the row is new
--    (or still has no paper), so an idempotent retry cannot bump the version
--    again.
--
-- 2. Guest accounts are free and the per-account photo cap is 256 MiB, so
--    three or four disposable guests could consume the 768 MiB project
--    photo budget and stop uploads for everyone. Anonymous accounts now get
--    64 MiB each and a shared 512 MiB project budget, which keeps at least
--    256 MiB available to identified accounts. Photo intents also survive
--    profile deletion (user_id becomes NULL) so bytes that still exist keep
--    counting until the purge job removes them, instead of a deleted guest
--    resetting the accounting.
--
-- 3. A deleted guest's store entitlements used to cascade away with its
--    profile, so RevenueCat's later TRANSFER (Restore on another account)
--    found nothing to move. A BEFORE DELETE trigger archives live store
--    entitlements in store_entitlement_history (no profile FK), and
--    store_transfer() can move those archived rows as well. A purchase event
--    that arrives after the account is gone is archived too, so it is not
--    lost.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

-- ---------------------------------------------------------------------------
-- 1. Paper: author-only, create-once
-- ---------------------------------------------------------------------------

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
    if position(':' in p_paper_style) = 0 then
      raise exception 'unknown_paper';
    end if;
    v_pack := split_part(p_paper_style, ':', 1);
    v_paper := split_part(p_paper_style, ':', 2);
    if v_pack = '' or v_paper = '' then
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

-- ---------------------------------------------------------------------------
-- 2. Photo storage: keep accounting after profile deletion
-- ---------------------------------------------------------------------------

-- Bytes uploaded before sign-out must keep counting after the guest account
-- is deleted; otherwise churning guest accounts resets project usage while
-- the objects are still stored (they are only purged with their items).
alter table public.photo_upload_intents
  alter column user_id drop not null;

alter table public.photo_upload_intents
  drop constraint if exists photo_upload_intents_user_id_fkey;

alter table public.photo_upload_intents
  add constraint photo_upload_intents_user_id_fkey
  foreign key (user_id) references public.profiles (id) on delete set null;

create or replace function public.start_photo_upload(p_board_id uuid, p_item_id uuid)
returns text
language plpgsql
security definer
set search_path = '' as $$
declare
  v_path text;
  v_pending integer;
  v_live_photos integer;
  v_used_bytes bigint;
  v_project_bytes bigint;
  v_anon_bytes bigint;
  v_is_anonymous boolean;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if p_board_id is null or p_item_id is null then
    raise exception 'invalid_input';
  end if;
  if not public.is_member(p_board_id) then
    raise exception 'not_member';
  end if;

  -- Anonymous accounts are free to create, so they get a smaller personal
  -- allowance and a shared budget. Treat a session whose auth row is already
  -- gone as anonymous.
  select u.is_anonymous into v_is_anonymous
  from auth.users u
  where u.id = auth.uid();
  v_is_anonymous := coalesce(v_is_anonymous, true);

  perform public.hit_rate_limit('photo_upload', 20, interval '1 hour');
  select count(*)::integer into v_pending
  from public.photo_upload_intents
  where user_id = auth.uid() and consumed = false and expires_at > now();
  if v_pending >= 20 then
    raise exception 'rate_limited';
  end if;
  -- Per-account storage quota: linked photos (measured post re-encode) plus
  -- pending intent bytes. Soft-deleted items keep counting: their objects
  -- remain stored and restorable for 30 days. Unknown sizes (legacy rows,
  -- in-flight uploads) count at the bucket cap so they cannot hide usage.
  select coalesce(sum(coalesce(n.byte_size, 10485760)), 0)::bigint into v_used_bytes
  from public.photo_upload_intents n
  left join public.items i
    on i.photo_path = n.path
  where n.user_id = auth.uid()
    and (n.consumed = false or i.id is not null);
  if v_used_bytes >= (case
    when v_is_anonymous then 67108864      -- 64 MiB per guest
    else 268435456                         -- 256 MiB per identified account
  end) then
    raise exception 'rate_limited';
  end if;

  -- Serialize issuance across accounts before applying the project ceilings.
  perform pg_advisory_xact_lock(8200217470170624573);
  select public.project_photo_bytes_used() into v_project_bytes;
  if v_project_bytes >= 805306368 then
    raise exception 'rate_limited';
  end if;

  -- Guests share a 512 MiB project budget, reserving the last 256 MiB of the
  -- 768 MiB photo quota for identified accounts. Deleted-account intents
  -- (user_id NULL) stay in the guest total: those bytes still exist.
  if v_is_anonymous then
    select coalesce(sum(coalesce(n.byte_size, 10485760)), 0)::bigint into v_anon_bytes
    from public.photo_upload_intents n
    left join public.items i
      on i.photo_path = n.path
    left join auth.users u
      on u.id = n.user_id
    where (n.consumed = false or i.id is not null)
      and (u.id is null or u.is_anonymous);
    if v_anon_bytes >= 536870912 then
      raise exception 'rate_limited';
    end if;
  end if;

  select count(*)::integer into v_live_photos
  from public.items
  where board_id = p_board_id and photo_path is not null and deleted_at is null;
  if v_live_photos >= 500 then
    raise exception 'rate_limited';
  end if;
  v_path := p_board_id::text || '/' || p_item_id::text || '/'
    || extensions.gen_random_uuid()::text || '.jpg';
  insert into public.photo_upload_intents (path, board_id, item_id, user_id)
  values (v_path, p_board_id, p_item_id, auth.uid());
  return v_path;
end;
$$;

revoke all on function public.start_photo_upload(uuid, uuid) from public, anon;
grant execute on function public.start_photo_upload(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Store entitlements: survive profile deletion, restore through TRANSFER
-- ---------------------------------------------------------------------------

-- Ownership records for users whose profile is gone. No FK to profiles on
-- purpose: the whole point is to outlive the account. pack_catalog is still
-- the catalogue, so a removed pack drops its history too.
create table if not exists public.store_entitlement_history (
  user_id       uuid not null,
  pack_id       text not null references public.pack_catalog (id) on delete cascade,
  source        text not null,
  store_txn_id  text,
  last_event_ms bigint,
  revoked_at    timestamptz,
  archived_at   timestamptz not null default now(),
  primary key (user_id, pack_id)
);
create index if not exists store_entitlement_history_live_idx
  on public.store_entitlement_history (user_id)
  where revoked_at is null;

alter table public.store_entitlement_history enable row level security;
revoke all on public.store_entitlement_history from public, anon, authenticated;
grant select, insert, delete on public.store_entitlement_history to service_role;

-- Copy live store entitlements before the profile row disappears. A trigger
-- catches every deletion path (guest sign-out, delete-account, nightly
-- cleanup, direct auth admin deletes), not just delete_account().
create or replace function public.archive_store_entitlements()
returns trigger
language plpgsql
security definer
set search_path = '' as $$
begin
  insert into public.store_entitlement_history (
    user_id, pack_id, source, store_txn_id, last_event_ms, revoked_at
  )
  select old.id, e.pack_id, e.source, e.store_txn_id, e.last_event_ms, null
  from public.user_entitlements e
  where e.user_id = old.id
    and e.revoked_at is null
    and e.source in ('app_store', 'play')
  on conflict (user_id, pack_id) do update
    set source        = excluded.source,
        store_txn_id  = coalesce(excluded.store_txn_id,
                          public.store_entitlement_history.store_txn_id),
        last_event_ms = excluded.last_event_ms,
        revoked_at    = null,
        archived_at   = now()
    where coalesce(excluded.last_event_ms, 0)
          >= coalesce(public.store_entitlement_history.last_event_ms, 0);
  return old;
end;
$$;

drop trigger if exists profiles_archive_store_entitlements on public.profiles;
create trigger profiles_archive_store_entitlements
before delete on public.profiles
for each row execute function public.archive_store_entitlements();

-- Expand a store product id to the pack ids it owns. Bundles use bundle_of;
-- the free Starter pack is never an entitlement.
create or replace function public.store_target_packs(p_product_ids text[])
returns setof text
language sql
stable
security definer
set search_path = '' as $$
  select distinct t.pack_id
  from public.pack_catalog pc
  cross join lateral unnest(
    case
      when pc.kind = 'bundle' then coalesce(pc.bundle_of, '{}'::text[])
      else array[pc.id]
    end
  ) as t(pack_id)
  where (pc.store_product_id = any(p_product_ids)
         or pc.sale_store_product_id = any(p_product_ids))
    and t.pack_id <> 'starter';
$$;

revoke all on function public.store_target_packs(text[]) from public, anon, authenticated;
grant execute on function public.store_target_packs(text[]) to service_role;

create or replace function public.store_apply(
  p_user_id     uuid,
  p_product_ids text[],
  p_grant       boolean,
  p_source      text,
  p_txn         text,
  p_event_ms    bigint
) returns integer
language plpgsql
security definer
set search_path = '' as $$
declare
  v_count integer;
begin
  if exists (select 1 from public.profiles where id = p_user_id) then
    insert into public.user_entitlements (
      user_id, pack_id, source, store_txn_id, revoked_at, last_event_ms
    )
    select p_user_id, t.pack_id, p_source, p_txn,
           case when p_grant then null else now() end,
           p_event_ms
    from public.store_target_packs(p_product_ids) as t(pack_id)
    on conflict (user_id, pack_id) do update
      set revoked_at    = case when p_grant then null else now() end,
          source        = excluded.source,
          store_txn_id  = coalesce(excluded.store_txn_id, public.user_entitlements.store_txn_id),
          last_event_ms = excluded.last_event_ms
      where excluded.last_event_ms >= coalesce(public.user_entitlements.last_event_ms, 0);

    get diagnostics v_count = row_count;
    return v_count;
  end if;

  -- The account is already gone (guest sign-out before a slow delivery, or a
  -- stale app user id). Keep the record so a later TRANSFER / Restore can
  -- recover it instead of losing the purchase.
  insert into public.store_entitlement_history (
    user_id, pack_id, source, store_txn_id, last_event_ms, revoked_at
  )
  select p_user_id, t.pack_id, p_source, p_txn, p_event_ms,
         case when p_grant then null else now() end
  from public.store_target_packs(p_product_ids) as t(pack_id)
  on conflict (user_id, pack_id) do update
    set source        = excluded.source,
        store_txn_id  = coalesce(excluded.store_txn_id,
                          public.store_entitlement_history.store_txn_id),
        last_event_ms = excluded.last_event_ms,
        revoked_at    = case when p_grant then null else now() end,
        archived_at   = now()
    where excluded.last_event_ms
          >= coalesce(public.store_entitlement_history.last_event_ms, 0);
  return 0;
end;
$$;

revoke all on function public.store_apply(uuid, text[], boolean, text, text, bigint)
  from public, anon, authenticated;
grant execute on function public.store_apply(uuid, text[], boolean, text, text, bigint)
  to service_role;

create or replace function public.store_transfer(
  p_from     uuid,
  p_to       uuid,
  p_event_ms bigint
) returns integer
language plpgsql
security definer
set search_path = '' as $$
declare
  v_moved integer;
  v_revoked integer;
begin
  if not exists (select 1 from public.profiles where id = p_to) then
    return 0;
  end if;

  -- Move live entitlements, plus rows archived when the source profile was
  -- deleted. DISTINCT ON keeps the newest record per pack if both exist.
  with candidates as (
    select e.pack_id, e.source, e.store_txn_id, e.last_event_ms
    from public.user_entitlements e
    where e.user_id = p_from
      and e.revoked_at is null
      and e.source in ('app_store', 'play')
    union all
    select h.pack_id, h.source, h.store_txn_id, h.last_event_ms
    from public.store_entitlement_history h
    where h.user_id = p_from
      and h.revoked_at is null
      and h.source in ('app_store', 'play')
  ), moved as (
    select distinct on (c.pack_id)
      c.pack_id, c.source, c.store_txn_id, c.last_event_ms
    from candidates c
    order by c.pack_id, c.last_event_ms desc nulls last
  )
  insert into public.user_entitlements (
    user_id, pack_id, source, store_txn_id, revoked_at, last_event_ms
  )
  select p_to, m.pack_id, m.source, m.store_txn_id, null,
         -- Keep the original purchase timestamp so a later refund at the
         -- destination is not overridden by the transfer event itself.
         coalesce(m.last_event_ms, p_event_ms)
  from moved m
  on conflict (user_id, pack_id) do update
    set revoked_at    = null,
        source        = excluded.source,
        store_txn_id  = coalesce(excluded.store_txn_id, public.user_entitlements.store_txn_id),
        last_event_ms = excluded.last_event_ms
    where excluded.last_event_ms >= coalesce(public.user_entitlements.last_event_ms, 0);

  get diagnostics v_moved = row_count;

  update public.user_entitlements
     set revoked_at = now(),
         last_event_ms = p_event_ms
   where user_id = p_from
     and revoked_at is null
     and source in ('app_store', 'play')
     and coalesce(last_event_ms, 0) <= p_event_ms;

  get diagnostics v_revoked = row_count;

  -- Archived rows for the source have now moved (or lost to a newer event at
  -- the destination); drop them so a retry cannot move them again.
  delete from public.store_entitlement_history h
  where h.user_id = p_from;

  return v_moved + v_revoked;
end;
$$;

revoke all on function public.store_transfer(uuid, uuid, bigint)
  from public, anon, authenticated;
grant execute on function public.store_transfer(uuid, uuid, bigint)
  to service_role;

comment on table public.store_entitlement_history is
  'Store entitlements kept after their profile is deleted, so a later RevenueCat TRANSFER can restore them.';
comment on function public.store_target_packs(text[]) is
  'Expand RevenueCat product ids (including bundles) to owned pack ids.';
