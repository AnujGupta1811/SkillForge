-- CHANGES DATA. Only needed if 20261228110000_award_points_once.sql stops with
-- "awarded more than once". Run supabase/reports/find-duplicate-points.sql first to see what
-- will be removed, and decide whether you agree.
--
-- For each achievement awarded more than once, keeps the earliest award, deletes the extras and
-- takes their points off the user's stored total. Everything happens in one transaction.

begin;

with ranked as (
  select id, user_id, points,
         row_number() over (
           partition by event_type,
             case event_type
               when 'feature_completed' then metadata->>'feature_id'
               when 'contribution_approved' then metadata->>'contribution_id'
               else metadata->>'project_id'
             end
           order by created_at, id
         ) as award_number
  from public.point_events
  where event_type in ('feature_completed', 'contribution_approved', 'project_published')
    and case event_type
          when 'feature_completed' then metadata->>'feature_id'
          when 'contribution_approved' then metadata->>'contribution_id'
          else metadata->>'project_id'
        end is not null
),
removed as (
  delete from public.point_events e
  using ranked r
  where e.id = r.id and r.award_number > 1
  returning e.user_id, e.points
),
per_user as (
  select user_id, sum(points) as extra_points, count(*) as extra_awards
  from removed
  group by user_id
)
update public.users u
set points = u.points - p.extra_points
from per_user p
where u.id = p.user_id
returning u.id as user_id, u.full_name, p.extra_awards as awards_removed, p.extra_points as points_removed;

commit;
