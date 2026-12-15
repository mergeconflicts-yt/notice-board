-- Regression: a transfer there-and-back must not leave the pack unowned
-- (migration 20261210000033_store_transfer_timestamp).
begin;
select plan(9);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000b1', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000000b2', 'authenticated', 'authenticated');
insert into public.pack_catalog (id, kind, name, status, store_product_id) values
  ('transfer_pack', 'theme', 'Transfer pack', 'live', 'com.test.transfer');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000b1',
    array['com.test.transfer'], true, 'app_store', 'txn-transfer', 100) ->> 'packs')::integer),
  1, 'A buys the pack at event 100');

select ok(
  public.store_transfer('a0000000-0000-0000-0000-0000000000b1',
    'a0000000-0000-0000-0000-0000000000b2', 200) > 0,
  'A transfers to B at event 200');
select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000b2'
      and pack_id = 'transfer_pack' and revoked_at is null),
  1, 'B owns the pack after the first transfer');
select is(
  (select last_event_ms from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000b1'
      and pack_id = 'transfer_pack'),
  200::bigint, 'A was revoked with the transfer timestamp');

select ok(
  public.store_transfer('a0000000-0000-0000-0000-0000000000b2',
    'a0000000-0000-0000-0000-0000000000b1', 300) > 0,
  'B transfers back to A at event 300');
select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000b1'
      and pack_id = 'transfer_pack' and revoked_at is null),
  1, 'A owns the pack again');
select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000b2'
      and pack_id = 'transfer_pack' and revoked_at is null),
  0, 'B no longer owns it');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000b1',
    array['com.test.transfer'], false, 'app_store', 'txn-transfer', 400) ->> 'packs')::integer),
  1, 'a later refund still applies to A');
select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000b1'
      and pack_id = 'transfer_pack' and revoked_at is null),
  0, 'the refund wins over the transfer history');

select * from finish();
rollback;
