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

-- ---------------------------------------------------------------------------
-- Mankende deneme (supabase/migrations/003_tryon.sql ile aynı)
-- ---------------------------------------------------------------------------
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

-- ===== Deneme paketleri (migrations/005_credits.sql) =====
-- Deneme paketleri: aylık ücretsiz hak + satın alınan (süresiz) paket hakları.
-- SQL Editor'da bir kez çalıştır (tekrar çalıştırmak güvenlidir).

-- 1) Aylık ücretsiz deneme sayacı
create table if not exists public.tryon_monthly (
  user_id uuid not null references auth.users (id) on delete cascade,
  month   date not null,
  count   int  not null default 0,
  primary key (user_id, month)
);
alter table public.tryon_monthly enable row level security;
revoke all on public.tryon_monthly from anon, authenticated;
grant select, insert, update, delete on public.tryon_monthly to service_role;

-- 2) Paket hakları (süresiz)
create table if not exists public.tryon_credits (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  balance    int  not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);
alter table public.tryon_credits enable row level security;
revoke all on public.tryon_credits from anon, authenticated;
grant select, insert, update, delete on public.tryon_credits to service_role;

-- 3) Satın alım kayıtları (aynı satın alım iki kez hak vermesin diye transaction_id benzersiz)
create table if not exists public.credit_purchases (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  transaction_id text not null unique,
  product_id     text not null,
  credits        int  not null check (credits > 0),
  environment    text,
  refunded       boolean not null default false,
  created_at     timestamptz not null default now()
);
alter table public.credit_purchases enable row level security;
revoke all on public.credit_purchases from anon, authenticated;
grant select, insert, update, delete on public.credit_purchases to service_role;

-- Türkiye saatine göre ayın ilk günü
create or replace function public.tryon_current_month()
returns date
language sql
stable
as $$
  select date_trunc('month', now() at time zone 'Europe/Istanbul')::date;
$$;

