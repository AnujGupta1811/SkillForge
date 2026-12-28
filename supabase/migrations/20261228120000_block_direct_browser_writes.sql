-- Phase 1 security (2026-12-28)
-- The browser may still READ app tables (as the RLS policies allow) but can no longer WRITE them.
-- Every write now goes through an API route that checks permissions first and then uses the
-- server key (service_role), which is not affected by these changes.
--
-- Run this only AFTER the Phase 1 code is running: older code wrote some rows with the user's
-- login and would stop working. Safe to run more than once. Undo steps are at the bottom.

begin;

-- 1. Only the server can add points.
--    Postgres lets everyone call a new function by default, so without this any signed-in user
--    could call increment_points from the browser console and give themselves points.
do $$
declare
  fn regprocedure;
begin
  for fn in
    select p.oid::regprocedure
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'increment_points'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end $$;

-- 2. No direct writes from the browser. Without this, depending on the RLS policies, a user could
--    set their own role to 'manager', change their points or company, or approve their own request.
--    Remove every privilege, then give signed-in users back read access only.
--    Logged-out visitors (anon) get nothing, and email verification tokens stay server-only.
revoke all on
  public.users, public.projects, public.features, public.contributions, public.point_events,
  public.email_verifications
from anon, authenticated;

grant select on
  public.users, public.projects, public.features, public.contributions, public.point_events
to authenticated;

commit;

-- Result check: expect exactly five rows, each "authenticated | SELECT" (nothing for anon).
select c.relname as table_name,
       a.grantee::regrole::text as role,
       string_agg(a.privilege_type, ', ' order by a.privilege_type) as privileges
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
cross join lateral aclexplode(c.relacl) a
where n.nspname = 'public'
  and c.relname in ('users', 'projects', 'features', 'contributions', 'point_events', 'email_verifications')
  and a.grantee <> 0
  and a.grantee::regrole::text in ('anon', 'authenticated')
group by c.relname, a.grantee
order by 1, 2;

-- Undo (only if something breaks; restores Supabase's default grants):
-- grant all on public.users, public.projects, public.features, public.contributions,
--   public.point_events, public.email_verifications to anon, authenticated;
-- grant execute on function public.increment_points to anon, authenticated;
