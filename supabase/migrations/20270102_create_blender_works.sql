-- Blender Works: metadata catalog and dedicated public asset bucket.
-- Large source files are stored in Supabase Storage; the table stores searchable
-- portfolio metadata and references to the uploaded objects.

create table if not exists public.portfolio_blender_works (
  id text primary key,
  title text not null,
  description text not null default '',
  category text not null default '3D Model',
  software text not null default 'Blender',
  year text not null default extract(year from now())::text,
  cover_url text not null default '',
  asset_url text not null default '',
  asset_path text not null default '',
  asset_name text not null default '',
  asset_type text not null default 'image',
  preview_url text not null default '',
  tags text[] not null default '{}',
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists portfolio_blender_works_published_order_idx
  on public.portfolio_blender_works (is_published, display_order);

alter table public.portfolio_blender_works enable row level security;

drop policy if exists "Public can read published Blender works" on public.portfolio_blender_works;
create policy "Public can read published Blender works"
  on public.portfolio_blender_works for select
  using (is_published = true);

drop policy if exists "Owner can manage Blender works" on public.portfolio_blender_works;
create policy "Owner can manage Blender works"
  on public.portfolio_blender_works for all
  using (auth.jwt() ->> 'email' = 'mh9456605@gmail.com')
  with check (auth.jwt() ->> 'email' = 'mh9456605@gmail.com');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portfolio-blender',
  'portfolio-blender',
  true,
  524288000,
  array[
    'application/octet-stream',
    'model/gltf-binary',
    'model/gltf+json',
    'application/json',
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view Blender work assets" on storage.objects;
create policy "Public can view Blender work assets"
  on storage.objects for select
  using (bucket_id = 'portfolio-blender');

drop policy if exists "Owner can upload Blender work assets" on storage.objects;
create policy "Owner can upload Blender work assets"
  on storage.objects for insert
  with check (
    bucket_id = 'portfolio-blender'
    and auth.jwt() ->> 'email' = 'mh9456605@gmail.com'
  );

drop policy if exists "Owner can update Blender work assets" on storage.objects;
create policy "Owner can update Blender work assets"
  on storage.objects for update
  using (
    bucket_id = 'portfolio-blender'
    and auth.jwt() ->> 'email' = 'mh9456605@gmail.com'
  )
  with check (
    bucket_id = 'portfolio-blender'
    and auth.jwt() ->> 'email' = 'mh9456605@gmail.com'
  );

drop policy if exists "Owner can delete Blender work assets" on storage.objects;
create policy "Owner can delete Blender work assets"
  on storage.objects for delete
  using (
    bucket_id = 'portfolio-blender'
    and auth.jwt() ->> 'email' = 'mh9456605@gmail.com'
  );
