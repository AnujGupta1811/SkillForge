-- Baseline: the live SkillForge database as exported on 2026-12-28
-- (supabase/export-current-setup.sql run on project crurgcaisphicqhdlile).
--
-- DO NOT RUN THIS ON THE LIVE PROJECT. It already has everything below.
-- Use it to build a new or local database, then run the later migrations in order.
--
-- Written to be safe if run twice (if not exists / or replace / drop ... if exists).
-- Assumption: projects.tech_stack and problems.tags are text[] (the export shows only "ARRAY";
-- the app stores lists of strings in them).
-- Grants are not listed here: a Supabase project gives anon/authenticated/service_role full
-- table rights by default, and the later migrations narrow them.

-- ── Tables ────────────────────────────────────────────────────────────────────

create table if not exists public.users (
  id uuid not null primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  email text not null unique,
  company_domain text,
  role text not null default 'engineer'
    constraint users_role_check check (role = any (array['engineer', 'lead_engineer', 'manager', 'platform_admin'])),
  points integer not null default 0,
  created_at timestamptz default now(),
  anthropic_api_key text,
  gemini_api_key text,
  preferred_ai_provider text default 'anthropic'
    constraint users_preferred_ai_provider_check check (preferred_ai_provider = any (array['anthropic', 'gemini'])),
  email_verified_at timestamptz
);

create table if not exists public.problems (
  id uuid not null default gen_random_uuid() primary key,
  title text not null,
  description text,
  source text constraint problems_source_check check (source = any (array['github', 'hackernews', 'stackoverflow'])),
  source_url text,
  ai_summary text,
  tags text[],
  created_at timestamptz default now()
);

create table if not exists public.projects (
  id uuid not null default gen_random_uuid() primary key,
  name text not null,
  pitch text,
  tech_stack text[],
  problem_id uuid references public.problems (id),
  created_by uuid references public.users (id),
  company_domain text,
  status text default 'active'
    constraint projects_status_check check (status = any (array['active', 'completed', 'archived'])),
  created_at timestamptz default now()
);

create table if not exists public.features (
  id uuid not null default gen_random_uuid() primary key,
  project_id uuid references public.projects (id) on delete cascade,
  title text not null,
  description text,
  status text default 'todo'
    constraint features_status_check check (status = any (array['todo', 'in_progress', 'in_review', 'done'])),
  assigned_to uuid references public.users (id),
  created_at timestamptz default now(),
  review_notes text,
  review_comments text
);

create table if not exists public.contributions (
  id uuid not null default gen_random_uuid() primary key,
  project_id uuid references public.projects (id) on delete cascade,
  user_id uuid references public.users (id),
  feature_id uuid references public.features (id),
  status text default 'pending'
    constraint contributions_status_check check (status = any (array['pending', 'approved', 'rejected'])),
  created_at timestamptz default now()
);

create table if not exists public.point_events (
  id uuid not null default gen_random_uuid() primary key,
  user_id uuid references public.users (id),
  event_type text not null,
  points integer not null,
  metadata jsonb,
  created_at timestamptz default now()
);

create table if not exists public.email_verifications (
  id uuid not null default gen_random_uuid() primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null,
  token text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz default now()
);

-- ── Functions ─────────────────────────────────────────────────────────────────

create or replace function public.get_my_company_domain()
returns text
language sql
stable security definer
as $function$
  select company_domain from public.users where id = auth.uid();
$function$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $function$
  BEGIN
    INSERT INTO public.users (id, full_name, email, role, company_domain, points)
    VALUES (
      NEW.id,
      NEW.raw_user_meta_data->>'full_name',
      NEW.email,
      'engineer',
      split_part(NEW.email, '@', 2),
      0
    );
    RETURN NEW;
  END;
  $function$;

create or replace function public.increment_points(user_id uuid, amount integer)
returns void
language sql
security definer
as $function$
  update public.users
  set points = points + amount
  where id = user_id;
$function$;

