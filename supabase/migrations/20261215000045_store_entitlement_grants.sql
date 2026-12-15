-- Track store entitlements per product so a refund only removes that purchase.
--
-- `user_entitlements` stays the aggregate row per (user, pack) that all read
-- paths use, but `store_entitlement_grants` now records one grant per
-- (user, pack, product). Buying a pack and then the bundle leaves two grants
-- for the shared pack; refunding only the pack revokes its grant and the
-- bundle grant keeps the pack owned (and vice versa).
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

create table if not exists public.store_entitlement_grants (
  user_id        uuid not null references public.profiles (id) on delete cascade,
  pack_id        text not null references public.pack_catalog (id) on delete cascade,
  product_id     text not null,
  source         text not null check (source in ('app_store', 'play')),
  store_txn_id   text,
  environment    text check (environment is null or environment in ('PRODUCTION', 'SANDBOX')),
  last_event_ms  bigint not null default 0,
  revoked_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (user_id, pack_id, product_id)
);
create index if not exists store_entitlement_grants_live_idx
  on public.store_entitlement_grants (user_id, pack_id)
  where revoked_at is null;

alter table public.store_entitlement_grants enable row level security;
revoke all on public.store_entitlement_grants from public, anon, authenticated;
grant select, insert, update, delete on public.store_entitlement_grants to service_role;

create or replace function public.store_apply(
  p_user_id     uuid,
  p_product_ids text[],
  p_grant       boolean,
  p_source      text,
  p_txn         text,
  p_event_ms    bigint,
  p_environment text default null
) returns integer
language plpgsql
security definer
set search_path = '' as $$
declare
  v_product       text;
  v_pack          text;
  v_count         integer := 0;
  v_grant_changed boolean;
  v_grant_rows    integer;
  v_agg_rows      integer;
  v_active_source text;
  v_active_txn    text;
  v_active_env    text;
  v_max_ms        bigint;
  v_counted       text[] := '{}'::text[];
begin
  if not exists (select 1 from public.profiles where id = p_user_id) then
    -- The account is already gone (guest sign-out before a slow delivery, or
    -- a stale app user id). Keep the record so a later TRANSFER / Restore can
    -- recover it instead of losing the purchase.
    insert into public.store_entitlement_history (
      user_id, pack_id, source, store_txn_id, last_event_ms, revoked_at, environment
    )
    select p_user_id, t.pack_id, p_source, p_txn, p_event_ms,
           case when p_grant then null else now() end, p_environment
    from public.store_target_packs(p_product_ids) as t(pack_id)
    on conflict (user_id, pack_id) do update
      set source        = excluded.source,
          store_txn_id  = coalesce(excluded.store_txn_id,
                            public.store_entitlement_history.store_txn_id),
          last_event_ms = excluded.last_event_ms,
          revoked_at    = case when p_grant then null else now() end,
          archived_at   = now(),
          environment   = excluded.environment
      where excluded.last_event_ms
            >= coalesce(public.store_entitlement_history.last_event_ms, 0);
    return 0;
  end if;

  foreach v_product in array p_product_ids loop
    if v_product is null or v_product = '' then
      continue;
    end if;
    for v_pack in
      select t.pack_id
      from public.store_target_packs(array[v_product]) as t(pack_id)
    loop
      v_grant_changed := false;

      if p_grant then
        insert into public.store_entitlement_grants (
          user_id, pack_id, product_id, source, store_txn_id, environment,
          last_event_ms, revoked_at
        )
        values (
          p_user_id, v_pack, v_product, p_source, p_txn, p_environment,
          p_event_ms, null
        )
        on conflict (user_id, pack_id, product_id) do update
          set source        = excluded.source,
              store_txn_id  = coalesce(excluded.store_txn_id,
                                public.store_entitlement_grants.store_txn_id),
              environment   = excluded.environment,
              last_event_ms = excluded.last_event_ms,
              revoked_at    = null,
              updated_at    = now()
          where excluded.last_event_ms
                >= coalesce(public.store_entitlement_grants.last_event_ms, 0);
        get diagnostics v_grant_rows = row_count;
        if v_grant_rows > 0 then v_grant_changed := true; end if;
      else
        update public.store_entitlement_grants
           set revoked_at = now(),
               last_event_ms = p_event_ms,
               environment = coalesce(p_environment, environment),
               updated_at = now()
         where user_id = p_user_id
           and pack_id = v_pack
           and product_id = v_product
           and revoked_at is null
           and coalesce(last_event_ms, 0) <= p_event_ms;
        get diagnostics v_grant_rows = row_count;
        if v_grant_rows > 0 then v_grant_changed := true; end if;

        -- Legacy rows created before grants existed have no grant row to
        -- match; a refund still revokes them by timestamp.
        if not v_grant_changed and not exists (
          select 1
          from public.store_entitlement_grants g
          where g.user_id = p_user_id and g.pack_id = v_pack
        ) then
          update public.user_entitlements
             set revoked_at = now(),
                 last_event_ms = p_event_ms
           where user_id = p_user_id
             and pack_id = v_pack
             and source in ('app_store', 'play')
             and revoked_at is null
             and coalesce(last_event_ms, 0) <= p_event_ms;
          get diagnostics v_agg_rows = row_count;
          if v_agg_rows > 0 then v_grant_changed := true; end if;
        end if;
      end if;

      if v_grant_changed then
        select coalesce(max(last_event_ms), p_event_ms)
          into v_max_ms
        from public.store_entitlement_grants
        where user_id = p_user_id and pack_id = v_pack;

        select g.source, g.store_txn_id, g.environment
          into v_active_source, v_active_txn, v_active_env
        from public.store_entitlement_grants g
        where g.user_id = p_user_id
          and g.pack_id = v_pack
          and g.revoked_at is null
        order by g.last_event_ms desc nulls last, g.updated_at desc
        limit 1;

        if found then
          insert into public.user_entitlements (
            user_id, pack_id, source, store_txn_id, revoked_at, last_event_ms, environment
          )
          values (
            p_user_id, v_pack, v_active_source, v_active_txn, null, v_max_ms, v_active_env
          )
          on conflict (user_id, pack_id) do update
            set revoked_at    = null,
                source        = excluded.source,
                store_txn_id  = coalesce(excluded.store_txn_id, public.user_entitlements.store_txn_id),
                last_event_ms = excluded.last_event_ms,
                environment   = excluded.environment
            where excluded.last_event_ms >= coalesce(public.user_entitlements.last_event_ms, 0);
        else
          update public.user_entitlements
             set revoked_at = now(),
                 last_event_ms = greatest(coalesce(last_event_ms, 0), v_max_ms)
           where user_id = p_user_id
             and pack_id = v_pack
             and source in ('app_store', 'play')
             and revoked_at is null
             and coalesce(last_event_ms, 0) <= v_max_ms;
        end if;

        if not (v_pack = any(v_counted)) then
          v_counted := array_append(v_counted, v_pack);
          v_count := v_count + 1;
        end if;
      end if;
    end loop;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.store_apply(uuid, text[], boolean, text, text, bigint, text)
  from public, anon, authenticated;
