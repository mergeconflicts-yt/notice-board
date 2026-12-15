-- RevenueCat deletion retry queue (migration 20261215000051).
begin;
select plan(6);

select ok(
  (select relrowsecurity from pg_class
    where oid = 'public.revenuecat_pending_deletions'::regclass),
  'the deletion queue has RLS enabled');
select ok(
  has_table_privilege('service_role', 'public.revenuecat_pending_deletions', 'select')
    and has_table_privilege('service_role', 'public.revenuecat_pending_deletions', 'insert')
    and has_table_privilege('service_role', 'public.revenuecat_pending_deletions', 'update')
    and has_table_privilege('service_role', 'public.revenuecat_pending_deletions', 'delete'),
  'service_role can manage queued deletions');
select ok(
  not has_table_privilege('authenticated', 'public.revenuecat_pending_deletions', 'select')
    and not has_table_privilege('anon', 'public.revenuecat_pending_deletions', 'select'),
  'clients cannot read the deletion queue');
select lives_ok(
  $$insert into public.revenuecat_pending_deletions (user_id, last_error)
    values ('a0000000-0000-0000-0000-0000000000d9', 'HTTP 503')$$,
  'a failed RevenueCat deletion can be queued without a live profile');
select is(
  (select attempts from public.revenuecat_pending_deletions
    where user_id = 'a0000000-0000-0000-0000-0000000000d9'),
  0, 'a new queue row starts at zero attempts');
select lives_ok(
  $$update public.revenuecat_pending_deletions
    set attempts = attempts + 1, last_error = null, updated_at = now()
    where user_id = 'a0000000-0000-0000-0000-0000000000d9'$$,
  'a queued deletion can be retried/updated');

select * from finish();
rollback;
