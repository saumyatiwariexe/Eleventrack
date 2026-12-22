-- Eleventrack 004: speed up history queries and close anonymous table access.
-- Safe to apply after 003. Additive only: no data is changed.

-- Supabase grants every public table to the anon role by default. RLS already
-- blocks anon rows, but anon INSERTs still reached the audit trigger before the
-- RLS check ran. Nothing in the app works signed-out, so remove the grants.
do $$ declare t text; begin
 foreach t in array array['subjects','chapters','topics','tasks','study_sessions','active_timers','daily_goal_history','test_series','mocks','mistakes','revision_reviews','college_targets','workspaces','workspace_members','workspace_invites','activity_log'] loop
  execute format('revoke all on public.%I from anon', t);
 end loop;
end $$;

-- The History page reads sessions per workspace ordered by time.
create index if not exists study_sessions_workspace_updated_idx
  on public.study_sessions(workspace_id, updated_at desc);
create index if not exists study_sessions_subject_idx
  on public.study_sessions(workspace_id, subject_id);
