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

notify pgrst, 'reload schema';
