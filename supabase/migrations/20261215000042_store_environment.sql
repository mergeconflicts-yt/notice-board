-- RevenueCat sandbox purchases (App Review / TestFlight) now grant packs.
--
-- Record the RevenueCat environment on each entitlement row so test grants can
-- be filtered or expired independently from production purchases. Transfers
-- and profile-deletion archives carry the environment with the entitlement.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

alter table public.user_entitlements
  add column if not exists environment text;
alter table public.store_entitlement_history
  add column if not exists environment text;

alter table public.user_entitlements
  drop constraint if exists user_entitlements_environment_check;
alter table public.user_entitlements
  add constraint user_entitlements_environment_check
  check (environment is null or environment in ('PRODUCTION', 'SANDBOX'));

alter table public.store_entitlement_history
  drop constraint if exists store_entitlement_history_environment_check;
alter table public.store_entitlement_history
  add constraint store_entitlement_history_environment_check
  check (environment is null or environment in ('PRODUCTION', 'SANDBOX'));

-- Store rows created before sandbox grants were allowed could only have come
-- from PRODUCTION deliveries. Promo/free rows stay null.
update public.user_entitlements
   set environment = 'PRODUCTION'
 where environment is null
   and source in ('app_store', 'play');

update public.store_entitlement_history
   set environment = 'PRODUCTION'
 where environment is null
   and source in ('app_store', 'play');

-- Replace the 6-argument helper with one that also stores the environment.
-- The default keeps direct SQL callers/tests working.
drop function if exists public.store_apply(uuid, text[], boolean, text, text, bigint);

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
  v_count integer;
begin
  if exists (select 1 from public.profiles where id = p_user_id) then
    -- Anonymous guests cannot buy/own packs. Treat the delivery as a no-op
    -- (the webhook still records the event).
    if exists (
      select 1
      from auth.users u
      where u.id = p_user_id and u.is_anonymous
    ) then
      return 0;
    end if;

    insert into public.user_entitlements (
      user_id, pack_id, source, store_txn_id, revoked_at, last_event_ms, environment
    )
    select p_user_id, t.pack_id, p_source, p_txn,
           case when p_grant then null else now() end,
           p_event_ms, p_environment
    from public.store_target_packs(p_product_ids) as t(pack_id)
    on conflict (user_id, pack_id) do update
      set revoked_at    = case when p_grant then null else now() end,
          source        = excluded.source,
          store_txn_id  = coalesce(excluded.store_txn_id, public.user_entitlements.store_txn_id),
          last_event_ms = excluded.last_event_ms,
          environment   = excluded.environment
      where excluded.last_event_ms >= coalesce(public.user_entitlements.last_event_ms, 0);

    get diagnostics v_count = row_count;
    return v_count;
  end if;

  -- The account is already gone (guest sign-out before a slow delivery, or a
  -- stale app user id). Keep the record so a later TRANSFER / Restore can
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
end;
$$;

revoke all on function public.store_apply(uuid, text[], boolean, text, text, bigint, text)
  from public, anon, authenticated;
grant execute on function public.store_apply(uuid, text[], boolean, text, text, bigint, text)
  to service_role;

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
    user_id, pack_id, source, store_txn_id, last_event_ms, revoked_at, environment
  )
  select old.id, e.pack_id, e.source, e.store_txn_id, e.last_event_ms, null, e.environment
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
        archived_at   = now(),
        environment   = excluded.environment
    where coalesce(excluded.last_event_ms, 0)
          >= coalesce(public.store_entitlement_history.last_event_ms, 0);
  return old;
end;
$$;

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
  -- A transfer into an anonymous guest must not create ownership.
  if not exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.id = p_to and not u.is_anonymous
  ) then
    return 0;
  end if;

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

comment on column public.user_entitlements.environment is
  'RevenueCat delivery environment (PRODUCTION or SANDBOX); null for promo/free rows.';
comment on column public.store_entitlement_history.environment is
  'RevenueCat delivery environment (PRODUCTION or SANDBOX); null for promo/free rows.';