grant execute on function public.store_apply(uuid, text[], boolean, text, text, bigint, text)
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

  -- Move active per-product grants with the live entitlements.
  insert into public.store_entitlement_grants (
    user_id, pack_id, product_id, source, store_txn_id, environment,
    last_event_ms, revoked_at, created_at, updated_at
  )
  select p_to, g.pack_id, g.product_id, g.source, g.store_txn_id, g.environment,
         greatest(coalesce(g.last_event_ms, 0), p_event_ms), null, g.created_at, now()
  from public.store_entitlement_grants g
  where g.user_id = p_from
    and g.revoked_at is null
  on conflict (user_id, pack_id, product_id) do update
    set revoked_at    = null,
        source        = excluded.source,
        store_txn_id  = coalesce(excluded.store_txn_id, public.store_entitlement_grants.store_txn_id),
        environment   = excluded.environment,
        last_event_ms = excluded.last_event_ms,
        updated_at    = now()
    where excluded.last_event_ms
          >= coalesce(public.store_entitlement_grants.last_event_ms, 0);

  delete from public.store_entitlement_grants where user_id = p_from;

  -- Move live entitlements, plus rows archived when the source profile was
  -- deleted. DISTINCT ON keeps the newest record per pack if both exist.
  with candidates as (
    select e.pack_id, e.source, e.store_txn_id, e.last_event_ms, e.environment
    from public.user_entitlements e
    where e.user_id = p_from
      and e.revoked_at is null
      and e.source in ('app_store', 'play')
    union all
    select h.pack_id, h.source, h.store_txn_id, h.last_event_ms, h.environment
    from public.store_entitlement_history h
    where h.user_id = p_from
      and h.revoked_at is null
      and h.source in ('app_store', 'play')
  ), moved as (
    select distinct on (c.pack_id)
      c.pack_id, c.source, c.store_txn_id, c.last_event_ms, c.environment
    from candidates c
    order by c.pack_id, c.last_event_ms desc nulls last
  )
  insert into public.user_entitlements (
    user_id, pack_id, source, store_txn_id, revoked_at, last_event_ms, environment
  )
  select p_to, m.pack_id, m.source, m.store_txn_id, null,
         greatest(coalesce(m.last_event_ms, 0), p_event_ms),
         m.environment
  from moved m
  on conflict (user_id, pack_id) do update
    set revoked_at    = null,
        source        = excluded.source,
        store_txn_id  = coalesce(excluded.store_txn_id, public.user_entitlements.store_txn_id),
        last_event_ms = excluded.last_event_ms,
        environment   = excluded.environment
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

comment on table public.store_entitlement_grants is
  'One active/revoked grant per (user, pack, store product), so refunds only remove their own purchase.';
comment on function public.store_apply(uuid, text[], boolean, text, text, bigint, text) is
  'Apply a store purchase/refund to per-product grants and the aggregate pack entitlement.';
