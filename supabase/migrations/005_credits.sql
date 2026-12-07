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

notify pgrst, 'reload schema';
