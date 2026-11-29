-- Run this in the Supabase SQL Editor.

create table if not exists public.closet_items (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  image_url     text not null,
  category      text not null,
  sub_category  text,
  color         text,
  seasons       text[] not null default '{}',
  warmth_rating int not null default 3 check (warmth_rating between 1 and 5)
);

alter table public.closet_items enable row level security;

-- DEMO ONLY: the app has no login yet, so the anonymous key may read and insert rows.
-- Replace these with per-user policies (auth.uid() = user_id) once authentication is added.
create policy "demo: anyone can read closet items"
  on public.closet_items for select to anon using (true);
create policy "demo: anyone can add closet items"
  on public.closet_items for insert to anon with check (true);

-- Public storage bucket for the clothing photos.
insert into storage.buckets (id, name, public)
values ('closet-images', 'closet-images', true)
on conflict (id) do nothing;

create policy "demo: anyone can upload closet images"
  on storage.objects for insert to anon with check (bucket_id = 'closet-images');
