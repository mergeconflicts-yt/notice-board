-- Durable retry queue for RevenueCat customer deletions.
--
-- delete-account and cleanup-users call DELETE /v1/subscribers/{id} when a
-- Supabase user is removed. If RevenueCat is unavailable (or the secret key is
-- missing), the user id is queued here and retried by the nightly cleanup-users
-- cron job so the privacy policy's deletion promise stays true.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

create table if not exists public.revenuecat_pending_deletions (
  user_id         uuid primary key,
  attempts        integer not null default 0,
  last_error      text,
  next_attempt_at timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists revenuecat_pending_deletions_due_idx
  on public.revenuecat_pending_deletions (next_attempt_at);

alter table public.revenuecat_pending_deletions enable row level security;
revoke all on public.revenuecat_pending_deletions from public, anon, authenticated;
grant select, insert, update, delete on public.revenuecat_pending_deletions to service_role;

comment on table public.revenuecat_pending_deletions is
  'RevenueCat customer ids whose DELETE failed or was skipped; retried by cleanup-users.';
