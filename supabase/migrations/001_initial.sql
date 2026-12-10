-- Eleventrack. Run once in a new Supabase project's SQL editor.
create table public.workspaces (
 id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 1 and 100),
 learner_name text not null check(length(learner_name) between 1 and 100), exam_year int not null check(exam_year between 2020 and 2100),
 exam_date date, timezone text not null default 'Asia/Kolkata', mock_target int not null default 20 check(mock_target between 1 and 365),
 mock_types text[] not null default '{full}' check(cardinality(mock_types)>0 and mock_types <@ array['full','subject']), version int not null default 1
);
create table public.workspace_members (workspace_id uuid references public.workspaces on delete cascade, user_id uuid references auth.users on delete restrict, email text not null, primary key(workspace_id,user_id));
create table public.workspace_invites (id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces on delete cascade, email text not null, token_hash text not null unique, expires_at timestamptz not null default now()+interval '7 days', accepted_at timestamptz, created_by uuid not null references auth.users);
create table public.subjects (id uuid primary key, workspace_id uuid not null references public.workspaces, name text not null check(length(name) between 1 and 100), color text not null default 'green' check(color in ('green','blue','amber','purple')), unique(workspace_id,id));
create table public.chapters (id uuid primary key, workspace_id uuid not null references public.workspaces, subject_id uuid not null,
 title text not null check(length(title) between 1 and 200), status text not null default 'Not started' check(status in ('Not started','Learning','Practising','Revised')),
 difficulty text not null default 'Medium' check(difficulty in ('Easy','Medium','Hard')), confidence int not null default 1 check(confidence between 1 and 5),
 weightage text not null default '' check(weightage in ('','High','Medium','Low')), weightage_kind text not null default 'estimate' check(weightage_kind in ('estimate','official','personal')),
 weightage_source text not null default '', weightage_year int check(weightage_year between 2020 and 2100), notes text not null default '', last_revised date, next_review date,
 check(weightage='' or length(trim(weightage_source))>0), unique(workspace_id,id), foreign key(workspace_id,subject_id) references public.subjects(workspace_id,id));
create table public.topics (id uuid primary key, workspace_id uuid not null references public.workspaces, chapter_id uuid not null, title text not null check(length(title) between 1 and 200), done boolean not null default false, foreign key(workspace_id,chapter_id) references public.chapters(workspace_id,id));
create table public.tasks (id uuid primary key, workspace_id uuid not null references public.workspaces, title text not null check(length(title) between 1 and 200), subject_id uuid, chapter_id uuid, due_date date not null, minutes int not null check(minutes between 1 and 1440), priority text not null default 'Medium' check(priority in ('High','Medium','Low')), done boolean not null default false,
 foreign key(workspace_id,subject_id) references public.subjects(workspace_id,id), foreign key(workspace_id,chapter_id) references public.chapters(workspace_id,id));
create function public.valid_segments(value jsonb) returns boolean language plpgsql immutable set search_path=public as $$
declare s jsonb; previous_end timestamptz; begin
 if jsonb_typeof(value)<>'array' or jsonb_array_length(value)>500 then return false; end if;
 for s in select * from jsonb_array_elements(value) loop
  if s->>'start' is null or s->>'end' is null or (s->>'end')::timestamptz <= (s->>'start')::timestamptz or (s->>'end')::timestamptz-(s->>'start')::timestamptz > interval '24 hours' then return false; end if;
  if previous_end is not null and (s->>'start')::timestamptz<previous_end then return false; end if;
  previous_end := (s->>'end')::timestamptz;
 end loop; return true;
 exception when others then return false; end $$;
