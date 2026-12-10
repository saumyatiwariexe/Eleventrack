-- Production hardening migration for Eleventrack.
-- Safe to apply after 001_initial.sql.

alter table public.workspaces drop constraint if exists workspaces_name_check;
alter table public.workspaces add constraint workspaces_name_check check (length(name) between 1 and 150);

create or replace function public.record_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if TG_OP='UPDATE' and (new.workspace_id<>old.workspace_id or new.id<>old.id) then raise exception 'Record identity cannot change'; end if;
 if TG_OP='INSERT' then new.created_by:=auth.uid(); new.version:=1; else new.created_by:=old.created_by; new.version:=old.version+1; end if;
 new.updated_by:=auth.uid(); new.updated_at:=now();
 if TG_TABLE_NAME in ('tasks','study_sessions','active_timers') then
  if new.chapter_id is not null and new.subject_id is not null and not exists(select 1 from public.chapters where id=new.chapter_id and workspace_id=new.workspace_id and subject_id=new.subject_id) then raise exception 'Chapter and subject must match'; end if;
 end if;
 if TG_TABLE_NAME='active_timers' then
  if new.running_since>now()+interval '1 minute' then raise exception 'Timer cannot start in the future'; end if;
  if new.running_since is not null and exists(select 1 from jsonb_array_elements(new.segments) s where (s->>'end')::timestamptz>new.running_since) then raise exception 'Timer intervals cannot overlap'; end if;
 end if;
 if TG_TABLE_NAME in ('study_sessions','active_timers') then
  if exists(select 1 from jsonb_array_elements(new.segments) s where (s->>'end')::timestamptz>now()+interval '1 minute') then raise exception 'Study time cannot be in the future'; end if;
 end if;
 insert into public.activity_log(workspace_id,entity,action,actor_id) values(new.workspace_id,TG_TABLE_NAME,TG_OP,auth.uid());
 return new;
end $$;

create or replace function public.create_workspace(learner text, target_year int, daily_minutes int, tz text default 'Asia/Kolkata', target_date date default null) returns uuid language plpgsql security definer set search_path=public as $$
declare w uuid; mail text; clean_learner text; begin
 select lower(email) into mail from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if mail is null then raise exception 'Sign in with a verified email first'; end if;
 if not exists(select 1 from pg_timezone_names where name=tz) then raise exception 'Invalid timezone'; end if;
 clean_learner := trim(learner);
 if length(clean_learner) < 1 or length(clean_learner) > 100 then raise exception 'Learner name must be between 1 and 100 characters'; end if;
 insert into public.workspaces(name,learner_name,exam_year,timezone,exam_date) values(clean_learner||'''s preparation',clean_learner,target_year,tz,target_date) returning id into w;
 insert into public.workspace_members values(w,auth.uid(),mail);
 insert into public.subjects(id,workspace_id,name,color) values(gen_random_uuid(),w,'Biology','green'),(gen_random_uuid(),w,'Physics','blue'),(gen_random_uuid(),w,'Chemistry','amber');
 insert into public.daily_goal_history(id,workspace_id,effective_date,minutes) values(gen_random_uuid(),w,(now() at time zone tz)::date,daily_minutes);
 insert into public.activity_log(workspace_id,entity,action,actor_id) values(w,'workspaces','INSERT',auth.uid());
 return w;
end $$;

create or replace function public.update_workspace(w uuid, expected_version int, learner text, target_year int, target_date date, tz text, target_mocks int, types text[]) returns void language plpgsql security definer set search_path=public as $$
declare clean_learner text; begin
 if not public.is_member(w) then raise exception 'Access denied'; end if;
 if not exists(select 1 from pg_timezone_names where name=tz) then raise exception 'Invalid timezone'; end if;
 clean_learner := trim(learner);
 if length(clean_learner) < 1 or length(clean_learner) > 100 then raise exception 'Learner name must be between 1 and 100 characters'; end if;
 update public.workspaces set learner_name=clean_learner,name=clean_learner||'''s preparation',exam_year=target_year,exam_date=target_date,timezone=tz,mock_target=target_mocks,mock_types=types,version=version+1 where id=w and version=expected_version;
 if not found then raise exception 'This workspace changed. Reload and retry.'; end if;
 insert into public.activity_log(workspace_id,entity,action,actor_id) values(w,'workspaces','UPDATE',auth.uid());
end $$;

create or replace function public.accept_invite(token text) returns uuid language plpgsql security definer set search_path=public as $$
declare invite public.workspace_invites; mail text; clean_token text; begin
 select lower(email) into mail from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if mail is null then raise exception 'Verify your email before accepting'; end if;
 clean_token := btrim(coalesce(token,''), E' \t\r\n');
 select * into invite from public.workspace_invites where token_hash=encode(sha256(convert_to(clean_token,'UTF8')),'hex') for update;
 if not found or invite.email<>mail or invite.accepted_at is not null or invite.expires_at<now() then raise exception 'Invitation is invalid, expired, used, or belongs to another email'; end if;
 insert into public.workspace_members values(invite.workspace_id,auth.uid(),mail) on conflict do nothing;
 update public.workspace_invites set accepted_at=now() where id=invite.id;
 insert into public.activity_log(workspace_id,entity,action,actor_id) values(invite.workspace_id,'workspace_members','INSERT',auth.uid());
 return invite.workspace_id;
end $$;

create or replace function public.remove_member(w uuid, member_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
 perform 1 from public.workspaces where id=w for update;
 if not public.is_member(w) then raise exception 'Access denied'; end if;
 if (select count(*) from public.workspace_members where workspace_id=w)<=1 then raise exception 'Keep at least one member'; end if;
 delete from public.workspace_members where workspace_id=w and user_id=member_id;
 if found then
  insert into public.activity_log(workspace_id,entity,action,actor_id) values(w,'workspace_members','DELETE',auth.uid());
 end if;
 update public.workspace_invites set expires_at=now() where workspace_id=w and accepted_at is null and expires_at>now();
end $$;

create or replace function public.get_pending_invites(w uuid) returns table(id uuid, email text, expires_at timestamptz) language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_member(w) then raise exception 'Access denied'; end if;
 return query
  select wi.id, wi.email, wi.expires_at
  from public.workspace_invites wi
  where wi.workspace_id = w and wi.accepted_at is null and wi.expires_at > now()
  order by wi.expires_at asc;
end $$;

create or replace function public.revoke_invite(w uuid, invite_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_member(w) then raise exception 'Access denied'; end if;
 update public.workspace_invites set expires_at = now()
 where id = invite_id and workspace_id = w and accepted_at is null and expires_at > now();
end $$;

do $$ declare f record; begin
 for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('get_pending_invites','revoke_invite') loop
  execute format('revoke all on function %s from public,anon',f.signature);
  execute format('grant execute on function %s to authenticated',f.signature);
 end loop;
end $$;

create index if not exists tasks_workspace_due_idx on public.tasks(workspace_id, due_date);
create index if not exists mocks_workspace_sched_idx on public.mocks(workspace_id, scheduled_date);
create index if not exists revision_reviews_workspace_date_idx on public.revision_reviews(workspace_id, reviewed_date desc);
create index if not exists activity_log_workspace_created_idx on public.activity_log(workspace_id, created_at desc);
create index if not exists workspace_invites_workspace_idx on public.workspace_invites(workspace_id) where accepted_at is null;
