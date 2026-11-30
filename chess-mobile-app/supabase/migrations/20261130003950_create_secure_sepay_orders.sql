create table public.sepay_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  package_id text not null,
  amount_vnd bigint not null check (amount_vnd > 0),
  gems bigint not null check (gems > 0),
  status text not null default 'PENDING'
    check (status in ('PENDING', 'COMPLETED', 'EXPIRED', 'FAILED')),
  provider_transaction_id bigint unique,
  provider_reference_code text,
  provider_payload jsonb,
  expires_at timestamptz not null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sepay_orders_code_format check (order_code ~ '^ARC[0-9A-F]{12}$')
);

create index sepay_orders_user_created_idx
  on public.sepay_orders (user_id, created_at desc);
create index sepay_orders_pending_expiry_idx
  on public.sepay_orders (expires_at)
  where status = 'PENDING';

alter table public.sepay_orders enable row level security;
alter table public.sepay_orders force row level security;

create policy sepay_orders_select_own
  on public.sepay_orders
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.complete_sepay_order(
  p_order_code text,
  p_transaction_id bigint,
  p_amount_vnd bigint,
  p_reference_code text,
  p_payload jsonb
)
returns table (credited boolean, order_status text, currency bigint, gems bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.sepay_orders%rowtype;
begin
  if p_transaction_id <= 0 then
    raise exception 'Invalid SePay transaction id';
  end if;
  if p_amount_vnd <= 0 then
    raise exception 'Invalid SePay amount';
  end if;

  select * into v_order
  from public.sepay_orders
  where order_code = upper(trim(p_order_code))
  for update;

  if not found then
    raise exception 'SePay order not found';
  end if;

  if v_order.amount_vnd <> p_amount_vnd then
    raise exception 'SePay payment amount mismatch';
  end if;

  if v_order.status = 'COMPLETED' then
    if v_order.provider_transaction_id is distinct from p_transaction_id then
      raise exception 'SePay order already completed by another transaction';
    end if;

    return query
      select false, v_order.status, w.currency, w.gems
      from public.wallets w
      where w.user_id = v_order.user_id;
    return;
  end if;

  if v_order.status <> 'PENDING' then
    raise exception 'SePay order is not pending';
  end if;

  if v_order.expires_at <= now() then
    update public.sepay_orders
    set status = 'EXPIRED', updated_at = now()
    where id = v_order.id;
    raise exception 'SePay order expired';
  end if;

  update public.sepay_orders
  set status = 'COMPLETED',
      provider_transaction_id = p_transaction_id,
      provider_reference_code = nullif(trim(p_reference_code), ''),
      provider_payload = p_payload,
      completed_at = now(),
      updated_at = now()
  where id = v_order.id;

  update public.wallets w
  set gems = w.gems + v_order.gems,
      updated_at = now()
  where w.user_id = v_order.user_id;
  if not found then
    raise exception 'Wallet not found for user';
  end if;

  return query
    select true, 'COMPLETED'::text, w.currency, w.gems
    from public.wallets w
    where w.user_id = v_order.user_id;
end;
$$;

revoke all on table public.sepay_orders from anon, authenticated;
grant select (
  id, order_code, user_id, package_id, amount_vnd, gems, status,
  expires_at, completed_at, created_at, updated_at
) on table public.sepay_orders to authenticated;
grant all on table public.sepay_orders to service_role;

revoke execute on function public.complete_sepay_order(text, bigint, bigint, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.complete_sepay_order(text, bigint, bigint, text, jsonb)
  to service_role;
