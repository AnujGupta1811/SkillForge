# Architecture

SkillForge is a Next.js 16 app hosted on Vercel, backed by Supabase (Postgres and Auth). This page describes how the parts fit together as of the field-project changes (December 2026).

The diagrams are written in Mermaid (GitHub draws them). PNG copies for documents and slides are in [`docs/diagrams/`](diagrams/).

## System overview

```mermaid
flowchart TB
  subgraph Browser
    PAGES["Pages (React client components)<br/>dashboard · board · workspace · manager · settings"]
  end

  subgraph Vercel["Next.js on Vercel"]
    PROXY["proxy.ts<br/>refreshes the Supabase session,<br/>sends logged-out users to /auth"]
    API["API routes · app/api/**/route.ts<br/>1. who are you? (session)<br/>2. may you? (lead, company, role)<br/>3. read/write with the server key"]
    LIB["lib/<br/>feature-rules · validation · encryption ·<br/>points · contribution-report · ai-call"]
  end

  subgraph Supabase
    AUTH["Supabase Auth<br/>email + Google"]
    DB[("Postgres<br/>row level security on all tables")]
  end

  EXT["Outside services<br/>Anthropic Claude / Google Gemini (user's own API key)<br/>GitHub · Hacker News · Stack Overflow<br/>Gmail SMTP (nodemailer)"]

  PAGES -->|"fetch /api/... (session cookie)"| API
  PAGES -->|"page loads"| PROXY
  PAGES -.->|"sign in / sign up"| AUTH
  PAGES -.->|"small reads (own profile, live board updates), limited by RLS"| DB
  API --> LIB
  API ==>|"service key, after checks"| DB
  API -->|"AI prompts · problem search · emails"| EXT
  LIB ~~~ EXT
  AUTH -->|"trigger creates public.users row"| DB
```

## Who can read and write what

```mermaid
flowchart LR
  subgraph Browser["Browser (signed-in user)"]
    R["read"]
    W["change something"]
  end
  R -->|"SELECT only, filtered by RLS policies;<br/>API key columns hidden"| DB[("Postgres")]
  W --> API["API route"]
  API -->|"checks: signed in · lead · same company ·<br/>manager role · valid input · allowed board move"| OK{"allowed?"}
  OK -->|"no"| E["400 / 401 / 403 / 404 / 409"]
  OK -->|"yes"| DB
  W -.-x|"direct INSERT / UPDATE / DELETE:<br/>permission denied (no write grants)"| DB
```

- **Reads** with the user's session are limited by row level security (RLS). The sidebar reads the user's own profile this way, the project workspace listens for live updates to its features (Supabase Realtime, which applies the same rules), and the manager page checks the role with the user's session on the server.
- **Writes** always go through an API route. The route checks permissions in code, then writes with the service key. Signed-in users have no write grants, so writing directly is refused by the database (migration `20261228120000`).
- **Points** are only added by the server through the `award_points` database function, which refuses a second award for the same achievement.

## Example: a lead approves a feature as done

```mermaid
sequenceDiagram
  actor Lead
  participant Page as Workspace page
  participant API as PATCH /api/features/[id]
  participant Rules as lib/feature-rules
  participant DB as Supabase Postgres
  Lead->>Page: clicks Approve
  Page->>API: { status: "done" } + session cookie
  API->>DB: who is this? (auth.getUser)
  API->>DB: read the feature and its project
  API->>Rules: checkFeatureMove("in_review", "done", lead?)
  Rules-->>API: ok (only the lead, only from review)
  API->>DB: UPDATE features SET status='done' WHERE id=… AND status='in_review'
  DB-->>API: 1 row (a second click would match 0 rows → 409)
  API->>DB: award_points(assignee, 20, 'feature_completed', {feature_id})
  DB-->>API: true (false if already awarded)
  API-->>Page: updated feature
  API-)Lead: email to the assignee (Gmail)
```

## Board rules

```mermaid
stateDiagram-v2
  direction LR
  [*] --> todo
  todo --> in_progress: lead starts it, or lead approves a request (+10 to requester)
  in_progress --> in_review: person assigned submits
  in_review --> in_progress: lead requests changes
  in_review --> done: lead approves (+20 to person assigned)
  done --> [*]
```

Any move not listed is refused (`lib/feature-rules.ts`). "Done" is final, so its points cannot be earned twice.

## Main modules

| File | Responsibility |
|---|---|
| `proxy.ts` | Refreshes the session on page loads; redirects `/dashboard/*` to `/auth` when logged out, and `/`, `/auth` to `/dashboard` when logged in |
| `lib/supabase/server.ts` | `createClient()` (user's session, RLS applies) and `createAdminClient()` (service key, server only) |
| `lib/feature-rules.ts` | Allowed board moves and who may make them; points amounts |
| `lib/validation.ts` | Input checks for every route that writes or calls the AI |
| `lib/points.ts` | `awardPoints()` → `award_points` (event and total saved together, once) |
| `lib/encryption.ts` | AES-256-GCM encryption of saved AI keys (`API_KEY_ENCRYPTION_SECRET`) |
| `lib/get-user-api-key.ts`, `lib/ai-call.ts`, `lib/ai-models.ts` | Decrypts the user's key and calls Claude or Gemini |
| `lib/contribution-report.ts` | Manager CSV rows and safe CSV output (quoting, formula guard) |
| `lib/emails/` | HTML templates (user text escaped) and the Gmail sender |
| `app/globals.css` | The "Forge" colour tokens every screen uses |

## API routes

| Route | Who may call it | What it does |
|---|---|---|
| `POST /api/auth/send-verification` | signed-in user, for themselves | creates a verification link; 1 per minute |
| `GET /api/auth/verify-email` | anyone with a valid token | marks the email verified |
| `GET/POST/DELETE /api/user/api-key` | signed-in user, own row | checks, encrypts and saves the AI key; shows the last 4 characters |
| `POST /api/problems` | signed-in user with an AI key | searches the three sources and asks the AI to pick problems |
| `POST /api/generate-project` | signed-in user with an AI key | AI project plan |
| `POST /api/publish-project` | signed-in user | saves the project and features together (+50 once) |
| `GET /api/projects`, `GET /api/projects/[id]` | same company only | board list, project details |
| `POST /api/contributions` | same company, not the lead | requests one or more free features |
| `GET /api/contributions` | lead sees all, others their own | pending requests |
| `PATCH /api/contributions/[id]` | project lead | approve (+10 once) or decline a pending request |
| `PATCH /api/features/[id]` | lead or assignee, per board rules | moves, review notes and comments, done (+20 once) |
| `GET /api/dashboard` | self; managers for their own company; platform admins for any company | engineer dashboard data |
| `GET /api/manager/team`, `GET /api/manager/engineer/[id]` | manager or admin, same company | team page and engineer panel |
| `GET /api/manager/report` | manager or admin, same company | contributions CSV (`?engineer=id` for one person) |
| `GET /auth/callback` | Supabase redirect | finishes Google/OTP sign-in; only same-site `next` paths |

## Deployment

- Vercel builds and deploys `main` automatically; a branch push gets a private preview URL.
- Environment variables live in Vercel (Production and Preview) and in `.env.local` for development. See the table in the README.
- Database changes are SQL files in `supabase/migrations/`, run by hand in the Supabase SQL Editor (see [database.md](database.md#migrations)).