create table public.study_sessions (id uuid primary key, workspace_id uuid not null references public.workspaces, subject_id uuid, chapter_id uuid, segments jsonb not null check(public.valid_segments(segments) and jsonb_array_length(segments)>0), notes text not null default '', foreign key(workspace_id,subject_id) references public.subjects(workspace_id,id), foreign key(workspace_id,chapter_id) references public.chapters(workspace_id,id));
create table public.active_timers (id uuid primary key, workspace_id uuid not null unique references public.workspaces, subject_id uuid, chapter_id uuid, segments jsonb not null default '[]' check(public.valid_segments(segments)), running_since timestamptz, mode text not null check(mode in ('stopwatch','pomodoro')), focus_minutes int not null default 25 check(focus_minutes between 1 and 180), break_minutes int not null default 5 check(break_minutes between 1 and 60), foreign key(workspace_id,subject_id) references public.subjects(workspace_id,id), foreign key(workspace_id,chapter_id) references public.chapters(workspace_id,id));
create table public.daily_goal_history (id uuid primary key, workspace_id uuid not null references public.workspaces, effective_date date not null, minutes int not null check(minutes between 1 and 1440), unique(workspace_id,effective_date));
create table public.test_series (id uuid primary key, workspace_id uuid not null references public.workspaces, title text not null check(length(title) between 1 and 200), planned int not null check(planned between 0 and 1000), notes text not null default '', unique(workspace_id,id));
create table public.mocks (id uuid primary key, workspace_id uuid not null references public.workspaces, title text not null check(length(title) between 1 and 200), series_id uuid, subject_id uuid, type text not null check(type in ('full','subject')), status text not null check(status in ('planned','completed','reviewed')), scheduled_date date not null, completed_date date, score numeric, max_score numeric not null check(max_score>0), attempted int not null default 0 check(attempted>=0), correct int not null default 0 check(correct>=0), incorrect int not null default 0 check(incorrect>=0), minutes int not null default 0 check(minutes between 0 and 1440), notes text not null default '',
 check(score is null or score between -max_score and max_score), check(correct+incorrect<=attempted), check(status='planned' or (completed_date is not null and score is not null)), check(type='full' or subject_id is not null), unique(workspace_id,id), foreign key(workspace_id,series_id) references public.test_series(workspace_id,id), foreign key(workspace_id,subject_id) references public.subjects(workspace_id,id));
create table public.mistakes (id uuid primary key, workspace_id uuid not null references public.workspaces, mock_id uuid, chapter_id uuid, question text not null check(length(question) between 1 and 4000), explanation text not null default '', category text not null check(category in ('concept','careless','time')), next_review date not null, resolved boolean not null default false, unique(workspace_id,id), foreign key(workspace_id,mock_id) references public.mocks(workspace_id,id), foreign key(workspace_id,chapter_id) references public.chapters(workspace_id,id));
create table public.revision_reviews (id uuid primary key, workspace_id uuid not null references public.workspaces, chapter_id uuid, mistake_id uuid, reviewed_date date not null, next_review date, notes text not null default '', check(num_nonnulls(chapter_id,mistake_id)=1), foreign key(workspace_id,chapter_id) references public.chapters(workspace_id,id), foreign key(workspace_id,mistake_id) references public.mistakes(workspace_id,id));
create table public.college_targets (id uuid primary key, workspace_id uuid not null references public.workspaces, college text not null check(length(college) between 1 and 200), course text not null check(length(course) between 1 and 200), url text not null default '' check(url='' or url ~ '^https?://'), year int not null check(year between 2020 and 2100), notes text not null default '', preference int not null default 1 check(preference between 1 and 100));
create table public.activity_log (id bigint generated always as identity primary key, workspace_id uuid not null references public.workspaces, entity text not null, action text not null, actor_id uuid references auth.users, created_at timestamptz not null default now());

create function public.is_member(w uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.workspace_members where workspace_id=w and user_id=auth.uid()) $$;
create function public.record_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if TG_OP='UPDATE' and (new.workspace_id<>old.workspace_id or new.id<>old.id) then raise exception 'Record identity cannot change'; end if;
 if TG_OP='INSERT' then new.created_by:=auth.uid(); new.version:=1; else new.created_by:=old.created_by; new.version:=old.version+1; end if;
 new.updated_by:=auth.uid(); new.updated_at:=now();
 if TG_TABLE_NAME in ('tasks','study_sessions','active_timers') then
  if new.chapter_id is not null and new.subject_id is not null and not exists(select 1 from public.chapters where id=new.chapter_id and workspace_id=new.workspace_id and subject_id=new.subject_id) then raise exception 'Chapter and subject must match'; end if;
 end if;
 if TG_TABLE_NAME='active_timers' then
  if new.running_since>now()+interval '5 seconds' then raise exception 'Timer cannot start in the future'; end if;
  if new.running_since is not null and exists(select 1 from jsonb_array_elements(new.segments) s where (s->>'end')::timestamptz>new.running_since) then raise exception 'Timer intervals cannot overlap'; end if;
 end if;
 if TG_TABLE_NAME in ('study_sessions','active_timers') then
  if exists(select 1 from jsonb_array_elements(new.segments) s where (s->>'end')::timestamptz>now()+interval '5 seconds') then raise exception 'Study time cannot be in the future'; end if;
 end if;
 insert into public.activity_log(workspace_id,entity,action,actor_id) values(new.workspace_id,TG_TABLE_NAME,TG_OP,auth.uid());
 return new;
