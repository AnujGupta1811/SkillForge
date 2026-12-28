# SkillForge

> Turn downtime into recognition.

SkillForge is a platform for engineers between client projects. Instead of waiting on the bench, they find real problems to solve, turn one into a project plan with AI, build it with teammates, and earn points that their manager can see. Managers get a team view of who is active and what they are finishing.

Live site: <https://skill-forge-gules-alpha.vercel.app>

---

## What it does

**For engineers**
- **Find a problem.** Enter a skill and a level. SkillForge searches GitHub issues, Hacker News and Stack Overflow, and an AI picks the best matches. AI features use the engineer's own Anthropic or Gemini API key, saved encrypted.
- **Get a project plan.** Claude or Gemini turns the chosen problem into a project with features and a tech stack, which can be edited before publishing.
- **Build together.** Published projects appear on the company's board. Engineers ask to take features, then submit them for review.
- **Get recognised.** Approved work earns points, an activity history and skill tags on the engineer's dashboard.

**For project leads** (whoever published the project)
- Start features themselves, approve or decline requests, review submitted work, ask for changes, and approve "done". Only the lead can approve "done".

**For managers**
- A team page with a summary, a "needs attention" list (no points earned in 14 days), a sortable table, and a details panel per engineer.
- A CSV download of each engineer's contributions, for the whole team or one person. It is limited to the manager's own company and checked on the server.

**Points**

| Event | Points | Given once per |
|---|---|---|
| Project published | 50 | project |
| Contribution request approved | 10 | request |
| Feature approved as done | 20 | feature |

Email notifications (via Gmail) go out for sign-up verification, new requests, approvals and declines, work submitted for review, changes requested, and features marked done.

---

## How it is built

```mermaid
flowchart LR
  B["Browser<br/>(Next.js pages)"] -->|"API calls with the session cookie"| N["Next.js on Vercel<br/>API routes check who you are<br/>and what you may do"]
  B -->|"reads only, limited by RLS"| S[("Supabase<br/>Auth + Postgres")]
  N -->|"writes with the server key<br/>after the checks"| S
  N --> AI["Anthropic / Gemini<br/>(user's own key)"]
  N --> P["GitHub · Hacker News ·<br/>Stack Overflow"]
  N --> G["Gmail SMTP"]
```

The browser can read data as the database's row rules (RLS) allow, but it cannot write: every change goes through an API route that checks permissions first. Details are in [docs/architecture.md](docs/architecture.md), and the tables and access rules in [docs/database.md](docs/database.md).

| Layer | Technology |
|---|---|
| Framework | Next.js 16.5 (App Router, Turbopack), React 19.2 |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4, shadcn/ui, Radix UI, Lucide icons |
| Database and auth | Supabase (Postgres with row level security, Supabase Auth with email and Google) |
| AI | Anthropic Claude (`claude-sonnet-4-20250514`) or Google Gemini (`gemini-2.5-flash`) |
| Email | Nodemailer with a Gmail app password |
| Hosting | Vercel (deploys from `main`) |
| Tests | Node's built-in test runner (`node --test`), no extra test library |

---

## Getting started

### Prerequisites
- Node.js 22.18 or newer (Next.js needs 20.9+, and the tests and the key script run TypeScript directly, which needs 22.18+)
- A Supabase project
- A Gmail account with an app password, if you want emails to send
- Docker, only for the optional database rules check

### 1. Install
```bash
git clone https://github.com/AnujGupta1811/SkillForge.git
cd SkillForge
npm ci
cp .env.example .env.local
```

### 2. Settings (`.env.local`)

| Variable | Needed | What it is |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Supabase publishable (anon) key |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Server-only key; never expose it to the browser |
| `API_KEY_ENCRYPTION_SECRET` | yes | Encrypts users' saved AI keys. Generate once and keep it safe: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Changing it makes saved keys unreadable. |
| `NEXT_PUBLIC_APP_URL` | yes | Base URL for email links, e.g. `http://localhost:3000` |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | for email | Gmail account used to send notifications |
| `STACKOVERFLOW_KEY` | optional | Raises the Stack Exchange API rate limit |

The same variables must be set in Vercel (Production and Preview) for the live site.

