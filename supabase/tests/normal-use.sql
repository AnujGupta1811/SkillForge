-- Normal use that must keep working after the migrations: reading own profile, teammates, company projects,
-- features and points; the lead seeing requests; the server awarding points once; sign-up creating a profile.
\set ON_ERROR_STOP 0
\set QUIET 1
\pset footer off
\pset tuples_only on
\set eve '00000000-0000-0000-0000-0000000000a2'
\set lena '00000000-0000-0000-0000-0000000000a1'
-- a pending request from Eve, saved by the server (as the app now does)
set role service_role;
insert into public.contributions (project_id, feature_id, user_id, status) values ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', :'eve', 'pending');
reset role;
\echo 'R1  Eve reads her own profile'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
select '    ok: ' || email || ', role ' || role || ', ' || points || ' points' from public.users where id = auth.uid();
rollback;
\echo 'R2  Eve sees her teammates (same company only, the columns the app shows)'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
select '    ok: ' || string_agg(full_name, ', ' order by full_name) from public.users where true;
select '    avatar/email columns readable: ' || count(avatar_url is null) || ' rows' from (select id, full_name, avatar_url, email from public.users) t;
rollback;
\echo 'R3  Eve sees her company''s projects, not the other company''s'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
select '    ok: ' || string_agg(name, ', ') from public.projects;
rollback;
\echo 'R4  Eve sees the features of her company''s project'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
select '    ok: ' || count(*) || ' features' from public.features;
rollback;
\echo 'R5  Eve sees her own points history'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
select '    ok: ' || count(*) || ' event(s)' from public.point_events;
rollback;
\echo 'R6  Lena (lead) sees the pending request on her project'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'lena', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
select '    ok: ' || count(*) || ' pending request(s)' from public.contributions where status = 'pending';
rollback;
\echo 'S1  Server awards Eve 20 points for a feature, then tries again'
set role service_role;
select '    first award:  ' || public.award_points(:'eve', 20, 'feature_completed', '{"feature_id":"20000000-0000-0000-0000-000000000001"}');
select '    second award: ' || public.award_points(:'eve', 20, 'feature_completed', '{"feature_id":"20000000-0000-0000-0000-000000000001"}');
select '    Eve total now ' || points || ' (was 20); events for this feature: ' || (select count(*) from public.point_events where metadata->>'feature_id' = '20000000-0000-0000-0000-000000000001') from public.users where id = :'eve';
\echo 'S2  Server reads Lena''s API key (the app does this for the signed-in user only)'
select '    ok: key ending ...' || right(anthropic_api_key, 4) from public.users where id = :'lena';
reset role;
\echo 'S3  A new sign-up still gets a profile (trigger with the new search_path)'
set role supabase_auth_admin;
insert into auth.users (email, raw_user_meta_data) values ('new.person@acme.test', '{"full_name":"New Person"}');
reset role;
select '    ok: profile created, company ' || company_domain || ', role ' || role from public.users where email = 'new.person@acme.test';
