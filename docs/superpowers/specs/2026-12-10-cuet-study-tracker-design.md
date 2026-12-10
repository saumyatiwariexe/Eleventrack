# Eleventrack: CUET study tracker

Status: Proposed design for review. The user approved a mobile-first web app, Supabase, separate logins, and equal control over her preparation workspace.

## Intent

Help a PCB student prepare consistently for CUET while exploring B.Sc. options at DU, particularly North Campus. Her partner can manage the same preparation data from a separate account. Later he can create his own preparation workspace without mixing records.

Success means both people can sign in, edit the same plan, see saved progress across devices, and understand what needs study or revision today.

## Approaches

- Mobile-first web app with Supabase: selected by the user. One responsive application for phones and laptops, shared database and authentication, with straightforward later deployment.
- Native mobile application: considered in conversation; requires a separate mobile build and distribution process. Not selected.
- Local-only tracker: unsuitable for the agreed separate logins and shared persistent progress.

Implementation proposal: React, TypeScript and Vite, with Supabase Auth and Postgres. Use responsive routing and a small component system. Hosting choice is left to implementation; deployment is not part of this design approval. No existing files or framework were found in the project folder.

## Workspace and accounts

An account is an individual login; a workspace represents one learner's preparation. Both people have equal editing rights over all study records in her workspace. Neither can modify the other's authentication credentials. The learner is an explicit workspace field, independent of the author of a record.

Use email/password sign-in with email confirmation and password recovery. The first account creates a workspace and invites the second by email. Invitations are single-use, expiring, and accepted only by an authenticated account with the matching verified email. Both members may invite collaborators and manage study settings. Prevent removal of the final member. Removing a member revokes workspace access. Deleting a whole workspace is excluded from the first version.

Her workspace is created first. The data model supports multiple workspace memberships; a workspace switcher appears when another is created. There is no public access. A workspace member can view and change all study records in that workspace.

## Initial setup

Ask for learner name, target exam year, optional exam date, daily study-minute goal, and timezone (default Asia/Kolkata). Preselect Physics, Chemistry, Biology; allow custom subjects. Exam year must be confirmed during setup rather than assumed. Create an editable April mock goal of 20 in that target year.

Chapters can be added and edited manually. A starter chapter list may be added only after checking the official syllabus for the chosen year and labelling its source. Do not claim that an unverified list is the full syllabus. No fabricated weightage, scores, or progress in real workspaces.

## Main experience

Phone navigation: Today, Syllabus, Focus, Mocks, More. On wider screens use a sidebar. More contains Revision, DU shortlist and Settings. Proposed visual direction: calm warm-neutral surfaces, readable type, restrained green accents and distinct subject colours. This is an implementation choice, not a user-requested style.

Today sketch:

    Learner workspace                    Switch / account
    Today's study minutes | Streak | April mocks completed / 20
    Today's tasks                        Add task
    Due revision                         Start review
    PCB progress                         Open syllabus

The interface must work from 360px width, support keyboard use, visible focus, labelled forms and useful empty/loading/error states. Colour is not the sole status indicator.

### Syllabus and chapter priority

Subject > chapter > optional topics. Chapters have status (Not started, Learning, Practising, Revised), personal difficulty (Easy, Medium, Hard), confidence (1–5), notes and last/next revision dates. Topics have a completion toggle. Show chapter completion as revised chapters divided by all chapters; show topic completion separately so the two meanings are explicit.

Weightage is optional: High/Medium/Low, provenance (official, past-paper estimate, personal priority), source URL/note and relevant year. Leave unknown values blank. Numerical percentage estimates, if added later, require a documented method; they are outside the initial scope. Sort by difficulty and weightage independently. Suggested work favours overdue revision, then higher-weightage weak chapters, then unfinished work. Explain suggestions in plain language; users can override all choices.

### Daily plan

Create tasks linked optionally to subject/chapter, with date, estimated minutes, priority and completion state. Offer up to three suggested tasks using the transparent ordering above. Suggestions require an explicit add action. Overdue tasks stay visible and may be rescheduled; do not silently change dates or duplicate them.

### Focus and streaks

Stopwatch and configurable Pomodoro, with subject/chapter selection and manual session entry. Store timer timestamps and paused intervals so refresh/backgrounding does not inflate or reset elapsed time. One active timer per learner workspace; another device may resume it but cannot create a competing timer. Do not count breaks. Completing a session saves once using an idempotent identifier. Manual sessions validate start/end and duration.

