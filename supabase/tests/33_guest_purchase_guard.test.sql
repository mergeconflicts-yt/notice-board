-- Guests cannot own store packs (migration 20261211000038_guest_purchase_guard).
begin;
select plan(6);

insert into auth.users (id, aud, role, is_anonymous) values
  ('a0000000-0000-0000-0000-0000000000f1', 'authenticated', 'authenticated', true),
  ('a0000000-0000-0000-0000-0000000000f2', 'authenticated', 'authenticated', false);
insert into public.pack_catalog (id, kind, name, status, store_product_id) values
  ('guest_guard_pack', 'theme', 'Guest guard pack', 'live', 'com.test.guest.guard');

select is(
  public.store_apply('a0000000-0000-0000-0000-0000000000f1',
    array['com.test.guest.guard'], true, 'app_store', 'txn-guest', 100),
  0, 'a purchase for an anonymous guest grants nothing');
select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000f1'
      and pack_id = 'guest_guard_pack'),
  0, 'the guest owns no entitlement');

select is(
  public.store_apply('a0000000-0000-0000-0000-0000000000f2',
    array['com.test.guest.guard'], true, 'app_store', 'txn-signed', 200),
  1, 'a signed-in account still buys normally');
select is(
  public.store_transfer('a0000000-0000-0000-0000-0000000000f2',
    'a0000000-0000-0000-0000-0000000000f1', 300),
  0, 'a transfer into a guest is refused');
select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000f1'
      and pack_id = 'guest_guard_pack'),
  0, 'the guest still owns nothing after the transfer');
select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000f2'
      and pack_id = 'guest_guard_pack' and revoked_at is null),
  1, 'the signed source keeps the pack');

select * from finish();
rollback;
