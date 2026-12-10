-- Add numerical weightage percentage to chapters and include English as a default subject.
-- Safe to apply after 002_production_hardening.sql.

alter table public.chapters
  add column if not exists weightage_percent numeric
  check (weightage_percent is null or (weightage_percent >= 0 and weightage_percent <= 100));

alter table public.chapters drop constraint if exists chapters_weightage_percent_source_check;
alter table public.chapters
  add constraint chapters_weightage_percent_source_check
  check (weightage_percent is null or length(trim(weightage_source)) > 0);

create or replace function public.create_workspace(learner text, target_year int, daily_minutes int, tz text default 'Asia/Kolkata', target_date date default null) returns uuid language plpgsql security definer set search_path=public as $$
declare w uuid; mail text; clean_learner text; begin
 select lower(email) into mail from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if mail is null then raise exception 'Sign in with a verified email first'; end if;
 if not exists(select 1 from pg_timezone_names where name=tz) then raise exception 'Invalid timezone'; end if;
 clean_learner := trim(learner);
 if length(clean_learner) < 1 or length(clean_learner) > 100 then raise exception 'Learner name must be between 1 and 100 characters'; end if;
 insert into public.workspaces(name,learner_name,exam_year,timezone,exam_date) values(clean_learner||'''s preparation',clean_learner,target_year,tz,target_date) returning id into w;
 insert into public.workspace_members values(w,auth.uid(),mail);
 insert into public.subjects(id,workspace_id,name,color) values
  (gen_random_uuid(),w,'Biology','green'),
  (gen_random_uuid(),w,'Physics','blue'),
  (gen_random_uuid(),w,'Chemistry','amber'),
  (gen_random_uuid(),w,'English','purple');
 insert into public.daily_goal_history(id,workspace_id,effective_date,minutes) values(gen_random_uuid(),w,(now() at time zone tz)::date,daily_minutes);
 insert into public.activity_log(workspace_id,entity,action,actor_id) values(w,'workspaces','INSERT',auth.uid());
 return w;
end $$;

insert into public.subjects(id, workspace_id, name, color)
select gen_random_uuid(), w.id, 'English', 'purple'
from public.workspaces w
where not exists (
  select 1 from public.subjects s
  where s.workspace_id = w.id and lower(trim(s.name)) = 'english'
);
