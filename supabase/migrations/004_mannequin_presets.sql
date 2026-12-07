-- Manken bilgisini boy/kilo rakamları yerine hazır seçeneklerle tutar.
-- 003_tryon.sql'i daha önce çalıştırdıysan bunu bir kez çalıştır (tekrar çalıştırmak güvenlidir).

alter table public.profiles drop column if exists height_cm;
alter table public.profiles drop column if exists weight_kg;

alter table public.profiles add column if not exists height_class text not null default 'average';
alter table public.profiles drop constraint if exists profiles_height_class_check;
alter table public.profiles add constraint profiles_height_class_check
  check (height_class in ('short', 'average', 'tall'));

alter table public.profiles drop constraint if exists profiles_body_type_check;
update public.profiles set body_type = 'full' where body_type = 'curvy';
alter table public.profiles add constraint profiles_body_type_check
  check (body_type in ('slim', 'average', 'full', 'broad'));

notify pgrst, 'reload schema';