end $$;
create function public.record_delete() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into public.activity_log(workspace_id,entity,action,actor_id) values(old.workspace_id,TG_TABLE_NAME,'DELETE',auth.uid()); return old; end $$;
do $$ declare t text; begin
 foreach t in array array['subjects','chapters','topics','tasks','study_sessions','active_timers','daily_goal_history','test_series','mocks','mistakes','revision_reviews','college_targets'] loop
  execute format('alter table public.%I add column version int not null default 1, add column created_by uuid references auth.users, add column updated_by uuid references auth.users, add column updated_at timestamptz not null default now()',t);
  execute format('alter table public.%I enable row level security',t);
  execute format('create policy member_access on public.%I for all to authenticated using(public.is_member(workspace_id)) with check(public.is_member(workspace_id))',t);
  execute format('create trigger stamp before insert or update on public.%I for each row execute function public.record_change()',t);
  execute format('create trigger deletion after delete on public.%I for each row execute function public.record_delete()',t);
  execute format('create index on public.%I(workspace_id)',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 end loop;
end $$;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invites enable row level security;
alter table public.activity_log enable row level security;
create policy read_workspace on public.workspaces for select to authenticated using(public.is_member(id));
create policy read_members on public.workspace_members for select to authenticated using(public.is_member(workspace_id));
create policy read_activity on public.activity_log for select to authenticated using(public.is_member(workspace_id));
grant select on public.workspaces,public.workspace_members,public.activity_log to authenticated;
revoke all on public.workspace_invites from anon,authenticated;
revoke insert,update,delete on public.workspaces,public.workspace_members,public.activity_log from anon,authenticated;

create function public.create_workspace(learner text, target_year int, daily_minutes int, tz text default 'Asia/Kolkata',target_date date default null) returns uuid language plpgsql security definer set search_path=public as $$
declare w uuid; mail text; begin
 select email into mail from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if mail is null then raise exception 'Sign in with a verified email first'; end if;
 if not exists(select 1 from pg_timezone_names where name=tz) then raise exception 'Invalid timezone'; end if;
 insert into public.workspaces(name,learner_name,exam_year,timezone,exam_date) values(trim(learner)||'''s preparation',trim(learner),target_year,tz,target_date) returning id into w;
 insert into public.workspace_members values(w,auth.uid(),mail);
 insert into public.subjects(id,workspace_id,name,color) values(gen_random_uuid(),w,'Biology','green'),(gen_random_uuid(),w,'Physics','blue'),(gen_random_uuid(),w,'Chemistry','amber');
 insert into public.daily_goal_history(id,workspace_id,effective_date,minutes) values(gen_random_uuid(),w,(now() at time zone tz)::date,daily_minutes);
 return w;
end $$;
create function public.update_workspace(w uuid, expected_version int, learner text, target_year int, target_date date, tz text, target_mocks int, types text[]) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_member(w) then raise exception 'Access denied'; end if;
 if not exists(select 1 from pg_timezone_names where name=tz) then raise exception 'Invalid timezone'; end if;
 update public.workspaces set learner_name=trim(learner),name=trim(learner)||'''s preparation',exam_year=target_year,exam_date=target_date,timezone=tz,mock_target=target_mocks,mock_types=types,version=version+1 where id=w and version=expected_version;
 if not found then raise exception 'This workspace changed. Reload and retry.'; end if;
end $$;
create function public.create_invite(w uuid, invite_email text) returns text language plpgsql security definer set search_path=public as $$
declare token text; begin
 if not public.is_member(w) then raise exception 'Access denied'; end if;
 if invite_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'Valid email required'; end if;
 token:=gen_random_uuid()::text||gen_random_uuid()::text;
 insert into public.workspace_invites(workspace_id,email,token_hash,created_by) values(w,lower(trim(invite_email)),encode(sha256(convert_to(token,'UTF8')),'hex'),auth.uid());
 return token;
end $$;
create function public.accept_invite(token text) returns uuid language plpgsql security definer set search_path=public as $$
declare invite public.workspace_invites; mail text; begin
 select lower(email) into mail from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if mail is null then raise exception 'Verify your email before accepting'; end if;
 select * into invite from public.workspace_invites where token_hash=encode(sha256(convert_to(token,'UTF8')),'hex') for update;
 if not found or invite.email<>mail or invite.accepted_at is not null or invite.expires_at<now() then raise exception 'Invitation is invalid, expired, used, or belongs to another email'; end if;
 insert into public.workspace_members values(invite.workspace_id,auth.uid(),mail) on conflict do nothing;
 update public.workspace_invites set accepted_at=now() where id=invite.id;
 return invite.workspace_id;
end $$;
create function public.remove_member(w uuid, member_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
 perform 1 from public.workspaces where id=w for update;
 if not public.is_member(w) then raise exception 'Access denied'; end if;
 if (select count(*) from public.workspace_members where workspace_id=w)<=1 then raise exception 'Keep at least one member'; end if;
 delete from public.workspace_members where workspace_id=w and user_id=member_id;
 update public.workspace_invites set expires_at=now() where workspace_id=w and accepted_at is null;
end $$;
create function public.finish_timer(w uuid, timer_id uuid, expected_version int) returns void language plpgsql security definer set search_path=public as $$
declare t public.active_timers; parts jsonb; stop_at timestamptz; used_seconds numeric; begin
 if not public.is_member(w) then raise exception 'Access denied'; end if;
 if exists(select 1 from public.study_sessions where id=timer_id and workspace_id=w) then return; end if;
 select * into t from public.active_timers where id=timer_id and workspace_id=w for update;
 if not found or t.version<>expected_version then raise exception 'Timer changed. Reload and retry.'; end if;
 parts:=t.segments;
 if t.running_since is not null then
  stop_at:=now();
  if t.mode='pomodoro' then
   select coalesce(sum(extract(epoch from (s->>'end')::timestamptz-(s->>'start')::timestamptz)),0) into used_seconds from jsonb_array_elements(parts) s;
   stop_at:=least(stop_at,t.running_since+greatest(0,t.focus_minutes*60-used_seconds)*interval '1 second');
  end if;
  if stop_at>t.running_since then parts:=parts||jsonb_build_array(jsonb_build_object('start',t.running_since,'end',stop_at)); end if;
 end if;
 if jsonb_array_length(parts)=0 then raise exception 'No study time to save'; end if;
 insert into public.study_sessions(id,workspace_id,subject_id,chapter_id,segments,notes) values(t.id,w,t.subject_id,t.chapter_id,parts,'Focus session');
 delete from public.active_timers where id=t.id;
end $$;
-- Security-definer functions are never executable by anonymous callers.
create function public.complete_review(w uuid,target_kind text,target_id uuid,expected_version int,next_date date,review_notes text,is_resolved boolean default false) returns void language plpgsql security definer set search_path=public as $$
declare today date; begin
 if not public.is_member(w) then raise exception 'Access denied'; end if;
 select (now() at time zone timezone)::date into today from public.workspaces where id=w;
 if target_kind='chapters' then
  update public.chapters set last_revised=today,next_review=next_date where workspace_id=w and id=target_id and version=expected_version;
 elsif target_kind='mistakes' then
  update public.mistakes set next_review=coalesce(next_date,today),resolved=is_resolved where workspace_id=w and id=target_id and version=expected_version;
 else raise exception 'Invalid review target'; end if;
 if not found then raise exception 'This record changed. Reload and retry.'; end if;
 insert into public.revision_reviews(id,workspace_id,chapter_id,mistake_id,reviewed_date,next_review,notes) values(gen_random_uuid(),w,case when target_kind='chapters' then target_id end,case when target_kind='mistakes' then target_id end,today,next_date,review_notes);
end $$;
do $$ declare f record; begin
 for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('is_member','create_workspace','update_workspace','create_invite','accept_invite','remove_member','finish_timer','complete_review','record_change','record_delete') loop
  execute format('revoke all on function %s from public,anon',f.signature);
  if f.signature::text not like '%record_change%' and f.signature::text not like '%record_delete%' then execute format('grant execute on function %s to authenticated',f.signature); end if;
 end loop;
end $$;
-- Realtime is optional; repository also refreshes on focus and polls while open.
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  alter publication supabase_realtime add table public.activity_log;
 end if;
end $$;
