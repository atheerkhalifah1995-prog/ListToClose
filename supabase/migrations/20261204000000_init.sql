-- =====================================================================
-- ShahiTop — initial database schema (Supabase / PostgreSQL 15+)
-- Every table is protected by Row Level Security: a signed-in agent can
-- only ever read or change their own rows. Run once in the SQL editor.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- enums ----------
do $$ begin
  create type listing_status as enum ('preparing','active','under_contract','sold','withdrawn');
exception when duplicate_object then null; end $$;
do $$ begin
  create type financing_type as enum ('conventional','cash','fha','va','other');
exception when duplicate_object then null; end $$;
do $$ begin
  create type deal_source as enum ('upload','offer','manual');
exception when duplicate_object then null; end $$;
do $$ begin
  create type plan_tier as enum ('free','solo','team');
exception when duplicate_object then null; end $$;

-- ---------- helpers ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- ---------- profiles (one per user) ----------
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text not null,
  full_name     text not null default '' check (char_length(full_name) <= 120),
  brokerage     text not null default '' check (char_length(brokerage) <= 160),
  phone         text not null default '' check (char_length(phone) <= 40),
  license_no    text not null default '' check (char_length(license_no) <= 40),
  accent        text not null default '#cf3519' check (accent ~ '^#[0-9a-fA-F]{6}$'),
  bio           text not null default '' check (char_length(bio) <= 1200),
  headshot_path text,
  logo_path     text,
  stats         jsonb not null default '{}'::jsonb,
  net_defaults  jsonb not null default '{"comm":5.5,"cc":1.5}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- auto-create a profile and a free subscription for every new account
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email,''), coalesce(new.raw_user_meta_data->>'full_name',''))
  on conflict (id) do nothing;
  insert into public.subscriptions (owner) values (new.id) on conflict (owner) do nothing;
  return new;
end $$;

