-- Sandbox purchases grant packs and record their RevenueCat environment
-- (migration 20261215000042_store_environment).
begin;
select plan(14);

insert into auth.users (id, aud, role) values
  ('a0000000-0000-0000-0000-0000000000e1', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-0000000000e2', 'authenticated', 'authenticated');
insert into public.pack_catalog (id, kind, name, status, store_product_id) values
  ('env_pack_a', 'theme', 'Env pack A', 'live', 'com.test.env.a'),
  ('env_pack_b', 'theme', 'Env pack B', 'live', 'com.test.env.b'),
  ('env_pack_c', 'theme', 'Env pack C', 'live', 'com.test.env.c');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000e1',
    array['com.test.env.a'], true, 'app_store', 'txn-env-a', 100, 'SANDBOX') ->> 'packs')::integer),
  1, 'a sandbox purchase grants the pack');
select is(
  (select environment from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000e1' and pack_id = 'env_pack_a'),
  'SANDBOX', 'the entitlement records the SANDBOX environment');
select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000e1',
    array['com.test.env.a'], true, 'app_store', 'txn-env-a', 200, 'PRODUCTION') ->> 'packs')::integer),
  1, 'a newer production event applies');
select is(
  (select environment from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000e1' and pack_id = 'env_pack_a'),
  'PRODUCTION', 'the environment follows the newest event');
select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000e1',
    array['com.test.env.b'], true, 'app_store', 'txn-env-b', 250, 'SANDBOX') ->> 'packs')::integer),
  1, 'a second sandbox purchase grants');

select ok(
  public.store_transfer('a0000000-0000-0000-0000-0000000000e1',
    'a0000000-0000-0000-0000-0000000000e2', 300) > 0,
  'transfer moves both packs');
select is(
  (select environment from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000e2' and pack_id = 'env_pack_b'),
  'SANDBOX', 'transfer preserves the SANDBOX environment');
select is(
  (select environment from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000e2' and pack_id = 'env_pack_a'),
  'PRODUCTION', 'transfer preserves the PRODUCTION environment');

delete from auth.users where id = 'a0000000-0000-0000-0000-0000000000e2';

select is(
  (select environment from public.store_entitlement_history
    where user_id = 'a0000000-0000-0000-0000-0000000000e2' and pack_id = 'env_pack_b'),
  'SANDBOX', 'profile deletion archives the environment');
select is(
  (select count(*)::int from public.store_entitlement_history
    where user_id = 'a0000000-0000-0000-0000-0000000000e2'),
  2, 'both live store packs are archived');

select ok(
  public.store_transfer('a0000000-0000-0000-0000-0000000000e2',
    'a0000000-0000-0000-0000-0000000000e1', 400) > 0,
  'TRANSFER restores the archived entitlements');
select is(
  (select environment from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000e1' and pack_id = 'env_pack_b'),
  'SANDBOX', 'the restored entitlement keeps its environment');

select is(
  ((public.store_apply('a0000000-0000-0000-0000-0000000000e1',
    array['com.test.env.c'], true, 'app_store', 'txn-env-c', 500) ->> 'packs')::integer),
  1, 'a six-argument call still grants');
select ok(
  (select environment is null from public.user_entitlements
    where user_id = 'a0000000-0000-0000-0000-0000000000e1' and pack_id = 'env_pack_c'),
  'a six-argument call leaves the environment null');

select * from finish();
rollback;