-- Bir deneme hakkı harca: önce aylık ücretsiz, sonra paket.
-- source: 'free' | 'pack' | 'none' (hak yok)
create or replace function public.consume_tryon(p_user uuid, p_monthly_free int)
returns table (source text, free_left int, credits_left int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_month date := public.tryon_current_month();
  v_used int;
  v_balance int;
begin
  insert into public.tryon_monthly (user_id, month, count) values (p_user, v_month, 0)
    on conflict (user_id, month) do nothing;
  insert into public.tryon_credits (user_id, balance) values (p_user, 0)
    on conflict (user_id) do nothing;

  select m.count into v_used from public.tryon_monthly m
    where m.user_id = p_user and m.month = v_month for update;
  select c.balance into v_balance from public.tryon_credits c
    where c.user_id = p_user for update;

  if v_used < p_monthly_free then
    update public.tryon_monthly set count = count + 1 where user_id = p_user and month = v_month;
    return query select 'free'::text, p_monthly_free - v_used - 1, v_balance;
  elsif v_balance > 0 then
    update public.tryon_credits set balance = balance - 1, updated_at = now() where user_id = p_user;
    return query select 'pack'::text, 0, v_balance - 1;
  else
    return query select 'none'::text, 0, 0;
  end if;
end;
$$;

-- Başarısız üretimde harcanan hakkı geri ver
create or replace function public.refund_tryon(p_user uuid, p_source text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_source = 'free' then
    update public.tryon_monthly set count = greatest(0, count - 1)
      where user_id = p_user and month = public.tryon_current_month();
  elsif p_source = 'pack' then
    update public.tryon_credits set balance = balance + 1, updated_at = now() where user_id = p_user;
  end if;
end;
$$;

-- Satın alınan paketi hesaba ekle. Aynı transaction_id ikinci kez gelirse false döner.
create or replace function public.grant_tryon_credits(
  p_user uuid, p_transaction text, p_product text, p_credits int, p_environment text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.credit_purchases (user_id, transaction_id, product_id, credits, environment)
    values (p_user, p_transaction, p_product, p_credits, p_environment)
    on conflict (transaction_id) do nothing;
  if not found then
    return false;
  end if;
  insert into public.tryon_credits (user_id, balance) values (p_user, p_credits)
    on conflict (user_id) do update
      set balance = public.tryon_credits.balance + excluded.balance, updated_at = now();
  return true;
end;
$$;

-- İade edilen paketin (kalan) haklarını geri al
create or replace function public.revoke_tryon_credits(p_transaction text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_purchase public.credit_purchases%rowtype;
begin
  select * into v_purchase from public.credit_purchases
    where transaction_id = p_transaction and not refunded for update;
  if not found then
    return false;
  end if;
  update public.credit_purchases set refunded = true where id = v_purchase.id;
  update public.tryon_credits set balance = greatest(0, balance - v_purchase.credits), updated_at = now()
    where user_id = v_purchase.user_id;
  return true;
end;
$$;

revoke all on function public.consume_tryon(uuid, int) from public, anon, authenticated;
revoke all on function public.refund_tryon(uuid, text) from public, anon, authenticated;
revoke all on function public.grant_tryon_credits(uuid, text, text, int, text) from public, anon, authenticated;
revoke all on function public.revoke_tryon_credits(text) from public, anon, authenticated;
grant execute on function public.consume_tryon(uuid, int) to service_role;
grant execute on function public.refund_tryon(uuid, text) to service_role;
grant execute on function public.grant_tryon_credits(uuid, text, text, int, text) to service_role;
grant execute on function public.revoke_tryon_credits(text) to service_role;

-- Uygulamanın kendi haklarını göstermesi için (yalnızca oturum sahibinin bilgisi)
create or replace function public.my_tryon_status(p_monthly_free int default 3)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'monthlyFree', p_monthly_free,
    'freeLeft', greatest(0, p_monthly_free - coalesce((
      select m.count from public.tryon_monthly m
      where m.user_id = auth.uid() and m.month = public.tryon_current_month()), 0)),
    'credits', coalesce((select c.balance from public.tryon_credits c where c.user_id = auth.uid()), 0)
  );
$$;
revoke all on function public.my_tryon_status(int) from public, anon;
grant execute on function public.my_tryon_status(int) to authenticated;

-- ===== Ayarlar (migrations/006_tryon_settings.sql) =====
-- Aylık ücretsiz mankende deneme sayısını veritabanından yönetmek için.
-- SQL Editor'da bir kez çalıştır (tekrar çalıştırmak güvenlidir).
-- Sayıyı değiştirmek için:  update public.app_settings set value = 3 where key = 'tryon_monthly_free';

create table if not exists public.app_settings (
  key   text primary key,
  value int  not null
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select, insert, update, delete on public.app_settings to service_role;

insert into public.app_settings (key, value) values ('tryon_monthly_free', 3)
  on conflict (key) do nothing;

create or replace function public.tryon_monthly_free()
returns int
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select value from public.app_settings where key = 'tryon_monthly_free'), 3);
$$;
revoke all on function public.tryon_monthly_free() from public, anon, authenticated;
grant execute on function public.tryon_monthly_free() to service_role;

-- p_monthly_free boş (null) gelirse ayardaki değer kullanılır
create or replace function public.consume_tryon(p_user uuid, p_monthly_free int)
returns table (source text, free_left int, credits_left int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_month date := public.tryon_current_month();
  v_free int := coalesce(p_monthly_free, public.tryon_monthly_free());
  v_used int;
  v_balance int;
begin
  insert into public.tryon_monthly (user_id, month, count) values (p_user, v_month, 0)
    on conflict (user_id, month) do nothing;
  insert into public.tryon_credits (user_id, balance) values (p_user, 0)
    on conflict (user_id) do nothing;

  select m.count into v_used from public.tryon_monthly m
    where m.user_id = p_user and m.month = v_month for update;
  select c.balance into v_balance from public.tryon_credits c
    where c.user_id = p_user for update;

  if v_used < v_free then
    update public.tryon_monthly set count = count + 1 where user_id = p_user and month = v_month;
    return query select 'free'::text, v_free - v_used - 1, v_balance;
  elsif v_balance > 0 then
    update public.tryon_credits set balance = balance - 1, updated_at = now() where user_id = p_user;
    return query select 'pack'::text, 0, v_balance - 1;
  else
    return query select 'none'::text, 0, 0;
  end if;
end;
$$;

-- Uygulamanın gönderdiği sayı yok sayılır; her zaman ayardaki değer gösterilir
create or replace function public.my_tryon_status(p_monthly_free int default 3)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'monthlyFree', public.tryon_monthly_free(),
    'freeLeft', greatest(0, public.tryon_monthly_free() - coalesce((
      select m.count from public.tryon_monthly m
      where m.user_id = auth.uid() and m.month = public.tryon_current_month()), 0)),
    'credits', coalesce((select c.balance from public.tryon_credits c where c.user_id = auth.uid()), 0)
  );
$$;
revoke all on function public.my_tryon_status(int) from public, anon;
grant execute on function public.my_tryon_status(int) to authenticated;

-- ===== KVKK rıza kayıtları (migrations/007_consents.sql) =====
-- KVKK: aydınlatma metninin okunduğu ve yurt dışına aktarım için açık rıza kaydı.
-- SQL Editor'da bir kez çalıştır (tekrar çalıştırmak güvenlidir).

create table if not exists public.user_consents (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  version     text not null,
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);

alter table public.user_consents enable row level security;
grant select, insert, delete on public.user_consents to authenticated;
grant select, insert, update, delete on public.user_consents to service_role;

drop policy if exists "users read own consents" on public.user_consents;
drop policy if exists "users insert own consents" on public.user_consents;
drop policy if exists "users delete own consents" on public.user_consents;

create policy "users read own consents" on public.user_consents for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "users insert own consents" on public.user_consents for insert to authenticated
  with check ((select auth.uid()) = user_id);
-- Açık rızayı geri çekme
create policy "users delete own consents" on public.user_consents for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ===== Güvenlik (migrations/008_security.sql) =====
-- Güvenlik sıkılaştırması:
--  1) Kıyafet fotoğraf yolu yalnızca kullanıcının kendi klasörünü gösterebilir.
--  2) Kullanıcının yazdığı metinler için veritabanında uzunluk sınırı.
-- SQL Editor'da bir kez çalıştır (tekrar çalıştırmak güvenlidir).

