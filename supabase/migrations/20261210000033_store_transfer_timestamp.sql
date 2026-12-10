-- Fix store_transfer timestamp ordering (regression from 20261210000029).
--
-- The destination row kept only the original purchase timestamp. After
-- A --100--> transfer to B at 200, B's row still said 100. Transferring back
-- B -> A at 300 then tried to upsert A with 100, which failed against A's
-- revoked row stamped 200, leaving neither account owning the pack.
--
-- Use the newer of the source event and this transfer. A later refund has a
-- larger event timestamp, so it still wins over the transfer.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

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
         -- Never older than this transfer: a back-transfer must be able to
         -- clear a revocation stamped by the previous transfer. A refund
         -- after this event still has a larger timestamp and wins.
         greatest(coalesce(m.last_event_ms, 0), p_event_ms)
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
