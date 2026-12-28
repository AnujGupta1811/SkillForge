# Field project: changes, dates and evidence

University field project on SkillForge, carried out on **28 December 2026** (deadline 20 January 2027), on branch `field-project-hardening` of <https://github.com/AnujGupta1811/SkillForge>.

- **Dates and times** below come from git (`git log`, Indian Standard Time, UTC+05:30) unless marked *outside git*.
- **Commit times** show when work was committed, not when it was written. Phases 0–2 were committed together at 11:41 after review.
- **Tool use:** the changes were made with the help of Claude Code, Anthropic's AI coding assistant. Every field-project commit carries a `Co-Authored-By: Claude` line. Scope, design choices, commit approvals, deployment, and running SQL on the live database were decided and done by Anuj.

Before the field project, the repository had 18 commits from 30 April to 15 May 2026, ending at `72ced76`.

## Commits

| Date and time (IST) | Commit | Phase | Change | Size |
|---|---|---|---|---|
| 2026-12-28 11:41 | `e0fa190` | 0 Setup | `.env.example` added; README variable names fixed (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | 3 files, +21 −2 |
| 2026-12-28 11:41 | `369bb14` | 1 Security | identity from session; AI keys encrypted; route permission checks; safe redirect; escaped email HTML; SQL to block browser writes | 17 files, +500 −119 |
| 2026-12-28 11:41 | `8565faa` | 2 Points and validation | only the lead approves "done"; points once; requests decided once; publish all-or-nothing; input validation | 10 files, +466 −87 |
| 2026-12-28 11:43 | `3aa2ac9` | 1 Security | Next.js 16.2.4 → 16.5.3 (known critical advisories) | 2 files, +426 −233 |
| 2026-12-28 11:48 | `5a66ee9` | – | Next.js-managed block in `AGENTS.md` committed | 1 file, +14 −2 |
| 2026-12-28 12:18 | `6f13a7b` | 3 Database and tests | baseline migration from the live export; once-only points in the database; API key columns hidden; 65 tests | 26 files, +1433 −68 |
| 2026-12-28 13:21 | `27f3d4d` | 4 UI and UX | Forge colour system; loading, error and empty states; landing page; manager dashboard; mobile, keyboard and contrast fixes | 50 files, +1274 −1467 |
| 2026-12-28 13:44 | `3d1b119` | 5 Manager report | CSV of each engineer's contributions (managers only, own company); 16 more tests | 7 files, +465 −28 |
| 2026-12-28 14:03 | `55be09b` | 6 Documentation | README, `docs/`, diagrams, database rules check (`supabase/tests/`) | 15 files, +743 −66 |

**Pull request #2** (the first six commits, `e0fa190` to `6f13a7b`) was opened at 12:21 and merged at 12:38 IST on 28 Dec 2026, as merge commit `6cddeea`, which Vercel deployed to production. **Pull request #3** (`27f3d4d`, `3d1b119`, `55be09b`) was opened and merged at 14:06 IST on 28 Dec 2026, as merge commit `c9a6f8d`, which Vercel deployed to production at 14:07 IST.

## Changes made outside git (28 Dec 2026)

These were done by hand in the Supabase and Vercel dashboards. The evidence is the output recorded during the session.

| Change | Where | Evidence |
|---|---|---|
| The Supabase project was found paused (its address did not resolve) and was active again after Anuj opened it in the dashboard | Supabase | the project address answered `401` instead of "not found" |
| Read-only export of tables, rules and functions | Supabase SQL Editor | 134-row CSV; the baseline migration rebuilds it exactly (134/134) |
| `20261228110000_award_points_once.sql` run (before the deploy) | Supabase SQL Editor | a logged-out call to `award_points` returned `42501 permission denied` (function exists, server only) |
| `API_KEY_ENCRYPTION_SECRET` added (Production and Preview) | Vercel | shown in the Vercel variables list |
| PR #2 merged and deployed | GitHub, Vercel | deployment for `6cddeea` reported success; the live verification-email route then returned `401` for a forged request |
| `20261228120000_block_direct_browser_writes.sql` run | Supabase SQL Editor | result: 5 rows `authenticated \| SELECT` |
| `20261228130000_hide_api_keys_and_tidy_rules.sql` run | Supabase SQL Editor | result: the 10 readable user columns, no API key columns |
| Logged-out checks against the live database | public API | `increment_points`, reading `users`, reading API keys and writing `point_events` all returned `42501 permission denied` |
| Saved AI keys encrypted (`scripts/encrypt-existing-api-keys.mjs --apply`) | local, against live | `Encrypted 5 key(s); 0 failed`; re-check `0 key(s) were plain text`; decrypt check 5/5 (2 Anthropic, 3 Gemini) |
| Signed in on the live site after encryption | live site | Settings showed the saved key as `••••…mgAA`, so the Vercel secret matches |
| `http://localhost:3000/**` added to Auth Redirect URLs (for local Google sign-in) | Supabase | local Google sign-in worked afterwards |
| PR #3 merged and deployed; live site checked | GitHub, Vercel, live site | deployment for `c9a6f8d` reported success; the landing page shows the new headline with no invented figures; `/api/manager/report` returns `401` when logged out; unknown pages return `404` with the new screen; public pages have 0 px sideways scrolling at 390 px |

## What each phase found and fixed

### Phase 0: Setup
- The README referred to a missing `.env.example` and named the Supabase key wrongly, so a fresh setup couldn't connect. Fixed.
- Found and recorded, not fixed then: no `.env.local` on the development machine; 92 lint problems; 35 `npm audit` findings (3 critical).

### Phase 1: Security
The application issues found and fixed:
- `POST /api/auth/send-verification` trusted a posted `userId` and `email`, with no login. It now uses the session, with a one-minute cooldown.
- AI API keys were stored as plain text. They're now encrypted (AES-256-GCM), with a one-off script for existing keys.
- Contribution requests didn't check that the feature belongs to the project, or the project to the user's company.
- An assignee could reassign their feature and write the lead's review comments.
- Project details and the pending-requests list relied only on database rules. Explicit checks were added.
- The problem search contacted outside APIs before checking login.
- The sign-in callback could redirect to another site (`?next=@evil.com`).
- User text went into email HTML unescaped.
- A manager route loaded API key columns it didn't need.
- Next.js 16.2.4 had known critical advisories; upgraded to 16.5.3.

Live database rules, confirmed later on an exact copy (Phase 3):
- Users could change their own role, points and company.
- Anyone, even logged out, could call `increment_points`.
- Users could insert points events and already-approved requests.
- Assignees could edit any field of their feature.
- Colleagues could read each other's API key columns.

### Phase 2: Points and validation
- An assignee could mark their own feature done, and repeating it added +20 each time.
- Re-approving a contribution request added +10 each time.
- Approving a second person for the same feature took it from the first and gave points again.
- A lead could reassign in-review work to themselves and collect the points.
- A lead could send a request on their own project and approve points for themselves.
- `publish-project` could leave a project without features and still give +50. Publishing the same name twice gave +50 again.
- The board's "Contribute" pop-up saved only the first chosen feature.
- The AI routes crashed with a 500 on missing fields.

### Phase 3: Database and tests
- Migration files for the schema, functions and rules, created from the live export.
- Points are once-only in the database (`award_points` and unique indexes).
- API key columns are hidden from signed-in users. Obsolete write rules and a misleading `managers_read_team` rule were removed. The owner-rights functions got a fixed `search_path`.
- 65 automated tests, and later the database rules check in `supabase/tests/run.sh`.

### Phase 4: UI and UX
- 701 hard-coded colours and 189 fixed Tailwind colour classes were replaced by one token system (theme "Forge", chosen by Anuj).
- Failed loads looked like empty lists. Refused actions failed silently.
- The problem results page showed 6 problems written into the code, after a fake 1.5 s delay.
- The landing page showed invented figures (500 engineers, 98% would recommend) and a fabricated testimonial ("Senior Engineer, Infosys"). Both were removed. Its Features section was blank until scrolled.
- The fixed mobile top bar covered the first lines of 8 signed-in pages.
- Contrast failures: light grey text at 2.6:1, white on the "Approve" button at 2.3:1, white on "Request changes" at 2.8:1, and a focus outline around 2:1.
- Settings showed an AI model name the app didn't use.

### Phase 5: Manager report
- New: a CSV of each engineer's contributions, for managers only, limited to their own company, with formula-injection protection.
- The existing summary export didn't quote cells and didn't block formulas. Fixed.

## How the work was verified

| Check | Result |
|---|---|
| Automated tests (`npm test`) | 81 passed, 0 failed (19 suites) |
| Same route tests against the original code (`72ced76`) | 25 of 36 failed. 23 of those failures were the old bugs; 2 were a test-setup limit for the old code. |
| Database rules on an exact copy (`supabase/tests/run.sh`) | 7 attacks worked on the live rules, 0 after the migrations; normal use still works |
| Baseline vs live export | 134 of 134 rows identical |
| Live database after rollout | logged-out calls refused with `42501`; 5 of 5 keys encrypted and readable by the app |
| Manager report against live data | built for all 5 companies without errors (counts only checked) |
| TypeScript (`tsc --noEmit`) | no errors |
| ESLint | 92 problems before, 73 after, none new |
| Production build | passes |
| Contrast of the colour tokens | 17 of 17 pairs used meet WCAG AA (text ≥ 4.5:1, borders and focus ≥ 3:1); a lighter border candidate (2.52:1) failed and was not used |
| Phone layout (390 px, Chrome device emulation) | public pages: 0 px sideways scrolling |

## Not done, or not verified

- Signed-in screens were checked by Anuj locally, not by automated screenshots. There was no screen-reader test and no full keyboard run-through.
- Signed-in attacks were tested on the exact copy of the database, not on the live project (live checks were logged out).
- Dark mode is prepared but not switched on.
- "Company" is still the email domain (all `@gmail.com` users form one company); recorded as a known limitation by decision.
- Supabase's 1,000-row default limit per query would cut off manager views and the CSV for very large companies.
- The `problems` cache never saves: the table has 0 rows, and none of the 5 projects links to a problem.
- 73 older lint problems remain. `npm audit` reports 31 findings; the direct ones are `nodemailer` (needs a major upgrade) and the `shadcn` CLI.
- No `LICENSE` file; earlier README versions stated MIT.