-- Every new sign-up gets a public.users row; "company" is the part of the email after @
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Row level security ────────────────────────────────────────────────────────

alter table public.users enable row level security;
alter table public.problems enable row level security;
alter table public.projects enable row level security;
alter table public.features enable row level security;
alter table public.contributions enable row level security;
alter table public.point_events enable row level security;
alter table public.email_verifications enable row level security; -- no policies: server only

-- users
drop policy if exists users_read_own on public.users;
create policy users_read_own on public.users for select using (id = auth.uid());

drop policy if exists users_read_same_company on public.users;
create policy users_read_same_company on public.users for select using (company_domain = public.get_my_company_domain());

drop policy if exists managers_read_team on public.users;
create policy managers_read_team on public.users for select to authenticated using (company_domain = public.get_my_company_domain());

drop policy if exists users_read_project_teammates on public.users;
create policy users_read_project_teammates on public.users for select to authenticated using (
  id in (
    select projects.created_by from public.projects
    where projects.id in (
      select contributions.project_id from public.contributions where contributions.user_id = auth.uid()
      union
      select projects_1.id from public.projects projects_1 where projects_1.created_by = auth.uid()
    )
    union
    select contributions.user_id from public.contributions
    where contributions.project_id in (
      select contributions_1.project_id from public.contributions contributions_1 where contributions_1.user_id = auth.uid()
      union
      select projects.id from public.projects where projects.created_by = auth.uid()
    )
    and contributions.status = 'approved'
  )
);

drop policy if exists users_update_own on public.users;
create policy users_update_own on public.users for update using (auth.uid() = id);

-- problems
drop policy if exists problems_read_authenticated on public.problems;
create policy problems_read_authenticated on public.problems for select using (auth.role() = 'authenticated');

drop policy if exists problems_insert_authenticated on public.problems;
create policy problems_insert_authenticated on public.problems for insert with check (auth.role() = 'authenticated');

-- projects
drop policy if exists projects_read_same_company on public.projects;
create policy projects_read_same_company on public.projects for select to authenticated using (company_domain = public.get_my_company_domain());

drop policy if exists projects_insert on public.projects;
create policy projects_insert on public.projects for insert to authenticated with check (company_domain = public.get_my_company_domain());

drop policy if exists projects_update_own on public.projects;
create policy projects_update_own on public.projects for update to authenticated using (created_by = auth.uid());

-- features
drop policy if exists features_read on public.features;
create policy features_read on public.features for select to authenticated using (
  project_id in (select projects.id from public.projects where projects.company_domain = public.get_my_company_domain())
);

drop policy if exists features_insert on public.features;
create policy features_insert on public.features for insert to authenticated with check (
  project_id in (select projects.id from public.projects where projects.created_by = auth.uid())
);

drop policy if exists features_update on public.features;
create policy features_update on public.features for update to authenticated using (
  assigned_to = auth.uid()
  or project_id in (select projects.id from public.projects where projects.created_by = auth.uid())
);

-- contributions
drop policy if exists contributions_read_own on public.contributions;
create policy contributions_read_own on public.contributions for select to authenticated using (user_id = auth.uid());

drop policy if exists contributions_read_as_lead on public.contributions;
create policy contributions_read_as_lead on public.contributions for select to authenticated using (
  project_id in (select projects.id from public.projects where projects.created_by = auth.uid())
);

drop policy if exists contributions_insert_own on public.contributions;
create policy contributions_insert_own on public.contributions for insert to authenticated with check (user_id = auth.uid());

drop policy if exists contributions_update_as_lead on public.contributions;
create policy contributions_update_as_lead on public.contributions for update to authenticated using (
  project_id in (select projects.id from public.projects where projects.created_by = auth.uid())
);

-- point_events
drop policy if exists point_events_read_own on public.point_events;
create policy point_events_read_own on public.point_events for select using (user_id = auth.uid());

drop policy if exists "Users can insert point_events" on public.point_events;
create policy "Users can insert point_events" on public.point_events for insert to authenticated with check (user_id = auth.uid());
