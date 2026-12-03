-- Yeni bir Supabase projesi için: SQL Editor'da bu dosyanın tamamını çalıştır.
-- Mevcut (eski şemayla kurulmuş) bir proje için: supabase/migrations/002_play_release.sql dosyasını çalıştır.
-- Supabase Auth (e-posta + şifre) açık olmalı.

-- ---------------------------------------------------------------------------
-- Kıyafetler
-- ---------------------------------------------------------------------------
create table if not exists public.closet_items (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  image_path    text,          -- closet-images bucket içindeki yol: <user_id>/<dosya>.jpg
  image_url     text,          -- eski kayıtlar için (artık kullanılmıyor)
  category      text not null,
  sub_category  text,
  color         text,
  seasons       text[] not null default '{}',
  warmth_rating int not null default 3 check (warmth_rating between 1 and 5),
  last_worn_at  date
);

create index if not exists closet_items_user_idx on public.closet_items (user_id, created_at desc);

alter table public.closet_items enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.closet_items to authenticated;

-- Her kullanıcı yalnızca kendi kayıtlarını görür ve değiştirir.
create policy "users read own items"
  on public.closet_items for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "users add own items"
  on public.closet_items for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "users update own items"
  on public.closet_items for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "users delete own items"
  on public.closet_items for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Yapay zekâ kullanım sayacı (Gemini maliyetini sınırlamak için).
-- Yalnızca Edge Function (secret key ile) yazar; istemcinin erişimi yok.
-- ---------------------------------------------------------------------------
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null default current_date,
  count   int  not null default 0,
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- Atomik olarak sayacı artırır ve yeni değeri döndürür.
create or replace function public.increment_ai_usage(p_user uuid)
returns int
language sql
security definer
set search_path = public
as $$
  insert into public.ai_usage (user_id, day, count)
  values (p_user, current_date, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count;
$$;

revoke all on function public.increment_ai_usage(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Fotoğraflar: ÖZEL bucket. Uygulama süreli (signed) URL ile gösterir.
-- Her kullanıcı yalnızca kendi klasörüne (<user_id>/...) yükler ve kendi
-- yüklediği dosyaları okur/siler.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('closet-images', 'closet-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "users upload closet images" on storage.objects;

create policy "closet images insert own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'closet-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "closet images read own"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'closet-images'
    and (
      owner_id = (select auth.uid()::text)
      or (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );

create policy "closet images delete own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'closet-images'
    and (
      owner_id = (select auth.uid()::text)
      or (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );

-- Edge Function'ların kullandığı yönetici rolü (service_role) için izinler.
-- SQL Editor'da oluşturulan tablolarda bu izinler her zaman kendiliğinden gelmez.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.closet_items to service_role;
grant select, insert, update, delete on public.ai_usage to service_role;
grant execute on function public.increment_ai_usage(uuid) to service_role;
