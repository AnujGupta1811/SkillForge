-- Phase 3 (2026-12-28): tighten what signed-in users can read, and remove rules that no longer apply.
--
-- Live project: run this AFTER the Phase 3 code is deployed and after
-- 20261228120000_block_direct_browser_writes.sql. Safe to run more than once.

begin;

-- 1. API key columns are server-only.
--    users_read_same_company lets every user read colleagues' rows ("company" = email domain, so
--    all @gmail.com users count as one company). Keep those reads, but without the key columns.
--    The app now reads keys with the server key, for the signed-in user only.
revoke select on public.users from anon, authenticated;
grant select (id, full_name, avatar_url, email, company_domain, role, points, created_at,
              preferred_ai_provider, email_verified_at)
  on public.users to authenticated;

-- 2. These rules allowed browser writes that 20261228120000 already removed. Dropping them makes
--    the policy list match what is actually allowed.
drop policy if exists users_update_own on public.users;
drop policy if exists projects_insert on public.projects;
drop policy if exists projects_update_own on public.projects;
drop policy if exists features_insert on public.features;
drop policy if exists features_update on public.features;
drop policy if exists contributions_insert_own on public.contributions;
drop policy if exists contributions_update_as_lead on public.contributions;
drop policy if exists "Users can insert point_events" on public.point_events;

-- 3. Same condition as users_read_same_company; despite its name it never checked the manager role.
drop policy if exists managers_read_team on public.users;

-- 4. Functions that run with the owner's rights get a fixed search_path, so a same-named object in
--    another schema can't be swapped in. Their bodies already use schema-qualified names.
alter function public.get_my_company_domain() set search_path = '';
alter function public.handle_new_user() set search_path = '';
alter function public.increment_points(uuid, integer) set search_path = '';

commit;

-- Result check: the users columns signed-in users can read (expect 10, no *_api_key)
select string_agg(column_name, ', ' order by column_name) as readable_user_columns
from information_schema.column_privileges
where table_schema = 'public' and table_name = 'users'
  and grantee = 'authenticated' and privilege_type = 'SELECT';
