-- Run this in the Supabase SQL Editor on a new project.
-- Requires Supabase Auth (email + password) to be enabled.

create table if not exists public.closet_items (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  image_url     text not null,
  category      text not null,
  sub_category  text,
  color         text,
  seasons       text[] not null default '{}',
  warmth_rating int not null default 3 check (warmth_rating between 1 and 5)
);

alter table public.closet_items enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.closet_items to authenticated;

-- Each user can only see and change their own items.
create policy "users read own items"
  on public.closet_items for select to authenticated
  using (auth.uid() = user_id);

create policy "users add own items"
  on public.closet_items for insert to authenticated
  with check (auth.uid() = user_id);

create policy "users update own items"
  on public.closet_items for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "users delete own items"
  on public.closet_items for delete to authenticated
  using (auth.uid() = user_id);

-- Public storage bucket for the clothing photos (anyone with a URL can view,
-- only signed-in users can upload).
insert into storage.buckets (id, name, public)
values ('closet-images', 'closet-images', true)
on conflict (id) do nothing;

create policy "users upload closet images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'closet-images');