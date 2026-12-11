-- CampusFind database schema for Supabase (PostgreSQL).
-- Run the complete script in Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  name varchar(80) not null,
  email text not null unique,
  password_hash text not null,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  title varchar(100) not null,
  category text not null check (category in ('Electronics','ID Cards','Books & Notes','Clothing','Bags','Keys','Accessories','Other')),
  description varchar(1000) not null,
  location varchar(120) not null,
  date date not null,
  type text not null check (type in ('lost','found')),
  status text not null default 'open' check (status in ('open','claimed','returned','closed')),
  image text not null default '',
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  claimant_id uuid not null references public.profiles(id) on delete cascade,
  message varchar(700) not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint claims_item_claimant_unique unique (item_id, claimant_id)
);

create index if not exists items_created_by_idx on public.items(created_by);
create index if not exists items_type_status_idx on public.items(type, status);
create index if not exists items_date_idx on public.items(date desc);
create index if not exists claims_item_id_idx on public.claims(item_id);
create index if not exists claims_claimant_id_idx on public.claims(claimant_id);

-- The Express server accesses these tables with the service-role key kept only
-- in its server-side .env. Browser clients must never receive that key.
-- RLS is enabled as defense-in-depth; the server's service-role client bypasses it.
alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.claims enable row level security;

-- No anon/authenticated policies are created intentionally. All app data access
-- goes through the Express API, which verifies its own JWT before protected actions.
