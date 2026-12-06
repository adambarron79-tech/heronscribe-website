-- Paperwork Check answers (heronscribe.app/check), saved anonymously.
--
-- Run BY HAND in the SQL editor of the separate HeronScribe website/market-data
-- Supabase project (NOT the app's live or staging project). Safe to re-run.
--
-- What is stored: the three answers, an optional source tag (e.g. "share") and
-- the time. No name, email, IP address, browser details or cookies.
--
-- Access: the table has row level security on and no policies, and the anon
-- and authenticated roles have no rights on it, so nobody can read or change
-- rows through the API. The only way in is save_paperwork_check(), which can
-- only add one row of exact page values. Read the results in the Supabase
-- dashboard (or with the service role), never from the website.

create table if not exists public.paperwork_checks (
  id                  bigint generated always as identity primary key,
  created_at          timestamptz not null default now(),
  minutes_per_consult numeric not null check (minutes_per_consult in (3, 5, 8, 10, 15, 20)),
  own_time_hours      numeric not null check (own_time_hours in (0, 1, 2, 3.5, 5, 7)),
  consults_per_day    integer not null check (consults_per_day in (6, 8, 12, 16, 20, 24)),
  src                 text check (src is null or src ~ '^[a-z0-9-]{1,20}$')
);

alter table public.paperwork_checks enable row level security;
revoke all on table public.paperwork_checks from anon, authenticated;

create or replace function public.save_paperwork_check(
  p_minutes_per_consult numeric,
  p_own_time_hours      numeric,
  p_consults_per_day    integer,
  p_src                 text default null
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.paperwork_checks (minutes_per_consult, own_time_hours, consults_per_day, src)
  values (p_minutes_per_consult, p_own_time_hours, p_consults_per_day, p_src);
$$;

revoke all on function public.save_paperwork_check(numeric, numeric, integer, text) from public;
grant execute on function public.save_paperwork_check(numeric, numeric, integer, text) to anon;
