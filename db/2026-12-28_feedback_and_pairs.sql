-- (1) Paperwork Check before-and-after pairs (heronscribe.app/check)
-- (2) HeronScribe user feedback (heronscribe.app/feedback)
--
-- Run BY HAND in the SQL editor of the HeronScribe website Supabase project
-- (the same one as paperwork_checks; NOT the app's live or staging project).
-- Safe to re-run.
--
-- What is stored: the answers and the time. No name, email, IP address, browser
-- details or cookies. The "before" numbers come from the visitor's own link;
-- nothing connects a pair to a person or to their earlier saved row.
--
-- Access: as for paperwork_checks. Row level security is on with no policies,
-- and the only way in is the two insert-only functions.

create table if not exists public.paperwork_check_pairs (
  id                         bigint generated always as identity primary key,
  created_at                 timestamptz not null default now(),
  before_minutes_per_consult numeric not null check (before_minutes_per_consult in (3, 5, 8, 10, 15, 20)),
  before_own_time_hours      numeric not null check (before_own_time_hours in (0, 1, 2, 3.5, 5, 7)),
  before_consults_per_day    integer not null check (before_consults_per_day in (6, 8, 12, 16, 20, 24)),
  after_minutes_per_consult  numeric not null check (after_minutes_per_consult in (3, 5, 8, 10, 15, 20)),
  after_own_time_hours       numeric not null check (after_own_time_hours in (0, 1, 2, 3.5, 5, 7)),
  after_consults_per_day     integer not null check (after_consults_per_day in (6, 8, 12, 16, 20, 24))
);

create table if not exists public.user_feedback (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  answers    jsonb not null check (jsonb_typeof(answers) = 'object' and octet_length(answers::text) <= 4096)
);

alter table public.paperwork_check_pairs enable row level security;
alter table public.user_feedback enable row level security;
revoke all on table public.paperwork_check_pairs, public.user_feedback from anon, authenticated;

create or replace function public.save_paperwork_pair(
  p_before_minutes numeric, p_before_own numeric, p_before_consults integer,
  p_after_minutes  numeric, p_after_own  numeric, p_after_consults  integer
) returns void
language sql security definer set search_path = ''
as $$
  insert into public.paperwork_check_pairs (
    before_minutes_per_consult, before_own_time_hours, before_consults_per_day,
    after_minutes_per_consult, after_own_time_hours, after_consults_per_day)
  values (p_before_minutes, p_before_own, p_before_consults, p_after_minutes, p_after_own, p_after_consults);
$$;

create or replace function public.save_user_feedback(p_answers jsonb) returns void
language sql security definer set search_path = ''
as $$
  insert into public.user_feedback (answers) values (p_answers);
$$;

revoke all on function public.save_paperwork_pair(numeric, numeric, integer, numeric, numeric, integer) from public;
revoke all on function public.save_user_feedback(jsonb) from public;
grant execute on function public.save_paperwork_pair(numeric, numeric, integer, numeric, numeric, integer) to anon;
grant execute on function public.save_user_feedback(jsonb) to anon;
