create table public.user_endgame_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  completed_lesson_ids text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.user_endgame_progress enable row level security;
revoke all on table public.user_endgame_progress from public, anon, authenticated;
grant all on table public.user_endgame_progress to service_role;

create or replace function public.record_endgame_completion(
  p_user_id uuid,
  p_lesson_id text,
  p_required_previous_id text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_progress public.user_endgame_progress%rowtype;
begin
  if p_user_id is null or p_lesson_id is null or length(trim(p_lesson_id)) = 0 then
    raise exception 'INVALID_ENDGAME_COMPLETION';
  end if;

  insert into public.user_endgame_progress (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select * into v_progress
  from public.user_endgame_progress
  where user_id = p_user_id
  for update;

  if not (p_lesson_id = any(v_progress.completed_lesson_ids)) then
    if p_required_previous_id is null then
      if cardinality(v_progress.completed_lesson_ids) <> 0 then
        raise exception 'ENDGAME_LESSON_LOCKED';
      end if;
    elsif not (p_required_previous_id = any(v_progress.completed_lesson_ids)) then
      raise exception 'ENDGAME_LESSON_LOCKED';
    end if;

    v_progress.completed_lesson_ids :=
      array_append(v_progress.completed_lesson_ids, p_lesson_id);
  end if;

  update public.user_endgame_progress
  set completed_lesson_ids = v_progress.completed_lesson_ids,
      updated_at = now()
  where user_id = p_user_id
  returning * into v_progress;

  return jsonb_build_object('completedLessonIds', v_progress.completed_lesson_ids);
end;
$function$;

revoke all on function public.record_endgame_completion(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.record_endgame_completion(uuid, text, text)
  to service_role;

