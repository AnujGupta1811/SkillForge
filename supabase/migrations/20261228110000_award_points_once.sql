-- Phase 3 (2026-12-28): points can only be given once per achievement, enforced by the database.
--
-- Live project: run this BEFORE deploying the Phase 3 code (the new code calls award_points).
-- It is safe with the old code still running. Safe to run more than once.
--
-- If it stops with "awarded more than once", earlier bugs already gave double points:
-- see supabase/reports/find-duplicate-points.sql, and optionally
-- supabase/maintenance/remove-duplicate-points.sql, then run this again.

begin;

-- 1. Refuse to continue if old double awards exist (the unique rule below can't be added over them)
do $$
declare
  duplicates integer;
begin
  select count(*) into duplicates
  from (
    select 1
    from (
      select event_type,
             case event_type
               when 'feature_completed' then metadata->>'feature_id'
               when 'contribution_approved' then metadata->>'contribution_id'
               else metadata->>'project_id'
             end as achievement
      from public.point_events
      where event_type in ('feature_completed', 'contribution_approved', 'project_published')
    ) awards
    where achievement is not null
    group by event_type, achievement
    having count(*) > 1
  ) duplicated_achievements;

  if duplicates > 0 then
    raise exception 'Found % achievement(s) awarded more than once. See supabase/reports/find-duplicate-points.sql before running this again.', duplicates;
  end if;
end $$;

-- 2. One award per completed feature, approved request and published project
create unique index if not exists point_events_once_per_feature
  on public.point_events ((metadata->>'feature_id'))
  where event_type = 'feature_completed';

create unique index if not exists point_events_once_per_contribution
  on public.point_events ((metadata->>'contribution_id'))
  where event_type = 'contribution_approved';

create unique index if not exists point_events_once_per_project
  on public.point_events ((metadata->>'project_id'))
  where event_type = 'project_published';

-- 3. Record the event and add to the user's total together. Returns false (and changes nothing)
--    when this achievement was already awarded, so calling it twice gives points once.
create or replace function public.award_points(p_user_id uuid, p_amount integer, p_event_type text, p_metadata jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.point_events (user_id, event_type, points, metadata)
  values (p_user_id, p_event_type, p_amount, p_metadata);

  update public.users set points = points + p_amount where id = p_user_id;
  return true;
exception
  when unique_violation then
    return false;
end;
$$;

-- Only the server may call it
revoke execute on function public.award_points(uuid, integer, text, jsonb) from public, anon, authenticated;
grant execute on function public.award_points(uuid, integer, text, jsonb) to service_role;

commit;
