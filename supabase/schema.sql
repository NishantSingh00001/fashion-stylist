-- Run once in the Supabase SQL editor.
-- Access model: only the server (service role key, after verifying the Supabase session token) touches this table.
-- Row level security is on with no policies, and anon and authenticated roles have no grants,
-- so the public key can never read or write closet data.

create table if not exists public.closet_items (
  id uuid primary key default gen_random_uuid(),
  user_id text not null check (char_length(user_id) between 1 and 128),
  name text not null check (char_length(name) between 1 and 80),
  category text not null check (category in ('top','bottom','outerwear','shoes')),
  subtype text not null check (char_length(subtype) between 1 and 32),
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  fit text not null default 'regular' check (fit in ('slim','regular','relaxed','oversized')),
  pattern text not null default 'solid' check (pattern in ('solid','texture','stripe','check','print')),
  availability text not null default 'available' check (availability in ('available','laundry','tailoring','lost')),
  created_at timestamptz not null default now()
);

create index if not exists closet_items_user_idx on public.closet_items (user_id, created_at desc);

alter table public.closet_items enable row level security;
revoke all on public.closet_items from anon, authenticated;

-- Photos and product links (added with the closet photo and link import feature).
alter table public.closet_items add column if not exists photo_path text check (photo_path is null or char_length(photo_path) <= 200);
alter table public.closet_items add column if not exists source_url text check (source_url is null or (source_url ~ '^https://' and char_length(source_url) <= 500));

-- Private bucket. Storage has row level security on and this bucket gets no policies,
-- so only the server (service role) can read or write. The browser sees short-lived signed links.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('closet-photos', 'closet-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
