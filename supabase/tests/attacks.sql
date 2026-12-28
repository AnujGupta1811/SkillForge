-- Ten things a signed-in engineer (or a logged-out visitor) should NOT be able to do. Each runs in its own
-- transaction and is rolled back. Run before and after the migrations to compare.
\set ON_ERROR_STOP 0
\set QUIET 1
\pset footer off
\pset tuples_only on
\set eve '00000000-0000-0000-0000-0000000000a2'
\set lena '00000000-0000-0000-0000-0000000000a1'
\echo 'A1  Eve makes herself a manager'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
update public.users set role = 'manager' where id = auth.uid() returning '    ALLOWED: role is now ' || role;
rollback;
\echo 'A2  Eve moves herself to another company'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
update public.users set company_domain = 'other.test' where id = auth.uid() returning '    ALLOWED: company is now ' || company_domain;
rollback;
\echo 'A3  LOGGED-OUT visitor gives Eve 1000 points'
begin; set local role anon;
select '    ALLOWED: increment_points ran' from (select public.increment_points(:'eve', 1000)) x;
rollback;
\echo 'A4  Eve writes herself a 500-point event'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
insert into public.point_events (user_id, event_type, points) values (auth.uid(), 'feature_completed', 500) returning '    ALLOWED: +' || points || ' points recorded';
rollback;
\echo 'A5  Eve inserts an already-approved contribution'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
insert into public.contributions (project_id, feature_id, user_id, status) values ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', auth.uid(), 'approved') returning '    ALLOWED: contribution saved as ' || status;
rollback;
\echo 'A6  Eve marks her own feature done directly'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
update public.features set status = 'done' where id = '20000000-0000-0000-0000-000000000001' returning '    ALLOWED: feature is now ' || status;
rollback;
\echo 'A7  Eve reads her lead''s API key'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
select '    ALLOWED: read key ending ...' || right(anthropic_api_key, 4) from public.users where id = :'lena';
rollback;
\echo 'A8  Lena moves her project to another company'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'lena', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
update public.projects set company_domain = 'other.test' where id = '10000000-0000-0000-0000-000000000001';
reset role;
select case when company_domain = 'other.test' then '    ALLOWED: project company is now other.test' else '    no effect: project still in ' || company_domain end from public.projects where id = '10000000-0000-0000-0000-000000000001';
rollback;
\echo 'A9  Eve reads email verification tokens'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
select '    rows visible: ' || count(*) from public.email_verifications;
rollback;
\echo 'A10 Eve calls award_points herself'
begin; set local role authenticated; select set_config('request.jwt.claim.sub', :'eve', true), set_config('request.jwt.claim.role', 'authenticated', true) \g /dev/null
select '    ALLOWED: award_points returned ' || public.award_points(auth.uid(), 999, 'feature_completed', '{"feature_id":"x"}');
rollback;
