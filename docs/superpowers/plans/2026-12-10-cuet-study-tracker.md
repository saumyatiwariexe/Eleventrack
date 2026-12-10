# CUET Study Tracker Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Deliver the approved mobile-first shared study tracker, with Supabase integration and a clearly separate local demo.
**Architecture:** React views use a typed repository and shared workspace context. Supabase owns auth, membership, persistence and concurrent-write protection. Domain functions derive streaks, study totals, priority and mock statistics.
**Tech Stack:** React, TypeScript, Vite, Supabase JS, Zod, Lucide, Vitest, Playwright.
**Spec:** ../specs/2026-12-10-cuet-study-tracker-design.md

## Global constraints
- Both members have equal editing rights; account credentials remain individual.
- Never mix demo data and real workspaces; unknown weightage stays unknown.
- Timezone defaults to Asia/Kolkata. Target year is confirmed during setup.
- No service-role key in the browser; workspace membership enforced in SQL.
- No deployment or external invitations sent automatically.

## Review focus
- Cross-workspace references and unauthorized membership writes must fail.
- Stale edits and timer saves must not silently overwrite or double-count.
- Paused timers and sessions crossing midnight must count correctly.
- Invalid mock scores, counts, URLs and future study sessions must be rejected.
- Failed saves preserve input; workspace switching cannot show stale records.

## Tasks

### 1. Domain and test harness
Files: package.json, tsconfig.json, vite.config.ts, src/domain/{types,logic,validation}.ts, src/domain/logic.test.ts.
Interfaces: Workspace, StudyData, EntityMap; dayKey(Date, timezone), dailyMinutes(sessions, timezone), streak(totals, goals, today), mockStats(mocks, workspace), elapsed(timer, now).
- [ ] Add failing tests for midnight splitting, goal history, paused time, mock type/year qualification and input validation.
- [ ] Run tests and observe missing implementation failures.
- [ ] Implement types, validators and pure calculations; rerun tests to green.

### 2. Persistence and security
Files: supabase/migrations/001_initial.sql, supabase/tests/security.sql, src/data/{supabase,repository,demo}.ts, src/context/StudyContext.tsx.
Interfaces: Repository load(workspaceId), save(kind, record, expectedVersion), remove(kind, record); auth/workspace RPC helpers.
- [ ] Implement normalized tables, RLS, safe invitation RPCs, optimistic versions, activity log, singleton active timers and atomic timer completion.
- [ ] Implement authenticated repository and isolated browser demo; verify mutation conflicts and reference guards with repository tests.
- [ ] Prepare SQL security smoke tests; execute locally if a database runtime is available, otherwise explicitly report the live verification dependency.

### 3. Auth, shell and study flows
Files: src/App.tsx, src/components/{Shell,FormDialog,UI}.tsx, src/pages/{Auth,Today,Syllabus,Focus,Mocks,Revision,Shortlist,Settings}.tsx, src/styles.css.
- [ ] Add browser journeys for demo entry, chapter/task edits, mock validation, timer save and reload persistence.
- [ ] Implement email/password auth, recovery, workspace creation and invite acceptance.
- [ ] Implement responsive dashboard, CRUD forms, syllabus/topic management, tasks, timer, mocks/series, revisions, shortlist and settings/members.
- [ ] Run journeys on desktop and 390px mobile; inspect rendered screenshots and fix usability defects.

### 4. Delivery and review
Files: README.md, .env.example, public/_headers, docs/verification.md.
- [ ] Run unit tests, type check and production build.
- [ ] Run one independent whole-project code review; address important findings and rerun affected checks.
- [ ] Document Supabase setup, manual sharing, verified behavior and remaining connected-project checks. Leave a runnable local preview.

## Execution ledger
- Design approved by user: “go”. Execute here without an additional plan approval round.
- Fresh empty folder, no git repository: implement in the user-provided workspace; no checkout to isolate or commit history to preserve.
- Product and style context come from the approved design and conversation; no repeated discovery interview.
