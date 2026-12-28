-- READ-ONLY. Shows the effect of the double-points bugs fixed in Phase 2. Changes nothing.
-- Supabase dashboard -> SQL Editor -> paste -> select ONE query -> Run (the editor shows one result at a time).

-- Query 1: points given more than once for the same thing.
--   feature_completed     same feature marked "done" again
--   contribution_approved same request approved again
--   project_published     same project name published again by the same person
select event_type, user_id, given_for, times, extra_points
from (
  select event_type, user_id,
         coalesce(metadata->>'feature_id', metadata->>'contribution_id') as given_for,
         count(*) as times,
         sum(points) - min(points) as extra_points
  from public.point_events
  where event_type in ('feature_completed', 'contribution_approved')
  group by event_type, user_id, coalesce(metadata->>'feature_id', metadata->>'contribution_id')
  having count(*) > 1

  union all

  select 'project_published', pe.user_id, p.name, count(*), sum(pe.points) - min(pe.points)
  from public.point_events pe
  join public.projects p on p.id::text = pe.metadata->>'project_id'
  where pe.event_type = 'project_published'
  group by pe.user_id, p.name
  having count(*) > 1
) duplicates
order by extra_points desc, event_type;

-- Query 2: users whose stored total (users.points, shown on the manager dashboard) differs from
-- the sum of their points history (point_events, used by the engineer dashboard).
select u.id as user_id, u.full_name, u.points as stored_points,
       coalesce(sum(pe.points), 0) as history_points,
       u.points - coalesce(sum(pe.points), 0) as difference
from public.users u
left join public.point_events pe on pe.user_id = u.id
group by u.id, u.full_name, u.points
having u.points <> coalesce(sum(pe.points), 0)
order by abs(u.points - coalesce(sum(pe.points), 0)) desc;
