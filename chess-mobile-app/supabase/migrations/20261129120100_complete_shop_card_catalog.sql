insert into public.function_cards (
  id, name, description, effect_type, effect_value, price, is_active
)
select seed.id, seed.name, seed.description,
       seed.effect_type::public.card_effect_enum, seed.effect_value, seed.price, true
from (values
  ('22000000-0000-4000-8000-000000000005'::uuid, 'Phục Sinh', 'Hồi sinh 1 quân cờ đã bị bắt (trừ Hậu)', 'RESURRECT', 0, 200::integer),
  ('22000000-0000-4000-8000-000000000006'::uuid, 'Hoán Đổi', 'Hoán đổi vị trí 2 quân cờ của bạn', 'SWAP', 0, 180::integer),
  ('22000000-0000-4000-8000-000000000007'::uuid, 'Thiên Nhãn', 'Hiển thị nước đi tiếp theo của đối thủ', 'REVEAL', 1, 120),
  ('22000000-0000-4000-8000-000000000008'::uuid, 'Thời Gian', 'Thêm 60 giây vào đồng hồ của bạn', 'TIME_BONUS', 60, 50),
  ('22000000-0000-4000-8000-000000000009'::uuid, 'Kịch Độc', 'Gây 2 sát thương mỗi lượt trong 3 lượt cho đối thủ', 'POISON', 2, 150),
  ('22000000-0000-4000-8000-000000000010'::uuid, 'Gương Phản Chiếu', 'Phản chiếu 50% sát thương nhận lại cho đối thủ trong 2 lượt', 'MIRROR', 50, 250),
  ('22000000-0000-4000-8000-000000000011'::uuid, 'Dịch Chuyển', 'Di chuyển 1 quân cờ đến ô trống bất kỳ', 'TELEPORT', 0, 300),
  ('22000000-0000-4000-8000-000000000012'::uuid, 'Thành Trì', 'Tăng HP tối đa thêm 5 và hồi phục 5 HP', 'FORTIFY', 5, 120)
) as seed(id, name, description, effect_type, effect_value, price)
where not exists (
  select 1
  from public.function_cards existing
  where existing.name = seed.name
    and existing.effect_type::text = seed.effect_type
)
on conflict (id) do nothing;

insert into public.shop_items (
  id, name, description, item_type, reference_id, price, currency_type,
  stock, is_active, reward_currency, reward_gems, is_repeatable
)
select seed.id, seed.name, seed.description,
       'CARD'::public.shop_item_enum, card.id, seed.price,
       seed.currency_type::public.currency_type_enum,
       -1, true, 0, 0, true
from (values
  ('33000000-0000-4000-8000-000000000005'::uuid, 'Thẻ Phục Sinh', 'Hồi sinh 1 quân cờ đã bị bắt (trừ Hậu)', 'Phục Sinh', 'RESURRECT', 200::bigint, 'GEM'),
  ('33000000-0000-4000-8000-000000000006'::uuid, 'Thẻ Hoán Đổi', 'Hoán đổi vị trí 2 quân cờ của bạn', 'Hoán Đổi', 'SWAP', 180::bigint, 'GOLD'),
  ('33000000-0000-4000-8000-000000000007'::uuid, 'Thẻ Thiên Nhãn', 'Hiển thị nước đi tiếp theo của đối thủ', 'Thiên Nhãn', 'REVEAL', 120::bigint, 'GEM'),
  ('33000000-0000-4000-8000-000000000008'::uuid, 'Thẻ Thời Gian', 'Thêm 60 giây vào đồng hồ của bạn', 'Thời Gian', 'TIME_BONUS', 50::bigint, 'GOLD'),
  ('33000000-0000-4000-8000-000000000009'::uuid, 'Thẻ Kịch Độc', 'Gây 2 sát thương mỗi lượt trong 3 lượt cho đối thủ', 'Kịch Độc', 'POISON', 150::bigint, 'GEM'),
  ('33000000-0000-4000-8000-000000000010'::uuid, 'Thẻ Gương Phản Chiếu', 'Phản chiếu 50% sát thương nhận lại cho đối thủ trong 2 lượt', 'Gương Phản Chiếu', 'MIRROR', 250::bigint, 'GEM'),
  ('33000000-0000-4000-8000-000000000011'::uuid, 'Thẻ Dịch Chuyển', 'Di chuyển 1 quân cờ đến ô trống bất kỳ', 'Dịch Chuyển', 'TELEPORT', 300::bigint, 'GEM'),
  ('33000000-0000-4000-8000-000000000012'::uuid, 'Thẻ Thành Trì', 'Tăng HP tối đa thêm 5 và hồi phục 5 HP', 'Thành Trì', 'FORTIFY', 120::bigint, 'GOLD')
) as seed(id, name, description, card_name, effect_type, price, currency_type)
join public.function_cards card
  on card.name = seed.card_name
  and card.effect_type::text = seed.effect_type
