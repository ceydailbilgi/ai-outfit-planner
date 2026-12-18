-- Favori kombinler: kullanıcının kaydettiği kombinler (yalnızca kıyafet kimlikleri, isteğe bağlı ad).
-- SQL Editor'da bir kez çalıştır (tekrar çalıştırmak güvenlidir).

create table if not exists public.favorite_outfits (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text check (name is null or char_length(name) <= 40),
  item_ids   uuid[] not null check (cardinality(item_ids) between 1 and 6),
  occasion   text check (occasion is null or char_length(occasion) <= 20),
  created_at timestamptz not null default now()
);

create index if not exists favorite_outfits_user_idx on public.favorite_outfits (user_id, created_at desc);

alter table public.favorite_outfits enable row level security;
grant select, insert, update, delete on public.favorite_outfits to authenticated;
grant select, insert, update, delete on public.favorite_outfits to service_role;

drop policy if exists "users read own favorites" on public.favorite_outfits;
drop policy if exists "users add own favorites" on public.favorite_outfits;
drop policy if exists "users update own favorites" on public.favorite_outfits;
drop policy if exists "users delete own favorites" on public.favorite_outfits;

create policy "users read own favorites" on public.favorite_outfits for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "users add own favorites" on public.favorite_outfits for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "users update own favorites" on public.favorite_outfits for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "users delete own favorites" on public.favorite_outfits for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Kurallar: kullanıcı başına en fazla 50 kombin; kombindeki her parça kullanıcının kendi kıyafeti olmalı.
create or replace function public.favorite_outfits_check()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT'
     and (select count(*) from public.favorite_outfits where user_id = new.user_id) >= 50 then
    raise exception 'favorite_limit' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from unnest(new.item_ids) as x(id)
    where not exists (select 1 from public.closet_items c where c.id = x.id and c.user_id = new.user_id)
  ) then
    raise exception 'favorite_foreign_item' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.favorite_outfits_check() from public, anon, authenticated;

drop trigger if exists favorite_outfits_check on public.favorite_outfits;
create trigger favorite_outfits_check
  before insert or update of item_ids, user_id on public.favorite_outfits
  for each row execute function public.favorite_outfits_check();

notify pgrst, 'reload schema';
