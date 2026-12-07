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

notify pgrst, 'reload schema';
