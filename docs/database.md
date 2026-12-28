# Database

Supabase Postgres. The schema below is the live project as exported on 28 Dec 2026 (`supabase/export-current-setup.sql`), plus the three Phase 3 migrations, which were applied to the live project the same day. `supabase/migrations/20261228100000_baseline_schema.sql` rebuilds the exported schema exactly: a rebuilt copy's export matched the live export row for row (134 of 134).

## Tables and relationships

A PNG copy of this diagram is in [`docs/diagrams/database-er.png`](diagrams/database-er.png).

```mermaid
erDiagram
  AUTH_USERS ||--|| USERS : "profile created by trigger"
  AUTH_USERS ||--o{ EMAIL_VERIFICATIONS : "verification links"
  USERS ||--o{ PROJECTS : "created_by (project lead)"
  PROBLEMS |o--o{ PROJECTS : "problem_id"
  PROJECTS ||--o{ FEATURES : "project_id, cascade delete"
  USERS |o--o{ FEATURES : "assigned_to"
  PROJECTS ||--o{ CONTRIBUTIONS : "project_id, cascade delete"
  FEATURES |o--o{ CONTRIBUTIONS : "feature_id"
  USERS ||--o{ CONTRIBUTIONS : "user_id (requester)"
  USERS ||--o{ POINT_EVENTS : "user_id"

  AUTH_USERS {
    uuid id PK
    text email
    jsonb raw_user_meta_data "full_name from sign-up"
  }
  USERS {
    uuid id PK "same as auth.users.id"
    text email UK
    text full_name
    text avatar_url
    text company_domain "part of the email after @"
    text role "engineer, lead_engineer, manager, platform_admin"
    int points "running total"
    text preferred_ai_provider "anthropic or gemini"
    text anthropic_api_key "encrypted, server-only"
    text gemini_api_key "encrypted, server-only"
    timestamptz email_verified_at
    timestamptz created_at
  }
  PROBLEMS {
    uuid id PK
    text title
    text description
    text source "github, hackernews, stackoverflow"
    text source_url
    text ai_summary
    text_array tags
    timestamptz created_at
  }
  PROJECTS {
    uuid id PK
    text name
    text pitch
    text_array tech_stack
    uuid problem_id FK
    uuid created_by FK
    text company_domain "which company sees it"
    text status "active, completed, archived"
    timestamptz created_at
  }
  FEATURES {
    uuid id PK
    uuid project_id FK
    text title
    text description
    text status "todo, in_progress, in_review, done"
    uuid assigned_to FK
    text review_notes "from the assignee"
    text review_comments "from the lead"
    timestamptz created_at
  }
  CONTRIBUTIONS {
    uuid id PK
    uuid project_id FK
    uuid feature_id FK
    uuid user_id FK
    text status "pending, approved, rejected"
    timestamptz created_at
  }
  POINT_EVENTS {
    uuid id PK
    uuid user_id FK
    text event_type "project_published, contribution_approved, feature_completed"
    int points
    jsonb metadata "project_id, feature_id or contribution_id"
    timestamptz created_at
  }
  EMAIL_VERIFICATIONS {
    uuid id PK
    uuid user_id FK
    text email
    text token UK
    timestamptz expires_at
    timestamptz created_at
  }
```

