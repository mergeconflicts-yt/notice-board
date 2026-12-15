-- Store apply result/reason, sync rate limit, and archive foreign-key fix.
--
-- store_apply now returns {packs, reason} so the webhook can fail only on an
-- unknown product while still recording valid no-op deliveries (deleted
-- profile archived, older/stale event). store_entitlement_history no longer
-- references pack_catalog so a removed pack can never block profile deletion.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

alter table public.store_entitlement_history
  drop constraint if exists store_entitlement_history_pack_id_fkey;

drop function if exists public.store_apply(uuid, text[], boolean, text, text, bigint, text);

create or replace function public.store_apply(
  p_user_id     uuid,
  p_product_ids text[],
  p_grant       boolean,
  p_source      text,
  p_txn         text,
  p_event_ms    bigint,
  p_environment text default null
) returns jsonb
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
  v_target_seen   boolean := false;
  v_reason        text;
begin
  if not exists (select 1 from public.profiles where id = p_user_id) then
    if not exists (
      select 1 from public.store_target_packs(p_product_ids) limit 1
    ) then
      return jsonb_build_object('packs', 0, 'reason', 'unknown_product');
    end if;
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
    return jsonb_build_object('packs', 0, 'reason', 'profile_missing');
  end if;

  foreach v_product in array p_product_ids loop
    if v_product is null or v_product = '' then
      continue;
    end if;
    for v_pack in
      select t.pack_id
      from public.store_target_packs(array[v_product]) as t(pack_id)
    loop
      v_target_seen := true;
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

  if not v_target_seen then
    v_reason := 'unknown_product';
  elsif v_count > 0 then
    v_reason := 'applied';
  else
    v_reason := 'stale';
  end if;
  return jsonb_build_object('packs', v_count, 'reason', v_reason);
end;
$$;

revoke all on function public.store_apply(uuid, text[], boolean, text, text, bigint, text)
  from public, anon, authenticated;
grant execute on function public.store_apply(uuid, text[], boolean, text, text, bigint, text)
  to service_role;

create or replace function public.store_sync_rate_limit(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = '' as $$
declare
  v_start timestamptz := to_timestamp(
    floor(extract(epoch from now()) / 3600) * 3600
  );
  v_count integer;
begin
  if p_user_id is null then
    raise exception 'invalid_input';
  end if;
  insert into public.rate_limits as r (user_id, action, window_start, count)
  values (p_user_id, 'store_sync', v_start, 1)
  on conflict (user_id, action, window_start) do update set count = r.count + 1
  returning r.count into v_count;
  if v_count > 20 then
    raise exception 'rate_limited';
  end if;
end;
$$;

revoke all on function public.store_sync_rate_limit(uuid) from public, anon, authenticated;
grant execute on function public.store_sync_rate_limit(uuid) to service_role;

comment on function public.store_apply(uuid, text[], boolean, text, text, bigint, text) is
  'Apply a store purchase/refund to per-product grants; returns {packs, reason}.';