### 3. Database
For a **new** Supabase project, run the files in `supabase/migrations/` in name order in the Supabase SQL Editor (see [docs/database.md](docs/database.md#migrations)). In Supabase Auth:
- turn **Confirm email** off (SkillForge sends its own verification email)
- enable Google if wanted
- add your site URL, and `http://localhost:3000/**` for local development, under **Authentication → URL Configuration → Redirect URLs**

The **live** project already has all migrations applied (28 Dec 2026). Never run the baseline file there.

### 4. Run
```bash
npm run dev        # http://localhost:3000
npm run build      # production build
```

---

## Testing

```bash
npm test                      # 81 tests, about 1 second
bash supabase/tests/run.sh    # database rules check on a throwaway local Postgres (needs Docker)
npm run lint
```

- **`npm test`** runs the real API route handlers against an in-memory stand-in for Supabase, plus unit tests for the rules, input checks, encryption and CSV report. It covers who may move a feature and approve "done", points given once (including two clicks at the same time), contribution requests, publishing all-or-nothing, the session-based verification email, encrypted API keys, the company boundary, safe redirects and the manager report. The stand-in does not enforce database row rules; those are covered by the next check.
- **`supabase/tests/run.sh`** builds a copy of the live database from the baseline migration, runs ten attacks against the rules as they were, applies the migrations, runs them again, and checks that normal use still works.

---

## Security model (summary)

- **Identity comes from the session**, never from the request body (e.g. the verification email).
- **API routes check permissions** (signed in, project lead, same company, manager role) before reading or writing with the server key.
- **The browser cannot write to the database.** Signed-in users have read access only, limited by row level security. `increment_points` and `award_points` can only be called by the server.
- **Points are given once per achievement**, enforced by the database (unique indexes and `award_points`) as well as the app.
- **AI API keys are encrypted** (AES-256-GCM) and their columns are hidden from signed-in users.
- **User text is escaped** in email HTML; CSV downloads block spreadsheet formulas.

---

## Project structure

```
app/                     pages (App Router) and API routes (app/api/**/route.ts)
components/              screens and shared UI (components/ui = shadcn)
lib/
  feature-rules.ts       board moves, who may make them, points
  validation.ts          input checks for API routes
  encryption.ts          AES-256-GCM for saved AI keys
  points.ts              awardPoints() -> award_points database function
  contribution-report.ts manager CSV rows and safe CSV output
  ai-call.ts, ai-models.ts, get-user-api-key.ts
  emails/                templates and Gmail sender
  supabase/              server and browser clients
proxy.ts                 session refresh and sign-in redirects
supabase/
  migrations/            baseline + Phase 3 migrations (run in name order)
  tests/                 database rules check (run.sh)
  reports/               read-only SQL reports
  maintenance/           one-off data fixes (change data; read the header first)
  export-current-setup.sql   read-only export of tables, rules and functions
scripts/                 encrypt-existing-api-keys.mjs (one-off)
tests/                   npm test (node --test)
docs/                    architecture, database, field-project change log
```

---

## Known limitations

- **"Company" is the email domain.** Everyone who signs up with `@gmail.com` counts as one company and can see each other's names, emails and projects (API keys stay hidden).
- **Large companies:** Supabase returns at most 1,000 rows per query by default, so manager views and the CSV would be cut off past that size.
- **Dark mode** colours are prepared in `app/globals.css` but not switched on.
- **The problem cache never saves.** `/api/problems` tries to store AI results in the `problems` table, but the AI's fields don't match the table (e.g. `aiSummary` vs `ai_summary`, source names, ids like `p1`). It fails silently and doesn't affect users.
- **Lint:** 73 older ESLint problems remain (mostly `any` types and unused variables).
- **Dependencies:** `npm audit` reports 31 known issues. The direct ones are `nodemailer` (the fix needs a major upgrade) and the `shadcn` CLI. The two critical ones are in development tooling.

---

## Field project

This repository was hardened as a university field project in December 2026: security, points rules, database migrations, tests, UI and UX, and a manager report. The dated list of changes, how each was verified, and what was not done is in [docs/field-project-changes.md](docs/field-project-changes.md).

## License

Earlier versions of this README stated MIT; no `LICENSE` file has been added to the repository yet.
