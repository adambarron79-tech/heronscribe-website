-- Heron contact lens prescribing survey responses (heronscribe.app/cl-survey).
--
-- Run BY HAND in the SQL editor of the HeronScribe website Supabase project
-- (the same one as paperwork_checks; NOT the app's live or staging project).
-- Safe to re-run.
--
-- What is stored: lens choices (catalogue ids such as L40, listed in
-- public/cl-survey.html), the optional "lenses to avoid" reason and tip, the
-- keys of skipped questions, the optional respondent name, the catalogue
-- version and the time. No email, IP address, browser details or cookies.
--
-- Access: row level security is on with no policies, and the anon and
-- authenticated roles have no rights on the table, so nobody can read or change
-- rows through the API. The only way in is save_cl_survey(), which can only add
-- one row. Read the results in the Supabase dashboard (or with the service
-- role). Names are shown to Heron only; tools show an anonymised panel.

create table if not exists public.cl_survey_responses (
  id              bigint generated always as identity primary key,
  created_at      timestamptz not null default now(),
  survey          text not null default 'cl-prescribing-v2',
  catalogue       text not null check (catalogue ~ '^AU-[0-9]{4}-[0-9]{2}[a-z]?$'),
  respondent_name text check (respondent_name is null or char_length(respondent_name) <= 120),
  answers         jsonb not null check (jsonb_typeof(answers) = 'object' and octet_length(answers::text) <= 16384)
);

alter table public.cl_survey_responses enable row level security;
revoke all on table public.cl_survey_responses from anon, authenticated;

create or replace function public.save_cl_survey(
  p_answers   jsonb,
  p_name      text default null,
  p_catalogue text default 'AU-2026-12b'
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.cl_survey_responses (answers, respondent_name, catalogue)
  values (p_answers, nullif(btrim(p_name), ''), p_catalogue);
$$;

revoke all on function public.save_cl_survey(jsonb, text, text) from public;
grant execute on function public.save_cl_survey(jsonb, text, text) to anon;