-- ---------- subscriptions (billing state; written by the server only) ----------
create table if not exists public.subscriptions (
  owner              uuid primary key references auth.users(id) on delete cascade,
  plan               plan_tier not null default 'free',
  status             text not null default 'active' check (status in ('active','trialing','past_due','canceled')),
  current_period_end timestamptz,
  provider_customer  text,
  updated_at         timestamptz not null default now()
);

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- presentations ----------
create table if not exists public.presentations (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  address     text not null default '' check (char_length(address) <= 200),
  city        text not null default '' check (char_length(city) <= 120),
  client_name text not null default '' check (char_length(client_name) <= 160),
  beds        numeric(4,1) check (beds >= 0 and beds < 100),
  baths       numeric(4,1) check (baths >= 0 and baths < 100),
  sqft        integer check (sqft >= 0 and sqft < 1000000),
  year_built  integer check (year_built between 1600 and 2100),
  lot         text not null default '' check (char_length(lot) <= 60),
  list_price  numeric(12,2) check (list_price >= 0),
  highlights  text not null default '' check (char_length(highlights) <= 2000),
  description text not null default '' check (char_length(description) <= 4000),
  payoff      numeric(12,2) not null default 0 check (payoff >= 0),
  photo_order uuid[] not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists presentations_owner_idx on public.presentations(owner, updated_at desc);

create table if not exists public.comps (
  id              uuid primary key default gen_random_uuid(),
  owner           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  presentation_id uuid not null references public.presentations(id) on delete cascade,
  address         text not null default '' check (char_length(address) <= 200),
  sqft            integer check (sqft > 0 and sqft < 1000000),
  sold_price      numeric(12,2) check (sold_price > 0),
  days_on_market  integer check (days_on_market >= 0),
  position        smallint not null default 0
);
create index if not exists comps_pres_idx on public.comps(presentation_id, position);

create table if not exists public.photos (
  id              uuid primary key default gen_random_uuid(),
  owner           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  presentation_id uuid not null references public.presentations(id) on delete cascade,
  storage_path    text not null,
  width           integer,
  height          integer,
  created_at      timestamptz not null default now()
);
create index if not exists photos_pres_idx on public.photos(presentation_id);

-- ---------- listings ----------
create table if not exists public.listings (
  id              uuid primary key default gen_random_uuid(),
  owner           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  presentation_id uuid references public.presentations(id) on delete set null,
  address         text not null check (char_length(address) between 1 and 200),
  city            text not null default '',
  list_price      numeric(12,2) check (list_price >= 0),
  status          listing_status not null default 'preparing',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists listings_owner_idx on public.listings(owner, status);

create table if not exists public.listing_tasks (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  done       boolean not null default false,
  position   smallint not null default 0
);
create index if not exists listing_tasks_idx on public.listing_tasks(listing_id, position);

create table if not exists public.showings (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  listing_id  uuid not null references public.listings(id) on delete cascade,
  shown_on    date not null default current_date,
  agent_name  text not null default '' check (char_length(agent_name) <= 120),
  interest    smallint not null default 3 check (interest between 1 and 5),
  feedback    text not null default '' check (char_length(feedback) <= 2000),
  created_at  timestamptz not null default now()
);
create index if not exists showings_idx on public.showings(listing_id, shown_on desc);

create table if not exists public.offers (
  id            uuid primary key default gen_random_uuid(),
  owner         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  listing_id    uuid not null references public.listings(id) on delete cascade,
  buyer_name    text not null default '' check (char_length(buyer_name) <= 160),
  price         numeric(12,2) not null check (price > 0),
  financing     financing_type not null default 'conventional',
  concessions   numeric(12,2) not null default 0 check (concessions >= 0),
  earnest_money numeric(12,2) not null default 0 check (earnest_money >= 0),
  option_days   smallint not null default 0 check (option_days between 0 and 60),
  option_fee    numeric(10,2) not null default 0 check (option_fee >= 0),
  closing_date  date,
  accepted_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists offers_idx on public.offers(listing_id);

-- ---------- deals (under contract → closed) ----------
create table if not exists public.deals (
  id              uuid primary key default gen_random_uuid(),
  owner           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  listing_id      uuid references public.listings(id) on delete set null,
  source          deal_source not null default 'upload',
  address         text not null check (char_length(address) between 1 and 200),
  city            text not null default '',
  price           numeric(12,2) check (price >= 0),
  buyer           text not null default '',
  seller          text not null default '',
  effective_date  date not null,
  option_days     smallint not null default 7 check (option_days between 0 and 60),
  option_fee      numeric(10,2) not null default 0 check (option_fee >= 0),
  earnest_money   numeric(12,2) not null default 0 check (earnest_money >= 0),
  financing_days  smallint not null default 21 check (financing_days between 0 and 120),
  survey_days     smallint not null default 5 check (survey_days between 0 and 60),
  closing_date    date not null,
  steps_done      text[] not null default '{eff}',
  parties         jsonb not null default '{}'::jsonb,
  extraction      jsonb,
  source_file     text,
  closed_at       timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (closing_date >= effective_date)
);
create index if not exists deals_owner_idx on public.deals(owner, closing_date);

create table if not exists public.deal_tasks (
  id       uuid primary key default gen_random_uuid(),
  owner    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deal_id  uuid not null references public.deals(id) on delete cascade,
  phase    text not null default 'My tasks' check (char_length(phase) <= 60),
  title    text not null check (char_length(title) between 1 and 200),
  done     boolean not null default false,
  position smallint not null default 0
);
create index if not exists deal_tasks_idx on public.deal_tasks(deal_id, position);

create table if not exists public.documents (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deal_id      uuid not null references public.deals(id) on delete cascade,
  file_name    text not null check (char_length(file_name) between 1 and 255),
  mime_type    text not null default 'application/octet-stream',
  size_bytes   bigint not null check (size_bytes between 0 and 52428800),
  storage_path text not null,
  created_at   timestamptz not null default now()
);
create index if not exists documents_idx on public.documents(deal_id, created_at desc);

-- ---------- activity feed ----------
create table if not exists public.activity (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  message    text not null check (char_length(message) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists activity_idx on public.activity(owner, created_at desc);

-- ---------- exports: the free-presentation rule is enforced here ----------
create table if not exists public.exports (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  property_key text not null check (char_length(property_key) between 1 and 200),
  kind         text not null check (kind in ('presentation_pdf','print','post','flyer','website','reel')),
  created_at   timestamptz not null default now()
);
create index if not exists exports_owner_idx on public.exports(owner, property_key);

-- An account may export for ONE property free. Paid plans are unlimited.
create or replace function public.can_export(p_key text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.subscriptions s
                 where s.owner = auth.uid() and s.plan <> 'free' and s.status in ('active','trialing'))
      or not exists (select 1 from public.exports e
                     where e.owner = auth.uid() and e.property_key <> p_key);
$$;

-- ---------- contract reads (rate limiting for the AI reader) ----------
create table if not exists public.contract_reads (
  id         bigint generated always as identity primary key,
  owner      uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists contract_reads_idx on public.contract_reads(owner, created_at desc);

-- ---------- waitlist (public marketing form; insert only) ----------
create table if not exists public.waitlist (
  id         bigint generated always as identity primary key,
  email      text not null unique check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  source     text not null default 'website' check (char_length(source) <= 60),
  created_at timestamptz not null default now()
);

-- ---------- updated_at triggers ----------
do $$ declare t text; begin
  foreach t in array array['profiles','presentations','listings','deals','subscriptions'] loop
    execute format('drop trigger if exists trg_%1$s_updated on public.%1$s', t);
    execute format('create trigger trg_%1$s_updated before update on public.%1$s for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------- Row Level Security ----------
alter table public.profiles       enable row level security;
alter table public.subscriptions  enable row level security;
alter table public.presentations  enable row level security;
alter table public.comps          enable row level security;
alter table public.photos         enable row level security;
alter table public.listings       enable row level security;
alter table public.listing_tasks  enable row level security;
alter table public.showings       enable row level security;
alter table public.offers         enable row level security;
alter table public.deals          enable row level security;
alter table public.deal_tasks     enable row level security;
alter table public.documents      enable row level security;
alter table public.activity       enable row level security;
alter table public.exports        enable row level security;
alter table public.contract_reads enable row level security;
alter table public.waitlist       enable row level security;

-- profiles: read and update your own row (rows are created by the trigger)
drop policy if exists "profile read own" on public.profiles;
create policy "profile read own" on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists "profile update own" on public.profiles;
create policy "profile update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- subscriptions: read only (billing webhooks write with the service role)
drop policy if exists "subscription read own" on public.subscriptions;
create policy "subscription read own" on public.subscriptions for select to authenticated using (owner = auth.uid());

-- owner-scoped CRUD for the working tables
do $$ declare t text; begin
  foreach t in array array['presentations','comps','photos','listings','listing_tasks','showings','offers','deals','deal_tasks','documents','activity'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid())', t);
  end loop;
end $$;

-- children must point at a parent the same user owns
create or replace function public.owns_parent() returns trigger
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  if tg_table_name in ('comps','photos') then
    select exists(select 1 from presentations where id = new.presentation_id and owner = new.owner) into ok;
  elsif tg_table_name in ('listing_tasks','showings','offers') then
    select exists(select 1 from listings where id = new.listing_id and owner = new.owner) into ok;
  elsif tg_table_name in ('deal_tasks','documents') then
    select exists(select 1 from deals where id = new.deal_id and owner = new.owner) into ok;
  else ok := true; end if;
  if not ok then raise exception 'parent not found for this account' using errcode = '42501'; end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['comps','photos','listing_tasks','showings','offers','deal_tasks','documents'] loop
    execute format('drop trigger if exists trg_%1$s_parent on public.%1$s', t);
    execute format('create trigger trg_%1$s_parent before insert or update on public.%1$s for each row execute function public.owns_parent()', t);
  end loop;
end $$;

-- exports: read own; insert only when the free rule allows it; never update or delete
drop policy if exists "export read own" on public.exports;
create policy "export read own" on public.exports for select to authenticated using (owner = auth.uid());
drop policy if exists "export insert allowed" on public.exports;
create policy "export insert allowed" on public.exports for insert to authenticated
  with check (owner = auth.uid() and public.can_export(property_key));

-- contract_reads: read own count; inserts come from the server function
drop policy if exists "reads read own" on public.contract_reads;
create policy "reads read own" on public.contract_reads for select to authenticated using (owner = auth.uid());

-- waitlist: anyone may join; nobody can read it from the browser
drop policy if exists "waitlist join" on public.waitlist;
create policy "waitlist join" on public.waitlist for insert to anon, authenticated with check (true);

-- ---------- storage: private buckets, one folder per user ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 10485760, array['image/jpeg','image/png','image/webp']),
       ('documents', 'documents', false, 52428800, null)
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media own folder" on storage.objects;
create policy "media own folder" on storage.objects for all to authenticated
  using (bucket_id in ('media','documents') and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id in ('media','documents') and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- grants ----------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant insert on public.waitlist to anon;
revoke update, delete on public.exports from authenticated;
revoke insert, update, delete on public.subscriptions from authenticated;
revoke insert, update, delete on public.contract_reads from authenticated;
grant execute on function public.can_export(text) to authenticated;
