-- Sprint 5: server-authoritative card usage and idempotent match rewards.
-- Both mutation RPCs are backend-only. Mobile clients can only read their own
-- inventory/reward rows through RLS and cannot grant themselves currency/cards.

create unique index if not exists user_cards_user_card_uidx
  on public.user_cards (user_id, card_id);

create table if not exists public.match_reward_claims (
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  currency_amount bigint not null default 0 check (currency_amount >= 0),
  experience_amount bigint not null default 0 check (experience_amount >= 0),
  card_id uuid references public.function_cards(id),
  card_quantity integer not null default 0 check (card_quantity >= 0),
  created_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

alter table public.match_reward_claims enable row level security;

drop policy if exists app_match_reward_claims_select_self
  on public.match_reward_claims;
create policy app_match_reward_claims_select_self
  on public.match_reward_claims
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

grant select on public.match_reward_claims to authenticated;
revoke insert, update, delete on public.match_reward_claims from anon, authenticated;

create or replace function public.consume_function_card(
  p_user_id uuid,
  p_match_id uuid,
  p_card_id uuid,
  p_effect_data jsonb default '{}'::jsonb
)
returns table (
  card_id uuid,
  effect_type public.card_effect_enum,
  effect_value integer,
  remaining_quantity integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_card public.function_cards%rowtype;
  v_remaining integer;
begin
  if p_user_id is null or p_match_id is null or p_card_id is null then
    raise exception 'user, match and card are required';
  end if;

  if not exists (
    select 1
    from public.match_players mp
    join public.matches m on m.id = mp.match_id
    where mp.match_id = p_match_id
      and mp.user_id = p_user_id
      and m.status in ('PLAYING', 'DISCONNECTED')
  ) then
    raise exception 'player is not in an active match';
  end if;

  select * into v_card
  from public.function_cards fc
  where fc.id = p_card_id and fc.is_active
  for share;

  if not found then
    raise exception 'card is unavailable';
  end if;

  if v_card.effect_type not in ('HEAL', 'DOUBLE_DAMAGE') then
    raise exception 'card effect is not supported by the current server';
  end if;

  update public.user_cards uc
  set quantity = uc.quantity - 1,
      updated_at = now()
  where uc.user_id = p_user_id
    and uc.card_id = p_card_id
    and uc.quantity > 0
  returning uc.quantity into v_remaining;

  if not found then
    raise exception 'card is not owned or has no remaining quantity';
  end if;

  insert into public.card_usages(match_id, user_id, card_id, effect_data)
  values (p_match_id, p_user_id, p_card_id, coalesce(p_effect_data, '{}'::jsonb));

  return query
    select v_card.id, v_card.effect_type, v_card.effect_value, v_remaining;
end;
$$;

revoke all on function public.consume_function_card(uuid, uuid, uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.consume_function_card(uuid, uuid, uuid, jsonb)
  to service_role;

create or replace function public.credit_match_reward(
  p_match_id uuid,
  p_user_id uuid,
  p_currency_amount bigint default 0,
  p_experience_amount bigint default 0,
  p_card_id uuid default null,
  p_card_quantity integer default 0
)
returns table (
  credited boolean,
  currency bigint,
  experience bigint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claim_inserted boolean := false;
  v_claim_count integer := 0;
  v_currency bigint;
  v_experience bigint;
  v_source text := 'MATCH:' || p_match_id::text;
begin
  if p_currency_amount < 0 or p_experience_amount < 0 or p_card_quantity < 0 then
    raise exception 'reward amounts must be non-negative';
  end if;

  if p_currency_amount = 0 and p_experience_amount = 0 and p_card_quantity = 0 then
    raise exception 'at least one reward is required';
  end if;

  if p_card_quantity > 0 and (
    p_card_id is null or not exists (
      select 1 from public.function_cards fc
      where fc.id = p_card_id and fc.is_active
    )
  ) then
    raise exception 'reward card is unavailable';
  end if;

  if not exists (
    select 1
    from public.match_players mp
    join public.matches m on m.id = mp.match_id
    where mp.match_id = p_match_id
      and mp.user_id = p_user_id
      and m.status in ('FINISHED', 'DRAW')
  ) then
    raise exception 'player is not in a completed match';
  end if;

  insert into public.match_reward_claims(
    match_id, user_id, currency_amount, experience_amount, card_id, card_quantity
  ) values (
    p_match_id, p_user_id, p_currency_amount, p_experience_amount, p_card_id, p_card_quantity
  )
  on conflict (match_id, user_id) do nothing;
  get diagnostics v_claim_count = row_count;
  v_claim_inserted := v_claim_count = 1;

  if v_claim_inserted then
    insert into public.wallets(user_id, currency)
    values (p_user_id, p_currency_amount)
    on conflict (user_id) do update
      set currency = public.wallets.currency + excluded.currency,
          updated_at = now();

    update public.profiles
    set experience = public.profiles.experience + p_experience_amount,
        updated_at = now()
    where id = p_user_id;

    if p_currency_amount > 0 then
      insert into public.rewards(user_id, reward_type, amount, source)
      values (p_user_id, 'COIN', p_currency_amount::integer, v_source);
    end if;
    if p_experience_amount > 0 then
      insert into public.rewards(user_id, reward_type, amount, source)
      values (p_user_id, 'EXP', p_experience_amount::integer, v_source);
    end if;
    if p_card_quantity > 0 then
      insert into public.user_cards(user_id, card_id, quantity)
      values (p_user_id, p_card_id, p_card_quantity)
      on conflict (user_id, card_id) do update
        set quantity = public.user_cards.quantity + excluded.quantity,
            updated_at = now();
      insert into public.rewards(user_id, reward_type, amount, source)
      values (p_user_id, 'CARD', p_card_quantity, v_source);
    end if;
  end if;

  select w.currency, p.experience
    into v_currency, v_experience
  from public.wallets w
  join public.profiles p on p.id = w.user_id
  where w.user_id = p_user_id;

  return query select v_claim_inserted, v_currency, v_experience;
end;
$$;

revoke all on function public.credit_match_reward(uuid, uuid, bigint, bigint, uuid, integer)
  from public, anon, authenticated;
grant execute on function public.credit_match_reward(uuid, uuid, bigint, bigint, uuid, integer)
  to service_role;

