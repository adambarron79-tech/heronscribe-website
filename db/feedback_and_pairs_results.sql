-- Results for the before-and-after check and the user feedback survey. Paste
-- into the website Supabase project's SQL editor. Read only.

-- 1. Before and after, by the clinicians' own estimates
select count(*) as pairs,
       round(avg(before_minutes_per_consult), 1) as minutes_before,
       round(avg(after_minutes_per_consult), 1)  as minutes_after,
       round(avg(before_own_time_hours), 1)      as own_hours_before,
       round(avg(after_own_time_hours), 1)       as own_hours_after,
       count(*) filter (where after_minutes_per_consult < before_minutes_per_consult) as fewer_minutes,
       count(*) filter (where after_minutes_per_consult = before_minutes_per_consult) as same_minutes,
       count(*) filter (where after_minutes_per_consult > before_minutes_per_consult) as more_minutes
from public.paperwork_check_pairs;

-- 2. User feedback: how many chose each answer
select q.key as question, coalesce(a.choice, q.value #>> '{}') as answer, count(*) as people
from public.user_feedback f
cross join lateral jsonb_each(f.answers) q
left join lateral jsonb_array_elements_text(case when jsonb_typeof(q.value) = 'array' then q.value else '[]' end) a(choice) on true
where q.key <> 'fix'
group by 1, 2 order by 1, 3 desc, 2;

-- 3. The one thing to fix or build next
select created_at::date as date, answers->>'fix' as fix_next
from public.user_feedback where answers->>'fix' is not null order by created_at desc;
