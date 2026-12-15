-- Per-product grants: refunding one purchase must not revoke a pack still
-- covered by another purchase (migration 20261215000045_store_entitlement_grants).
begin;
select plan(17);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-000000000081', 'authenticated', 'authenticated');
insert into public.pack_catalog (id, kind, name, status, store_product_id) values
  ('grant_pack_a', 'theme', 'Grant A', 'live', 'com.test.grant.a'),
  ('grant_pack_b', 'theme', 'Grant B', 'live', 'com.test.grant.b');
insert into public.pack_catalog (id, kind, name, status, store_product_id, bundle_of) values
  ('grant_bundle', 'bundle', 'Grant bundle', 'live', 'com.test.grant.bundle',
   array['grant_pack_a', 'grant_pack_b']);

select is(
  ((public.store_apply('a0000000-0000-0000-0000-000000000081',
    array['com.test.grant.a'], true, 'app_store', 'txn-a', 100) ->> 'packs')::integer),
  1, 'pack A purchase grants one pack');
select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-000000000081'
      and pack_id = 'grant_pack_a' and revoked_at is null),
  1, 'pack A is live');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-000000000081',
    array['com.test.grant.bundle'], true, 'app_store', 'txn-bundle', 200) ->> 'packs')::integer),
  2, 'bundle purchase grants both packs');
select is(
  (select count(*)::int from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-000000000081'
      and pack_id in ('grant_pack_a', 'grant_pack_b') and revoked_at is null),
  2, 'both bundle packs are live');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-000000000081',
    array['com.test.grant.a'], false, 'app_store', 'txn-a', 300) ->> 'packs')::integer),
  1, 'refunding pack A applies to its grant');
select is(
  (select revoked_at is null from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-000000000081'
      and pack_id = 'grant_pack_a'),
  true, 'pack A stays owned through the bundle purchase');
select is(
  (select revoked_at is null from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-000000000081'
      and pack_id = 'grant_pack_b'),
  true, 'pack B is unaffected by the pack A refund');
select is(
  (select count(*)::int from public.store_entitlement_grants
    where user_id = 'a0000000-0000-0000-0000-000000000081'
      and pack_id = 'grant_pack_a' and revoked_at is null),
  1, 'the bundle grant is still active for pack A');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-000000000081',
    array['com.test.grant.a'], true, 'app_store', 'txn-a2', 350) ->> 'packs')::integer),
  1, 're-buying pack A creates a new active grant');
select is(
  (select count(*)::int from public.store_entitlement_grants
    where user_id = 'a0000000-0000-0000-0000-000000000081'
      and pack_id = 'grant_pack_a' and revoked_at is null),
  2, 'pack A now has its own grant plus the bundle grant');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-000000000081',
    array['com.test.grant.bundle'], false, 'app_store', 'txn-bundle', 400) ->> 'packs')::integer),
  2, 'refunding the bundle applies to both bundle grants');
select is(
  (select revoked_at is null from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-000000000081'
      and pack_id = 'grant_pack_a'),
  true, 'pack A remains owned by its own purchase');
select is(
  (select revoked_at is not null from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-000000000081'
      and pack_id = 'grant_pack_b'),
  true, 'pack B is revoked when no grant remains');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-000000000081',
    array['com.test.grant.a'], false, 'app_store', 'txn-a2', 500) ->> 'packs')::integer),
  1, 'refunding pack A again clears its last grant');
select is(
  (select revoked_at is not null from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-000000000081'
      and pack_id = 'grant_pack_a'),
  true, 'pack A is revoked once no grant remains');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-000000000081',
    array['com.test.grant.a'], true, 'app_store', 'txn-a', 50) ->> 'packs')::integer),
  0, 'a stale retried purchase cannot re-grant');
select is(
  (select revoked_at is not null from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-000000000081'
      and pack_id = 'grant_pack_a'),
  true, 'pack A stays revoked after the stale retry');

select * from finish();
rollback;
