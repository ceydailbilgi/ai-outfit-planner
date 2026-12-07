-- Mankende deneme özelliği. SQL Editor'da bir kez çalıştır (tekrar çalıştırmak güvenlidir).

-- 1) Manken seçimi (hazır seçenekler; boy/kilo rakamı tutulmaz)
create table if not exists public.profiles (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  mannequin    text not null default 'female'  check (mannequin in ('female', 'male')),
  body_type    text not null default 'average' check (body_type in ('slim', 'average', 'full', 'broad')),
  height_class text not null default 'average' check (height_class in ('short', 'average', 'tall')),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;

drop policy if exists "users read own profile" on public.profiles;
drop policy if exists "users insert own profile" on public.profiles;
drop policy if exists "users update own profile" on public.profiles;

create policy "users read own profile" on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "users insert own profile" on public.profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "users update own profile" on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 2) Üretilen manken görselleri (aynı kombin için tekrar ücret ödememek için önbellek)
create table if not exists public.tryon_results (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  cache_key  text not null,
  image_path text not null,
  created_at timestamptz not null default now(),
  unique (user_id, cache_key)
);

alter table public.tryon_results enable row level security;
revoke all on public.tryon_results from anon, authenticated;
grant select, insert, update, delete on public.tryon_results to service_role;

-- 3) Günlük deneme sayacı
create table if not exists public.tryon_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null default current_date,
  count   int  not null default 0,
  primary key (user_id, day)
);

alter table public.tryon_usage enable row level security;
revoke all on public.tryon_usage from anon, authenticated;
grant select, insert, update, delete on public.tryon_usage to service_role;

create or replace function public.increment_tryon_usage(p_user uuid)
returns int
language sql
security definer
set search_path = public
as $$
  insert into public.tryon_usage (user_id, day, count)
  values (p_user, current_date, 1)
  on conflict (user_id, day) do update set count = public.tryon_usage.count + 1
  returning count;
$$;
revoke all on function public.increment_tryon_usage(uuid) from public, anon, authenticated;
grant execute on function public.increment_tryon_usage(uuid) to service_role;

notify pgrst, 'reload schema';
