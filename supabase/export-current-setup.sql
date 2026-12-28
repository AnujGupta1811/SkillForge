-- READ-ONLY. Lists SkillForge's current database setup (tables, columns, constraints, indexes,
-- RLS switches, policies, grants, functions, triggers) so it can be reviewed and turned into
-- migration files. It changes nothing and reads no row data (no emails, no keys).
--
-- How to run: Supabase dashboard -> SQL Editor -> New query -> paste this file -> Run.
-- Then click "Export" -> "Download CSV" on the result and send the file.

with
cols as (
  select '1 column'::text as section, c.table_name::text as object,
         (c.column_name || ' ' || c.data_type
          || case when c.is_nullable = 'NO' then ' not null' else '' end
          || coalesce(' default ' || c.column_default, ''))::text as detail,
         c.ordinal_position::int as ord
  from information_schema.columns c
  where c.table_schema = 'public'
),
cons as (
  select '2 constraint'::text, rel.relname::text, (con.conname || ': ' || pg_get_constraintdef(con.oid))::text, 0
  from pg_constraint con
  join pg_class rel on rel.oid = con.conrelid
  join pg_namespace n on n.oid = rel.relnamespace
  where n.nspname = 'public'
),
idx as (
  select '3 index'::text, tablename::text, indexdef::text, 0
  from pg_indexes
  where schemaname = 'public'
),
rls as (
  select '4 rls'::text, c.relname::text,
         (case when c.relrowsecurity then 'RLS ON' else 'RLS OFF' end
          || case when c.relforcerowsecurity then ' (forced)' else '' end)::text, 0
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p')
),
pol as (
  select '5 policy'::text, tablename::text,
         (policyname || ' | ' || cmd || ' | roles=' || array_to_string(roles, ',')
          || ' | using=' || coalesce(qual, '-') || ' | check=' || coalesce(with_check, '-'))::text, 0
  from pg_policies
  where schemaname = 'public'
),
grants as (
  select '6 table grant'::text, c.relname::text,
         ((case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end)
          || ': ' || string_agg(a.privilege_type, ', ' order by a.privilege_type))::text, 0
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  cross join lateral aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v')
    and (a.grantee = 0 or a.grantee::regrole::text in ('anon', 'authenticated'))
  group by c.relname, a.grantee
),
fns as (
  select '7 function'::text,
         (p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')')::text,
         ((case when p.prosecdef then 'SECURITY DEFINER' else 'SECURITY INVOKER' end)
          || ' | execute granted to: '
          || coalesce((select string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, ', ')
                       from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                       where a.privilege_type = 'EXECUTE'), '-')
          || E'\n' || pg_get_functiondef(p.oid))::text, 0
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prokind = 'f'
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
),
trg as (
  select '8 trigger'::text, (event_object_schema || '.' || event_object_table)::text,
         (trigger_name || ': ' || action_timing || ' ' || event_manipulation || ' -> ' || action_statement)::text, 0
  from information_schema.triggers
  where event_object_schema in ('public', 'auth')
)
select section, object, detail
from (
  select * from cols
  union all select * from cons
  union all select * from idx
  union all select * from rls
  union all select * from pol
  union all select * from grants
  union all select * from fns
  union all select * from trg
) t
order by section, object, ord, detail;
