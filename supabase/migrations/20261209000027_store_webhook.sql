-- RevenueCat webhook support (docs/backend-plan-questions.md, entry 35).
--
-- The client never writes entitlements. The `revenuecat-webhook` Edge Function
-- verifies the RevenueCat event, records it for idempotency, and calls these
-- functions with the service role. Bundle products expand to the packs in
-- `bundle_of`, and `last_event_ms` makes a late retry of an older event unable
-- to undo a newer grant/revoke (RevenueCat retries can arrive out of order).

alter table public.user_entitlements
  add column if not exists last_event_ms bigint;

-- One row per RevenueCat event id. Retries reuse the same id, so a duplicate
-- delivery is acknowledged without applying it twice. Service role only.
create table if not exists public.store_events (
  event_id           text primary key,
  type               text not null,
  app_user_id        text,
  product_id         text,
  event_timestamp_ms bigint not null,
  environment        text,
  received_at        timestamptz not null default now()
);
create index if not exists store_events_received_idx on public.store_events (received_at);

alter table public.store_events enable row level security;
revoke all on public.store_events from public, anon, authenticated;
-- The webhook Edge Function records deliveries with the service role.
grant select, insert, delete on public.store_events to service_role;

-- Grant or revoke every pack named by a store product. A bundle product
-- expands to `bundle_of`; the free Starter pack needs no entitlement.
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
set search_path = public
as $$
declare
  v_count integer;
begin
  -- A purchase can arrive after the account was deleted; nothing to grant to.
  if not exists (select 1 from public.profiles where id = p_user_id) then
    return 0;
  end if;

  with bought as (
    select pc.id, pc.kind, pc.bundle_of
    from public.pack_catalog pc
    where pc.store_product_id = any(p_product_ids)
       or pc.sale_store_product_id = any(p_product_ids)
  ), targets as (
    select distinct t.pack_id
    from bought b
    cross join lateral unnest(
      case
        when b.kind = 'bundle' then coalesce(b.bundle_of, '{}'::text[])
        else array[b.id]
      end
    ) as t(pack_id)
    where t.pack_id <> 'starter'
  )
  insert into public.user_entitlements (user_id, pack_id, source, store_txn_id, revoked_at, last_event_ms)
  select p_user_id, t.pack_id, p_source, p_txn,
         case when p_grant then null else now() end,
         p_event_ms
  from targets t
  on conflict (user_id, pack_id) do update
    set revoked_at   = case when p_grant then null else now() end,
        source       = excluded.source,
        store_txn_id = coalesce(excluded.store_txn_id, public.user_entitlements.store_txn_id),
        last_event_ms = excluded.last_event_ms
    where excluded.last_event_ms >= coalesce(public.user_entitlements.last_event_ms, 0);

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- RevenueCat merges two app user ids (for example after signing in on a second
-- phone): move the live store entitlements to the destination user, then revoke
-- the source rows so the old id cannot keep using the packs.
create or replace function public.store_transfer(
  p_from     uuid,
  p_to       uuid,
  p_event_ms bigint
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if not exists (select 1 from public.profiles where id = p_to) then
    return 0;
  end if;

  with moved as (
    select pack_id, source, store_txn_id
    from public.user_entitlements
    where user_id = p_from
      and revoked_at is null
      and source in ('app_store', 'play')
  )
  insert into public.user_entitlements (user_id, pack_id, source, store_txn_id, revoked_at, last_event_ms)
  select p_to, m.pack_id, m.source, m.store_txn_id, null, p_event_ms
  from moved m
  on conflict (user_id, pack_id) do update
    set revoked_at    = null,
        source        = excluded.source,
        store_txn_id  = coalesce(excluded.store_txn_id, public.user_entitlements.store_txn_id),
        last_event_ms = excluded.last_event_ms
    where excluded.last_event_ms >= coalesce(public.user_entitlements.last_event_ms, 0);

  update public.user_entitlements
     set revoked_at = now(),
         last_event_ms = p_event_ms
   where user_id = p_from
     and revoked_at is null
     and source in ('app_store', 'play')
     and coalesce(last_event_ms, 0) <= p_event_ms;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.store_apply(uuid, text[], boolean, text, text, bigint)
  from public, anon, authenticated;
revoke all on function public.store_transfer(uuid, uuid, bigint)
  from public, anon, authenticated;
grant execute on function public.store_apply(uuid, text[], boolean, text, text, bigint)
  to service_role;
grant execute on function public.store_transfer(uuid, uuid, bigint)
  to service_role;

comment on table public.store_events is
  'RevenueCat webhook deliveries already applied (idempotency + audit).';
comment on function public.store_apply(uuid, text[], boolean, text, text, bigint) is
  'Apply a store purchase/refund to pack entitlements, expanding bundles.';
comment on function public.store_transfer(uuid, uuid, bigint) is
  'Move live store entitlements after a RevenueCat app user id transfer.';