Both members may enter sessions for the learner. Record the learner separately from created_by/updated_by, so a partner's edit does not become their own study activity.

A qualifying day meets the configured study-minute target using saved sessions in the workspace timezone. Split sessions crossing midnight between the two local dates. The current streak counts consecutive qualifying days through today, or through yesterday while today's goal is still pending. Goal changes apply prospectively through dated goal history. Weekly activity is visible even when a streak breaks.

### Test series and April goal

Create test series and planned mock records. A mock records type (subject/full mock), date, optional subject, score and maximum score, attempted/correct/incorrect counts, time spent, status (planned/completed/reviewed) and notes. Validate counts and score bounds; never assume a universal scoring scheme. Display raw scores with their maximum; compare percentage scores and group by subject/type to avoid misleading comparisons.

April's goal defaults to 20 completed full mocks in the confirmed exam year. Subject tests are tracked separately. Users can edit the target and qualifying mock types. A mock counts once by its completion date in the workspace timezone; reviewed is a separate flag/status and does not add another completion. Show completed, remaining and reviewed counts. Users can schedule mocks on a calendar without automatic external reminders.

### Mistakes and revision

Attach a mistake to a mock and chapter, with question/reference text, explanation, category (concept, careless, time), next review date and resolved state. Users mark a review complete and set the next date; suggested intervals of 1, 3 and 7 days are editable. Track chapter reviews and mistake reviews distinctly. Show due work in Today and Revision.

### DU shortlist

Editable course/college bookmarks with preference, notes, official link and admission year. Eligibility and deadlines remain user-entered or explicitly verified against official sources with a checked date. Do not infer eligibility from PCB alone, invent cutoffs, predict admission chances or treat North Campus preference as a confirmed course choice.

## Supabase model and access

Core tables: profiles, workspaces, workspace_members, workspace_invites, subjects, chapters, topics, tasks, study_sessions, active_timers, daily_goal_history, test_series, mocks, mistakes, revision_reviews, college_targets and activity_log.

Every study record has workspace_id, timestamps and actor fields. Enforce workspace membership using Postgres row-level security for select/insert/update/delete. Child references must belong to the same workspace, enforced by composite foreign keys or equivalent database constraints. Membership/invite operations use narrowly scoped server-side functions with fixed search paths and authorization checks; clients cannot grant themselves access through direct table writes. Store invitation token hashes, not usable tokens. No service-role key in browser code.

Derived dashboard totals come from source records rather than separately editable totals. Use updated_at/version checks for concurrent edits and show a conflict/reload message rather than silently overwriting stale content. Activity logs are server-generated, readable by members and not writable by clients. Do not log credentials or invitation tokens.

## Saving and failure behaviour

Show saving, saved and failed states. Preserve unsaved form input after an error. Refresh affected views after successful mutations; subscribe to workspace changes for shared updates. Reconnect by fetching current data. Initial scope is online-first; an offline message must not imply unsaved changes have synced. Persist timer recovery state locally and reconcile it with the server on reconnect.

Destructive record actions require confirmation and explain dependent records. Prefer restricting deletion of referenced chapters/series until dependants are reassigned or removed. Do not cascade away study history unexpectedly.

## Delivery and validation

Deliver app source, SQL migrations and access policies, environment example containing placeholders, and setup instructions. Supabase project URL and public publishable key are configuration; account credentials and server secrets are never hardcoded. If no Supabase project is available, clearly identify the setup dependency. An optional demo is visibly labelled and isolated from real data; it is not evidence of working authentication or cloud persistence.

Verify login/setup/invite and both members' edit access against a configured project when available. Verify a third unrelated account cannot read or alter workspace records, invitations cannot be reused, and cross-workspace references fail. Test timer recovery/idempotency, date boundaries and streak rules, mock counting and form validation. Run type checking, production build and responsive interaction checks. Report separately what was verified locally and what requires connected Supabase credentials.

## Non-goals and builder discretion

No question bank, automated test-taking engine, AI tutor, payments, public rankings, admissions predictions, native app distribution or push notifications in version one. Do not count time as academic mastery or present guessed weightage as official guidance.

Builder may choose chart/icon packages, component boundaries and exact visual spacing. The access model, data provenance, independent workspaces and counting rules above must remain intact.
