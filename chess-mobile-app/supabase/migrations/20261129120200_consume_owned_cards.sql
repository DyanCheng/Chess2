create table if not exists public.card_inventory_consumptions (
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id uuid not null references public.function_cards(id) on delete cascade,
  idempotency_key text not null,
  consumed_at timestamptz not null default now(),
  primary key (user_id, idempotency_key),
  constraint card_inventory_consumptions_key_length
    check (length(idempotency_key) between 8 and 128)
);

alter table public.card_inventory_consumptions enable row level security;
revoke all on public.card_inventory_consumptions from public, anon, authenticated;

create or replace function public.consume_owned_card(
  p_user_id uuid,
  p_card_id uuid,
  p_idempotency_key text
)
returns table (
  card_id uuid,
  quantity bigint,
  replayed boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_existing_card_id uuid;
  v_inventory_id uuid;
  v_quantity bigint;
begin
  if p_user_id is null or p_card_id is null then
    raise exception 'INVALID_CARD_ID';
  end if;
  if p_idempotency_key is null
    or length(p_idempotency_key) < 8
    or length(p_idempotency_key) > 128
    or p_idempotency_key !~ '^[A-Za-z0-9._:-]+$'
  then
    raise exception 'INVALID_IDEMPOTENCY_KEY';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_user_id::text || ':key:' || p_idempotency_key, 0)
  );
  select c.card_id into v_existing_card_id
  from public.card_inventory_consumptions c
  where c.user_id = p_user_id
    and c.idempotency_key = p_idempotency_key;

  if found then
    if v_existing_card_id <> p_card_id then
      raise exception 'IDEMPOTENCY_KEY_REUSED';
    end if;
    select coalesce(sum(uc.quantity), 0)::bigint into v_quantity
    from public.user_cards uc
    where uc.user_id = p_user_id
      and uc.card_id = p_card_id;
    return query select p_card_id, v_quantity, true;
    return;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_user_id::text || ':card:' || p_card_id::text, 0)
  );

  if not exists (
    select 1
    from public.function_cards fc
    where fc.id = p_card_id
      and fc.is_active = true
      and exists (
        select 1
        from public.shop_items si
        where si.reference_id = fc.id
          and si.item_type::text = 'CARD'
          and si.is_active = true
      )
  ) then
    raise exception 'CARD_INACTIVE';
  end if;

  select uc.id into v_inventory_id
  from public.user_cards uc
  where uc.user_id = p_user_id
    and uc.card_id = p_card_id
    and uc.quantity > 0
  order by uc.updated_at desc, uc.id
  limit 1
  for update;

  if v_inventory_id is null then
    raise exception 'CARD_NOT_OWNED';
  end if;

  update public.user_cards
  set quantity = quantity - 1,
      updated_at = now()
  where id = v_inventory_id;

  insert into public.card_inventory_consumptions (
    user_id, card_id, idempotency_key
  ) values (
    p_user_id, p_card_id, p_idempotency_key
  );

  select coalesce(sum(uc.quantity), 0)::bigint into v_quantity
  from public.user_cards uc
  where uc.user_id = p_user_id
    and uc.card_id = p_card_id;

  return query select p_card_id, v_quantity, false;
end;
$$;

revoke all on function public.consume_owned_card(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.consume_owned_card(uuid, uuid, text)
  to service_role;
