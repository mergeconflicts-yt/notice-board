-- store_apply reasons, sync rate limit, and archive foreign-key removal
-- (migration 20261215000050_store_apply_reason_and_rate_limit).
begin;
select plan(13);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000c1', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000000c2', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000000c3', 'authenticated', 'authenticated');
insert into public.pack_catalog (id, kind, name, status, store_product_id) values
  ('reason_pack', 'theme', 'Reason pack', 'live', 'com.test.reason.pack');

select is(
  public.store_apply('a0000000-0000-0000-0000-0000000000c1',
    array['com.test.reason.pack'], true, 'app_store', 'txn-reason', 100) ->> 'packs',
  '1', 'a successful grant reports one pack');
select is(
  public.store_apply('a0000000-0000-0000-0000-0000000000c1',
    array['com.test.reason.pack'], true, 'app_store', 'txn-reason', 100) ->> 'reason',
  'applied', 'a successful grant reports applied');
select is(
  public.store_apply('a0000000-0000-0000-0000-0000000000c1',
    array['com.test.reason.unknown'], true, 'app_store', 'txn-unknown', 100) ->> 'packs',
  '0', 'an unknown product changes no packs');
select is(
  public.store_apply('a0000000-0000-0000-0000-0000000000c1',
    array['com.test.reason.unknown'], true, 'app_store', 'txn-unknown', 100) ->> 'reason',
  'unknown_product', 'an unknown product reports unknown_product');
select is(
  public.store_apply('a0000000-0000-0000-0000-0000000000c1',
    array['com.test.reason.pack'], true, 'app_store', 'txn-stale', 50) ->> 'packs',
  '0', 'an older event changes no packs');
select is(
  public.store_apply('a0000000-0000-0000-0000-0000000000c1',
    array['com.test.reason.pack'], true, 'app_store', 'txn-stale', 50) ->> 'reason',
  'stale', 'an older event reports stale');

delete from auth.users where id = 'a0000000-0000-0000-0000-0000000000c2';
select is(
  public.store_apply('a0000000-0000-0000-0000-0000000000c2',
    array['com.test.reason.pack'], true, 'app_store', 'txn-deleted', 200) ->> 'packs',
  '0', 'a deleted profile gets no live packs');
select is(
  public.store_apply('a0000000-0000-0000-0000-0000000000c2',
    array['com.test.reason.pack'], true, 'app_store', 'txn-deleted', 200) ->> 'reason',
  'profile_missing', 'a deleted profile reports profile_missing');
select is(
  (select count(*)::int from public.store_entitlement_history
    where user_id = 'a0000000-0000-0000-0000-0000000000c2'
      and pack_id = 'reason_pack'),
  1, 'the deleted-profile purchase is archived to history');

insert into public.user_entitlements (user_id, pack_id, source) values
  ('a0000000-0000-0000-0000-0000000000c3', 'orphan_pack', 'app_store');
delete from auth.users where id = 'a0000000-0000-0000-0000-0000000000c3';
select is(
  (select count(*)::int from public.store_entitlement_history
    where user_id = 'a0000000-0000-0000-0000-0000000000c3'
      and pack_id = 'orphan_pack'),
  1, 'profile deletion archives a pack missing from pack_catalog');

select lives_ok(
  $test$do $do$
    begin
      for i in 1..20 loop
        perform public.store_sync_rate_limit('a0000000-0000-0000-0000-0000000000c1');
      end loop;
    end
    $do$;$test$,
  'sync rate limit allows 20 calls per hour');
select throws_ok(
  $$select public.store_sync_rate_limit('a0000000-0000-0000-0000-0000000000c1')$$,
  'P0001', 'rate_limited', 'the 21st sync call in an hour is limited');
select ok(
  not has_function_privilege('authenticated', 'public.store_sync_rate_limit(uuid)'::regprocedure, 'execute'),
  'clients cannot call the sync rate limiter');

select * from finish();
rollback;
