create or replace function public.record_ranked_match(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches%rowtype;
  v_season_id uuid;
  v_bronze_tier_id uuid;
  v_player record;
  v_rank public.user_ranks%rowtype;
  v_result text;
  v_points_after integer;
  v_points_change integer;
  v_tier_id uuid;
begin
  select * into v_match
  from public.matches
  where id = p_match_id
  for update;

  if not found then
    raise exception 'Ranked match % does not exist', p_match_id;
  end if;

  if v_match.status::text not in ('FINISHED', 'DRAW')
     or coalesce(v_match.mode_config ->> 'ranked', 'false') <> 'true' then
    return;
  end if;

  select id into v_season_id
  from public.rank_seasons
  where is_active = true
  order by start_at desc
  limit 1;

  select id into v_bronze_tier_id
  from public.rank_tiers
  where code = 'BRONZE'
  limit 1;

  if v_season_id is null or v_bronze_tier_id is null then
    raise exception 'Cannot update rank without an active season and BRONZE tier';
  end if;

  for v_player in
    select user_id
    from public.match_players
    where match_id = p_match_id and user_id is not null
    order by user_id
  loop
    insert into public.user_ranks (
      user_id, game_mode_id, season_id, rank_tier_id, rank_points, wins, losses, draws
    )
    values (v_player.user_id, null, v_season_id, v_bronze_tier_id, 0, 0, 0, 0)
    on conflict (user_id, season_id) where game_mode_id is null do nothing;

    select * into v_rank
    from public.user_ranks
    where user_id = v_player.user_id
      and season_id = v_season_id
      and game_mode_id is null
    for update;

    if exists (
      select 1 from public.rank_history
      where user_rank_id = v_rank.id and match_id = p_match_id
    ) then
      continue;
    end if;

    if v_match.winner_id is null then
      v_result := 'DRAW';
      v_points_after := v_rank.rank_points;
    elsif v_match.winner_id = v_player.user_id then
      v_result := 'WIN';
      v_points_after := v_rank.rank_points + 20;
    else
      v_result := 'LOSS';
      v_points_after := greatest(0, v_rank.rank_points - 20);
    end if;

    v_points_change := v_points_after - v_rank.rank_points;

    select id into v_tier_id
    from public.rank_tiers
    where min_points <= v_points_after
    order by min_points desc
    limit 1;

    if v_tier_id is null then
      raise exception 'No rank tier covers % points', v_points_after;
    end if;

    update public.user_ranks
    set rank_tier_id = v_tier_id,
        rank_points = v_points_after,
        wins = wins + case when v_result = 'WIN' then 1 else 0 end,
        losses = losses + case when v_result = 'LOSS' then 1 else 0 end,
        draws = draws + case when v_result = 'DRAW' then 1 else 0 end,
        updated_at = now()
    where id = v_rank.id;

    insert into public.rank_history (
      user_rank_id, match_id, points_before, points_change, points_after
    )
    values (
      v_rank.id, p_match_id, v_rank.rank_points, v_points_change, v_points_after
    );
  end loop;

  if (select count(*) from public.match_players
      where match_id = p_match_id and user_id is not null) <> 2 then
    raise exception 'Ranked match % must have exactly two registered players', p_match_id;
  end if;
end;
$$;

revoke execute on function public.record_ranked_match(uuid) from public, anon, authenticated;
grant execute on function public.record_ranked_match(uuid) to service_role;

