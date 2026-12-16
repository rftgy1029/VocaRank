-- Run once in a Supabase project with Auth enabled.
begin;

create table public.user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision uuid not null,
  progress jsonb not null check (jsonb_typeof(progress) = 'object'),
  updated_at timestamptz not null default now()
);

create table public.answer_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  word_id integer not null check (word_id >= 0),
  mode smallint not null check (mode between 0 and 3),
  picked text not null,
  correct boolean not null,
  answered_at timestamptz not null,
  primary key (user_id, id)
);
create index answer_logs_user_time on public.answer_logs(user_id, answered_at desc);

alter table public.user_progress enable row level security;
alter table public.answer_logs enable row level security;

revoke all on public.user_progress, public.answer_logs from public, anon, authenticated;
grant select, insert, update on public.user_progress to authenticated;
grant select, insert on public.answer_logs to authenticated;

create policy own_progress on public.user_progress for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy read_own_answers on public.answer_logs for select to authenticated
  using (user_id = (select auth.uid()));
create policy append_own_answers on public.answer_logs for insert to authenticated
  with check (user_id = (select auth.uid()));

-- Compare and swap the snapshot and append new answers in one transaction.
-- A replay after a lost response is safe. A stale device receives false.
create function public.save_study(
  p_user_id uuid, p_base uuid, p_revision uuid, p_progress jsonb, p_answers jsonb
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
begin
  if auth.uid() is null or p_user_id is distinct from auth.uid() then
    raise exception 'Invalid study owner' using errcode = '42501';
  end if;

  if p_base is null then
    insert into public.user_progress (user_id, revision, progress)
    values (p_user_id, p_revision, p_progress)
    on conflict (user_id) do nothing;
  else
    update public.user_progress
    set progress = p_progress, revision = p_revision, updated_at = now()
    where user_id = p_user_id and revision = p_base;
  end if;

  if not found then
    return exists (
      select 1 from public.user_progress
      where user_id = p_user_id and revision = p_revision
    );
  end if;

  insert into public.answer_logs (user_id, id, word_id, mode, picked, correct, answered_at)
    select p_user_id, a.id, a.word_id, a.mode, a.picked, a.correct, a.answered_at
    from jsonb_to_recordset(p_answers) as a(
      id uuid, word_id integer, mode smallint, picked text, correct boolean, answered_at timestamptz
    )
    on conflict (user_id, id) do nothing;
  return true;
end;
$$;

revoke all on function public.save_study(uuid,uuid,uuid,jsonb,jsonb) from public, anon;
grant execute on function public.save_study(uuid,uuid,uuid,jsonb,jsonb) to authenticated;

commit;
