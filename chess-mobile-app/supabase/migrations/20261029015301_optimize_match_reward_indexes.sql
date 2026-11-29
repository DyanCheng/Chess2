-- Remove the duplicate unique index introduced by the first reward migration.
-- The existing unique_user_card index already enforces (user_id, card_id).
drop index if exists public.user_cards_user_card_uidx;

-- Index the referencing columns used by joins and cascading foreign-key work.
create index if not exists match_reward_claims_user_id_idx
  on public.match_reward_claims (user_id);
create index if not exists match_reward_claims_card_id_idx
  on public.match_reward_claims (card_id);