where not exists (
  select 1
  from public.shop_items existing
  where existing.name = seed.name
    and existing.item_type::text = 'CARD'
)
on conflict (id) do nothing;

update public.shop_items
set is_repeatable = true
where item_type::text = 'CARD'
  and is_repeatable = false;

create or replace function public.purchase_shop_item(
  p_user_id uuid,
  p_item_id uuid,
  p_quantity integer,
  p_idempotency_key text
)
returns table (
  purchase_id uuid,
  item_id uuid,
  item_name text,
  item_type text,
  reference_id uuid,
  quantity integer,
  total_price bigint,
  currency_type text,
  replayed boolean,
  wallet_currency bigint,
  wallet_gems bigint,
  owned_quantity bigint,
  card_quantity bigint,
  reward_currency bigint,
  reward_gems bigint,
  card_name text,
  card_description text,
  card_effect_type text,
  card_effect_value integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wallet public.wallets%rowtype;
  v_item public.shop_items%rowtype;
  v_existing public.purchases%rowtype;
  v_card public.function_cards%rowtype;
  v_purchase_id uuid;
  v_total_price bigint;
  v_owned_quantity bigint := 0;
  v_card_quantity bigint := 0;
begin
  if p_quantity is null or p_quantity < 1 or p_quantity > 99 then
    raise exception using errcode = '22023', message = 'INVALID_QUANTITY';
  end if;
  if p_idempotency_key is null
     or length(p_idempotency_key) < 8
     or length(p_idempotency_key) > 128
     or p_idempotency_key !~ '^[A-Za-z0-9._:-]+$' then
    raise exception using errcode = '22023', message = 'INVALID_IDEMPOTENCY_KEY';
  end if;

  select w.* into v_wallet
  from public.wallets w
  where w.user_id = p_user_id
  for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'WALLET_NOT_FOUND';
  end if;

  select p.* into v_existing
  from public.purchases p
  where p.user_id = p_user_id
    and p.idempotency_key = p_idempotency_key;

  if found then
    if v_existing.shop_item_id <> p_item_id
       or v_existing.quantity <> p_quantity then
      raise exception using errcode = '22023', message = 'IDEMPOTENCY_KEY_REUSED';
    end if;

    select s.* into v_item
    from public.shop_items s
    where s.id = v_existing.shop_item_id;
    if not found then
      raise exception using errcode = 'P0001', message = 'ITEM_NOT_FOUND';
    end if;

    if v_item.item_type::text = 'CARD' and v_item.reference_id is not null then
      select c.* into v_card
      from public.function_cards c
      where c.id = v_item.reference_id;
      select coalesce(sum(uc.quantity), 0)::bigint into v_card_quantity
      from public.user_cards uc
      where uc.user_id = p_user_id
        and uc.card_id = v_item.reference_id;
      v_owned_quantity := v_card_quantity;
    elsif v_item.item_type::text = 'SKIN' then
      select coalesce(sum(p.quantity), 0)::bigint into v_owned_quantity
      from public.purchases p
      where p.user_id = p_user_id
        and p.shop_item_id = v_item.id;
    end if;

    return query select
      v_existing.id, v_item.id, v_item.name::text, v_item.item_type::text,
      v_item.reference_id, v_existing.quantity, v_existing.total_price,
      v_existing.currency_type, true, v_wallet.currency, v_wallet.gems,
      v_owned_quantity, v_card_quantity, v_item.reward_currency, v_item.reward_gems,
      v_card.name::text, v_card.description, v_card.effect_type::text, v_card.effect_value;
    return;
  end if;

  select s.* into v_item
  from public.shop_items s
  where s.id = p_item_id
  for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'ITEM_NOT_FOUND';
  end if;
  if not v_item.is_active then
    raise exception using errcode = 'P0001', message = 'ITEM_INACTIVE';
  end if;
  if v_item.price < 0 then
    raise exception using errcode = 'P0001', message = 'INVALID_ITEM_PRICE';
  end if;
  if v_item.stock is not null and v_item.stock >= 0
     and v_item.stock < p_quantity then
    raise exception using errcode = 'P0001', message = 'OUT_OF_STOCK';
  end if;

  if not v_item.is_repeatable and exists (
    select 1 from public.purchases p
    where p.user_id = p_user_id
      and p.shop_item_id = p_item_id
  ) then
    raise exception using errcode = 'P0001', message = 'ALREADY_OWNED';
  end if;

  if v_item.item_type::text = 'CARD' then
    if v_item.reference_id is null then
      raise exception using errcode = 'P0001', message = 'INVALID_CARD_REFERENCE';
    end if;
    select c.* into v_card
    from public.function_cards c
    where c.id = v_item.reference_id;
    if not found then
      raise exception using errcode = 'P0001', message = 'INVALID_CARD_REFERENCE';
    end if;
  elsif v_item.item_type::text = 'CURRENCY_PACK'
    and v_item.reward_currency = 0 and v_item.reward_gems = 0 then
    raise exception using errcode = 'P0001', message = 'INVALID_ITEM_REWARD';
  elsif v_item.item_type::text not in ('CARD', 'SKIN', 'CURRENCY_PACK') then
    raise exception using errcode = 'P0001', message = 'UNSUPPORTED_ITEM_TYPE';
  end if;

  v_total_price := v_item.price * p_quantity::bigint;
  if v_item.currency_type::text = 'GOLD' then
    if v_wallet.currency < v_total_price then
      raise exception using errcode = 'P0001', message = 'INSUFFICIENT_FUNDS';
    end if;
    update public.wallets
      set currency = currency - v_total_price + v_item.reward_currency,
          gems = gems + v_item.reward_gems,
          updated_at = now()
      where user_id = p_user_id
      returning * into v_wallet;
  elsif v_item.currency_type::text = 'GEM' then
    if v_wallet.gems < v_total_price then
      raise exception using errcode = 'P0001', message = 'INSUFFICIENT_FUNDS';
    end if;
    update public.wallets
      set gems = gems - v_total_price + v_item.reward_gems,
          currency = currency + v_item.reward_currency,
          updated_at = now()
      where user_id = p_user_id
      returning * into v_wallet;
  else
    raise exception using errcode = 'P0001', message = 'UNSUPPORTED_CURRENCY';
  end if;

  if v_item.stock is not null and v_item.stock >= 0 then
    update public.shop_items
      set stock = stock - p_quantity
      where id = p_item_id;
  end if;

  if v_item.item_type::text = 'CARD' then
    update public.user_cards as owned_card
      set quantity = owned_card.quantity + p_quantity,
          updated_at = now()
      where owned_card.id = (
        select uc.id
        from public.user_cards uc
        where uc.user_id = p_user_id
          and uc.card_id = v_item.reference_id
        order by uc.id
        limit 1
      );
    if not found then
      insert into public.user_cards (user_id, card_id, quantity)
      values (p_user_id, v_item.reference_id, p_quantity);
    end if;
    select coalesce(sum(uc.quantity), 0)::bigint into v_card_quantity
    from public.user_cards uc
    where uc.user_id = p_user_id
      and uc.card_id = v_item.reference_id;
    v_owned_quantity := v_card_quantity;
  elsif v_item.item_type::text = 'SKIN' then
    v_owned_quantity := p_quantity;
  end if;

  insert into public.purchases (
    user_id, shop_item_id, quantity, total_price, currency_type, idempotency_key
  ) values (
    p_user_id, p_item_id, p_quantity, v_total_price,
    v_item.currency_type::text, p_idempotency_key
  ) returning id into v_purchase_id;

  if v_item.item_type::text = 'SKIN' then
    select coalesce(sum(p.quantity), 0)::bigint into v_owned_quantity
    from public.purchases p
    where p.user_id = p_user_id
      and p.shop_item_id = p_item_id;
  end if;

  return query select
    v_purchase_id, v_item.id, v_item.name::text, v_item.item_type::text,
    v_item.reference_id, p_quantity, v_total_price,
    v_item.currency_type::text, false, v_wallet.currency, v_wallet.gems,
    v_owned_quantity, v_card_quantity, v_item.reward_currency, v_item.reward_gems,
    v_card.name::text, v_card.description, v_card.effect_type::text, v_card.effect_value;
end;
$$;

revoke all on function public.purchase_shop_item(uuid, uuid, integer, text)
  from public, anon, authenticated;
grant execute on function public.purchase_shop_item(uuid, uuid, integer, text)
  to service_role;
