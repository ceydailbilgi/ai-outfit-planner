-- Eski şemayla (public bucket, image_url) kurulmuş bir projeyi yeni sürüme taşır.
-- SQL Editor'da bir kez çalıştır. Tekrar çalıştırmak güvenlidir.

-- 1) Yeni kolonlar
alter table public.closet_items add column if not exists image_path text;
alter table public.closet_items add column if not exists last_worn_at date;
alter table public.closet_items alter column image_url drop not null;

create index if not exists closet_items_user_idx on public.closet_items (user_id, created_at desc);

-- Eski kayıtlarda public URL'den dosya yolunu çıkar:
-- https://<proje>.supabase.co/storage/v1/object/public/closet-images/<yol>
update public.closet_items
set image_path = split_part(image_url, '/closet-images/', 2)
where image_path is null and image_url like '%/closet-images/%';

-- 2) Politikaları (select auth.uid()) biçimine çevir (daha hızlı)
drop policy if exists "users read own items" on public.closet_items;
drop policy if exists "users add own items" on public.closet_items;
drop policy if exists "users update own items" on public.closet_items;
drop policy if exists "users delete own items" on public.closet_items;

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

-- 3) Yapay zekâ kullanım sayacı
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null default current_date,
  count   int  not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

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

-- 4) Bucket'ı özel yap ve depolama politikalarını kur
update storage.buckets
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'closet-images';

drop policy if exists "users upload closet images" on storage.objects;
drop policy if exists "closet images insert own folder" on storage.objects;
drop policy if exists "closet images read own" on storage.objects;
drop policy if exists "closet images delete own" on storage.objects;

create policy "closet images insert own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'closet-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

-- owner_id koşulu, eski sürümde kök dizine yüklenmiş fotoğrafların da
-- sahibi tarafından okunabilmesini sağlar.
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
