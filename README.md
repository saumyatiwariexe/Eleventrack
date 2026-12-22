# Eleventrack

Personal CUET preparation tracker for a PCB student considering DU B.Sc. courses, built with React, TypeScript, Vite, and Supabase. Two individual accounts can share and edit one preparation workspace with equal permissions while keeping separate credentials.

## Features

- **One-tap study (Today)**: Tap a subject tile to start its stopwatch, tap again to stop and save. Tapping another subject switches. Taps under a minute are discarded as mis-taps. "+15/+30/+60" logs time studied without the timer, with Undo.
- **History**: Month heatmap of study minutes, current/best streak, last-7-days totals by subject. Tap any day for a timeline of every session (start–end time, subject, minutes), change a session's subject, delete it, or add a missed session to that day.
- **Overlap-safe totals**: Overlapping sessions (two devices, or a quick log after a timer) are merged before counting, so daily totals and streaks never double-count.

- **Today dashboard**: Daily focus progress in the workspace timezone, 7-day study strip, streak counter (honoring historical goal changes), today/overdue/upcoming tasks, priority chapter suggestions, April mock challenge tracker, and due revision counter.
- **Syllabus**: Subjects, chapters, and topics with difficulty, confidence (1–5), sourced weightage provenance, and completion progress.
- **Focus timer**: Server-persisted Pomodoro and Stopwatch modes (`active_timers` singleton per workspace) with pause/resume, atomic idempotent completion (`finish_timer`), manual session logging, and midnight-splitting study totals.
- **Mocks & test series**: Planned/completed/reviewed mocks, series grouping, negative-score bounds, accuracy checks, and score history.
- **Revision & mistake notebook**: Due chapter revisits, mistake notebook (`concept`, `careless`, `time`), atomic review recording (`complete_review`), and chronological review history.
- **DU shortlist**: College/course bookmarks with preference order, notes, and safe `http(s)://` links.
- **Shared workspace & security**: Postgres Row-Level Security (`is_member`), composite same-workspace foreign keys, optimistic concurrency (`version`), server-generated `activity_log`, hashed single-use invitations (`create_invite`, `accept_invite`, `get_pending_invites`, `revoke_invite`), and member removal (`remove_member`).

## Supabase Setup

1. Create a new Supabase project.
2. Apply the SQL migrations in order (either via the Supabase SQL Editor or Supabase CLI):
   - `supabase/migrations/001_initial.sql`
   - `supabase/migrations/002_production_hardening.sql`
   - `supabase/migrations/003_english_and_weightage_percent.sql`
   - `supabase/migrations/004_history_and_anon_hardening.sql` (revokes signed-out `anon` access to tables, adds history indexes)

   Or with the Supabase CLI:
   ```bash
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
3. In **Supabase Dashboard → Authentication → Providers → Email**:
   - Keep **Confirm email** enabled (`create_workspace` and `accept_invite` require a verified email).
4. In **Supabase Dashboard → Authentication → URL Configuration**:
   - Set **Site URL** to your production URL (e.g. `https://your-app.vercel.app`).
   - Add redirect URLs for both production and local dev (`http://127.0.0.1:5173`, `http://localhost:5173`).
5. Copy `.env.example` to `.env.local` and fill in your project credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
   ```
   Never put the `service_role` key in `.env` or browser code.

### Cleaning an existing test database

If you previously loaded test rows into a Supabase project and want to reset it to an empty state before launch, run this in the Supabase SQL Editor:

```sql
truncate table
  public.activity_log,
  public.revision_reviews,
  public.mistakes,
  public.mocks,
  public.test_series,
  public.daily_goal_history,
  public.active_timers,
  public.study_sessions,
  public.tasks,
  public.topics,
  public.chapters,
  public.subjects,
  public.college_targets,
  public.workspace_invites,
  public.workspace_members,
  public.workspaces
restart identity cascade;
```

## Local Development & Verification

```bash
npm install
npm run dev        # Start Vite dev server on http://127.0.0.1:5173
npm test           # Run Vitest unit & PGlite SQL security tests
npm run test:e2e   # Run Playwright desktop & mobile E2E tests
npm run build      # Type-check (tsc -b) and build dist/
```

## Deployment

This repository includes ready-to-use configuration for static hosts:

- **Vercel** (`vercel.json`): SPA fallback rewrite and security headers (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Vercel Environment Variables.
- **Netlify** (`netlify.toml`, `public/_headers`, `public/_redirects`): Build command `npm run build`, publish directory `dist`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Netlify Environment Variables.
- **Cloudflare Pages** (`public/_headers`, `public/_redirects`): Build command `npm run build`, output directory `dist`, plus the same environment variables.