-- Önce kontrol: başka bir klasörü gösteren kayıt var mı? (normalde 0 olmalı)
-- select count(*) from public.closet_items
--   where image_path is not null and image_path not like user_id::text || '/%';

-- Kurala uymayan (başkasının klasörünü gösteren) yolları temizle
update public.closet_items
  set image_path = null
  where image_path is not null and image_path not like user_id::text || '/%';

-- Uzun metinleri kırp
update public.closet_items set sub_category = left(sub_category, 60) where char_length(sub_category) > 60;
update public.closet_items set color = left(color, 40) where char_length(color) > 40;

alter table public.closet_items drop constraint if exists closet_items_image_path_owner;
alter table public.closet_items add constraint closet_items_image_path_owner
  check (image_path is null or (image_path like user_id::text || '/%' and char_length(image_path) <= 200));

alter table public.closet_items drop constraint if exists closet_items_text_lengths;
alter table public.closet_items add constraint closet_items_text_lengths
  check (
    (sub_category is null or char_length(sub_category) <= 60)
    and (color is null or char_length(color) <= 40)
    and char_length(category) <= 20
    and (seasons is null or char_length(seasons::text) <= 100)
  );

-- Eski kayıtlarda büyük harfle yazılmış kategorileri ('Top') düzelt, sonra yalnızca geçerli değerlere izin ver
update public.closet_items set category = lower(category) where category <> lower(category);
alter table public.closet_items drop constraint if exists closet_items_category_valid;
alter table public.closet_items add constraint closet_items_category_valid
  check (category in ('top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory'));


-- ===== Favori kombinler (migrations/009_favorite_outfits.sql) =====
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
