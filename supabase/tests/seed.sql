-- Sample company for the rules check: Lena (lead), Eve (engineer), Max (manager) at acme.test, Olga at other.test.
-- Sign-ups go through auth.users so the real trigger creates the profiles. Includes one planted double award
-- (feature f-old) to show the points migration's safety check. The API key is fake.
create role supabase_auth_admin nologin;
grant usage on schema auth to supabase_auth_admin;
grant insert, select on auth.users to supabase_auth_admin;
set role supabase_auth_admin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1', 'lena@acme.test', '{"full_name":"Lena (lead)"}'),
 ('00000000-0000-0000-0000-0000000000a2', 'eve@acme.test',  '{"full_name":"Eve (engineer)"}'),
 ('00000000-0000-0000-0000-0000000000a3', 'max@acme.test',  '{"full_name":"Max (manager)"}'),
 ('00000000-0000-0000-0000-0000000000b1', 'olga@other.test','{"full_name":"Olga (other company)"}');
reset role;
update public.users set role = 'manager' where email = 'max@acme.test';
update public.users set anthropic_api_key = 'sk-ant-FAKE-LENA-KEY-0000' where email = 'lena@acme.test';
insert into public.projects (id, name, created_by, company_domain) values
 ('10000000-0000-0000-0000-000000000001', 'Bug Triage Bot', '00000000-0000-0000-0000-0000000000a1', 'acme.test'),
 ('10000000-0000-0000-0000-000000000002', 'Other Co Project', '00000000-0000-0000-0000-0000000000b1', 'other.test');
insert into public.features (id, project_id, title, status, assigned_to) values
 ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Webhook intake', 'in_review', '00000000-0000-0000-0000-0000000000a2'),
 ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Dashboard', 'todo', null);
insert into public.email_verifications (user_id, email, token, expires_at) values
 ('00000000-0000-0000-0000-0000000000a2', 'eve@acme.test', 'secret-token-123', now() + interval '1 day');
-- An old double award (the Phase 2 bug): feature f-old completed twice for Eve
insert into public.point_events (user_id, event_type, points, metadata) values
 ('00000000-0000-0000-0000-0000000000a2', 'feature_completed', 20, '{"feature_id":"f-old"}'),
 ('00000000-0000-0000-0000-0000000000a2', 'feature_completed', 20, '{"feature_id":"f-old"}');
update public.users set points = 40 where email = 'eve@acme.test';
