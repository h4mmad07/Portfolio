create table if not exists public.resume_ai_cache (
  cache_key text primary key,
  role_key text not null,
  portfolio_hash text not null,
  target text not null,
  result jsonb not null,
  model text not null,
  created_at timestamptz not null default now()
);

create index if not exists resume_ai_cache_portfolio_hash_idx
  on public.resume_ai_cache (portfolio_hash);

alter table public.resume_ai_cache enable row level security;

-- No client policies: only the server-side service-role API may read or write cached CVs.
