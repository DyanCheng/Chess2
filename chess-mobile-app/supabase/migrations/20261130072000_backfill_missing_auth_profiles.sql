-- Repair auth users created before the profile bootstrap trigger existed.
-- The inserts are idempotent so this migration is safe to rerun.
insert into public.profiles (id, username, display_name, avatar_url, created_at, updated_at)
select
  u.id,
  left(coalesce(nullif(trim(u.raw_user_meta_data ->> 'username'), ''), 'user_' || substring(u.id::text, 1, 8)), 40),
  left(coalesce(nullif(trim(u.raw_user_meta_data ->> 'display_name'), ''), 'Người chơi ' || substring(u.id::text, 1, 4)), 80),
  u.raw_user_meta_data ->> 'avatar_url',
  u.created_at,
  now()
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;

insert into public.wallets (user_id, currency)
select u.id, 1000
from auth.users u
left join public.wallets w on w.user_id = u.id
where w.user_id is null
on conflict (user_id) do nothing;

insert into public.user_settings (user_id)
select u.id
from auth.users u
left join public.user_settings s on s.user_id = u.id
where s.user_id is null
on conflict (user_id) do nothing;

insert into public.user_roles (user_id, role_id)
select u.id, 1
from auth.users u
left join public.user_roles r on r.user_id = u.id and r.role_id = 1
where r.user_id is null
on conflict (user_id, role_id) do nothing;
