-- The realtime game server uses a 100 HP model. Keep the persisted match
-- snapshot constraint aligned so matchmaking is not rejected on the initial
-- player upsert.
alter table public.match_players
  drop constraint if exists match_players_current_hp_check;

alter table public.match_players
  add constraint match_players_current_hp_check
  check (current_hp >= 0 and current_hp <= 100);

