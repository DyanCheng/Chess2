begin;

create table if not exists public.user_puzzle_progress (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  completed_puzzle_ids text[] not null default array[]::text[],
  current_streak integer not null default 0 check (current_streak >= 0),
  best_streak integer not null default 0 check (best_streak >= current_streak),
  last_daily_solved_on date,
  updated_at timestamptz not null default now()
);

alter table public.user_puzzle_progress enable row level security;
revoke all on public.user_puzzle_progress from anon, authenticated;
grant select on public.user_puzzle_progress to authenticated;

drop policy if exists user_puzzle_progress_select_self on public.user_puzzle_progress;
create policy user_puzzle_progress_select_self
  on public.user_puzzle_progress
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.get_user_puzzle_progress(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_progress public.user_puzzle_progress%rowtype;
  v_today date := timezone('UTC', now())::date;
begin
  insert into public.user_puzzle_progress (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select * into v_progress
  from public.user_puzzle_progress
  where user_id = p_user_id
  for update;

  if v_progress.last_daily_solved_on is not null
     and v_progress.last_daily_solved_on < v_today - 1
     and v_progress.current_streak <> 0 then
    update public.user_puzzle_progress
    set current_streak = 0,
        updated_at = now()
    where user_id = p_user_id
    returning * into v_progress;
  end if;

  return jsonb_build_object(
    'completedPuzzleIds', v_progress.completed_puzzle_ids,
    'currentStreak', v_progress.current_streak,
    'bestStreak', v_progress.best_streak,
    'lastDailySolvedOn', v_progress.last_daily_solved_on,
    'today', to_char(v_today, 'YYYY-MM-DD')
  );
end;
$$;

create or replace function public.record_puzzle_completion(
  p_user_id uuid,
  p_puzzle_id text,
  p_required_previous_id text,
  p_daily_challenge boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_progress public.user_puzzle_progress%rowtype;
  v_today date := timezone('UTC', now())::date;
begin
  if p_user_id is null or p_puzzle_id is null or length(trim(p_puzzle_id)) = 0 then
    raise exception 'INVALID_PUZZLE_COMPLETION';
  end if;

  insert into public.user_puzzle_progress (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select * into v_progress
  from public.user_puzzle_progress
  where user_id = p_user_id
  for update;

  if not (p_puzzle_id = any(v_progress.completed_puzzle_ids)) then
    if p_required_previous_id is null then
      if cardinality(v_progress.completed_puzzle_ids) <> 0 then
        raise exception 'PUZZLE_LOCKED';
      end if;
    elsif not (p_required_previous_id = any(v_progress.completed_puzzle_ids)) then
      raise exception 'PUZZLE_LOCKED';
    end if;
  end if;

  if v_progress.last_daily_solved_on is not null
     and v_progress.last_daily_solved_on < v_today - 1 then
    v_progress.current_streak := 0;
  end if;

  if not (p_puzzle_id = any(v_progress.completed_puzzle_ids)) then
    v_progress.completed_puzzle_ids :=
      array_append(v_progress.completed_puzzle_ids, p_puzzle_id);
  end if;

  if p_daily_challenge and v_progress.last_daily_solved_on is distinct from v_today then
    if v_progress.last_daily_solved_on = v_today - 1 then
      v_progress.current_streak := v_progress.current_streak + 1;
    else
      v_progress.current_streak := 1;
    end if;
    v_progress.last_daily_solved_on := v_today;
    v_progress.best_streak := greatest(v_progress.best_streak, v_progress.current_streak);
  end if;

  update public.user_puzzle_progress
  set completed_puzzle_ids = v_progress.completed_puzzle_ids,
      current_streak = v_progress.current_streak,
      best_streak = v_progress.best_streak,
      last_daily_solved_on = v_progress.last_daily_solved_on,
      updated_at = now()
  where user_id = p_user_id
  returning * into v_progress;

  return jsonb_build_object(
    'completedPuzzleIds', v_progress.completed_puzzle_ids,
    'currentStreak', v_progress.current_streak,
    'bestStreak', v_progress.best_streak,
    'lastDailySolvedOn', v_progress.last_daily_solved_on,
    'today', to_char(v_today, 'YYYY-MM-DD')
  );
end;
$$;

revoke all on function public.get_user_puzzle_progress(uuid) from public, anon, authenticated;
revoke all on function public.record_puzzle_completion(uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.get_user_puzzle_progress(uuid) to service_role;
grant execute on function public.record_puzzle_completion(uuid, text, text, boolean) to service_role;

commit;