Notes:
- **`users.company_domain`** is set by the sign-up trigger from the email address. It decides who sees whose projects and profiles.
- **The project lead** is whoever created the project (`projects.created_by`). The `lead_engineer` role exists in the check constraint but the app doesn't use it.
- **`users.points`** is the running total shown on the manager page. `point_events` is the history shown on the engineer dashboard and used by the CSV report. `award_points` updates both together.
- **`problems`** is meant to cache AI search results, but the app's insert doesn't match the columns, so it stays empty (see the README's known limitations).

## Functions and trigger

| Name | Runs as | Who may call it | Purpose |
|---|---|---|---|
| `get_my_company_domain()` | owner (security definer), `search_path = ''` | signed-in users (inside RLS policies) | the caller's company, used by the read policies |
| `handle_new_user()` | owner, `search_path = ''` | trigger only | `AFTER INSERT ON auth.users`: creates the `public.users` row (role `engineer`, company = email domain) |
| `award_points(p_user_id, p_amount, p_event_type, p_metadata)` | owner, `search_path = ''` | **server only** (`service_role`) | records the event and adds to the total in one step; returns `false` and changes nothing if this achievement was already awarded |
| `increment_points(user_id, amount)` | owner, `search_path = ''` | **server only** | older helper; the app no longer calls it |

Once-only points are enforced by three unique partial indexes on `point_events`: one award per `feature_id` for `feature_completed`, per `contribution_id` for `contribution_approved`, and per `project_id` for `project_published`.

## Access rules (live since 28 Dec 2026)

**Privileges** (checked before RLS):

| Table | Logged-out (`anon`) | Signed-in (`authenticated`) |
|---|---|---|
| `users` | none | read 10 columns: `id, full_name, avatar_url, email, company_domain, role, points, created_at, preferred_ai_provider, email_verified_at`; no API key columns, no writes |
| `projects`, `features`, `contributions`, `point_events` | none | read only |
| `email_verifications` | none | none (server only) |
| `problems` | Supabase defaults (unchanged) | Supabase defaults (unchanged); RLS allows reading and adding |

All writes happen in API routes with the service key, after permission checks in code.

**Row level security policies** (all read rules, except `problems`):

| Table | Policy | Rows a signed-in user can read |
|---|---|---|
| `users` | `users_read_own` | their own profile |
| `users` | `users_read_same_company` | everyone in the same company |
| `users` | `users_read_project_teammates` | leads and approved contributors of projects they share |
| `projects` | `projects_read_same_company` | projects of their company |
| `features` | `features_read` | features of their company's projects |
| `contributions` | `contributions_read_own` | their own requests |
| `contributions` | `contributions_read_as_lead` | requests on projects they lead |
| `point_events` | `point_events_read_own` | their own points history |
| `problems` | `problems_read_authenticated`, `problems_insert_authenticated` | all cached problems; may add |

Removed on 28 Dec 2026, because they allowed browser writes or duplicated another rule: `users_update_own`, `projects_insert`, `projects_update_own`, `features_insert`, `features_update`, `contributions_insert_own`, `contributions_update_as_lead`, `Users can insert point_events`, `managers_read_team`.

## Migrations

Run in name order on a **new** database. On the **live** project the baseline must never be run, because the schema already exists.

| File | What it does | Live project |
|---|---|---|
| `20261228100000_baseline_schema.sql` | tables, constraints, functions, trigger and policies as exported | already present: do not run |
| `20261228110000_award_points_once.sql` | once-only unique indexes and `award_points`; stops with a clear message if old double awards exist | run 28 Dec 2026, **before** deploying the new code |
| `20261228120000_block_direct_browser_writes.sql` | removes browser write rights; `increment_points` server-only | run 28 Dec 2026, **after** the deploy |
| `20261228130000_hide_api_keys_and_tidy_rules.sql` | hides API key columns, drops the 9 policies above, fixes `search_path` | run 28 Dec 2026, after the previous one |

Each file is safe to run twice and ends with a result check where useful.

## Other SQL in the repository

| File | Changes data? | Use |
|---|---|---|
| `supabase/export-current-setup.sql` | no | lists tables, constraints, policies, privileges, functions and triggers (run in the SQL Editor, download as CSV) |
| `supabase/reports/find-duplicate-points.sql` | no | points given more than once; users whose stored total differs from their history |
| `supabase/maintenance/remove-duplicate-points.sql` | **yes** | removes double awards and takes the points back. Only needed if the points migration stops; it was not needed on the live project. |
| `supabase/tests/*` | no (local only) | `run.sh` checks the rules on a throwaway local Postgres (Docker) |
