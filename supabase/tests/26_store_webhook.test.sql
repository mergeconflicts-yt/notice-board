-- RevenueCat webhook support (migration 20261209000027_store_webhook.sql).
-- The Edge Function is not exercised here; these are the SQL guarantees it
-- relies on: bundle expansion, newer-event-wins, transfer and idempotency.
begin;
select plan(17);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000000a2', 'authenticated', 'authenticated');

insert into public.pack_catalog (id, kind, name, status, store_product_id)
values
  ('test_store_a', 'theme', 'Store A', 'live', 'com.test.store.a'),
  ('test_store_b', 'theme', 'Store B', 'live', 'com.test.store.b');

insert into public.pack_catalog (id, kind, name, status, store_product_id, bundle_of)
values
  ('test_store_bundle', 'bundle', 'Store bundle', 'live', 'com.test.store.bundle',
   array['test_store_a', 'test_store_b']);

-- --- Purchase, out-of-order retries and refund ----------------------------
select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000a1', array['com.test.store.a'],
    true, 'app_store', 'txn-1', 1000) ->> 'packs')::integer),
  1, 'purchase grants the pack');

select is(
  (select revoked_at is null from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000a1' and pack_id = 'test_store_a'),
  true, 'the granted entitlement is live');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000a1', array['com.test.store.a'],
    false, 'app_store', 'txn-1', 500) ->> 'packs')::integer),
  0, 'an older refund cannot undo a newer purchase');

select is(
  (select revoked_at is null from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000a1' and pack_id = 'test_store_a'),
  true, 'the pack is still owned after the stale event');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000a1', array['com.test.store.a'],
    false, 'app_store', 'txn-1', 2000) ->> 'packs')::integer),
  1, 'a newer refund revokes the pack');

select is(
  (select revoked_at is not null from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000a1' and pack_id = 'test_store_a'),
  true, 'the refunded pack is no longer owned');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000a1', array['com.test.store.a'],
    true, 'app_store', 'txn-1', 1000) ->> 'packs')::integer),
  0, 'a retried old purchase cannot re-grant after the refund');

select is(
  (select last_event_ms from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000a1' and pack_id = 'test_store_a'),
  2000::bigint, 'the newest event timestamp is kept');

-- --- Bundle expansion -----------------------------------------------------
select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000a1', array['com.test.store.bundle'],
    true, 'app_store', 'txn-bundle', 3000) ->> 'packs')::integer),
  2, 'a bundle purchase grants each pack in bundle_of');

select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000a1'
      and pack_id in ('test_store_a', 'test_store_b') and revoked_at is null),
  2, 'both bundle packs are live');

select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000a1' and pack_id = 'test_store_bundle'),
  0, 'the bundle itself is not an entitlement');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000a1', array['com.test.unknown'],
    true, 'app_store', 'txn-unknown', 3500) ->> 'packs')::integer),
  0, 'an unknown product grants nothing');

insert into public.pack_catalog (id, kind, name, status)
values ('test_store_promo', 'theme', 'Promo pack', 'live');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000a9', array['com.test.store.a'],
    true, 'app_store', 'txn-deleted', 3600) ->> 'packs')::integer),
  0, 'a deleted account gets no live entitlement');

-- --- Transfer -------------------------------------------------------------
insert into public.user_entitlements (user_id, pack_id, source)
values ('a0000000-0000-0000-0000-0000000000a1', 'test_store_promo', 'promo');

select is(
  public.store_transfer('a0000000-0000-0000-0000-0000000000a1',
    'a0000000-0000-0000-0000-0000000000a2', 4000) > 0,
  true, 'transfer revokes the source rows');

select is(
  (select revoked_at is null and source = 'promo' from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000a1' and pack_id = 'test_store_promo'),
  true, 'a promo entitlement is not moved by a store transfer');

select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000a2'
      and pack_id in ('test_store_a', 'test_store_b') and revoked_at is null),
  2, 'the destination user owns both transferred packs');

-- --- Idempotency key ------------------------------------------------------
select throws_ok(
  $$insert into public.store_events (event_id, type, event_timestamp_ms)
    values ('evt-1', 'INITIAL_PURCHASE', 1), ('evt-1', 'INITIAL_PURCHASE', 1)$$,
  '23505', null, 'a duplicate RevenueCat event id is rejected');

select * from finish();
rollback;
