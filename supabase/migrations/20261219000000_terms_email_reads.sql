-- 2026-12-19. Run once in the SQL editor, after the earlier migrations. Safe to run twice.
-- The app works before this runs; it then stores a stand-in value for unknown terms and marks them in extraction.unset.

-- 1. Contract terms may be unknown. An unknown term is stored as empty, never as a default.
alter table public.deals alter column effective_date drop not null;
alter table public.deals alter column closing_date   drop not null;
alter table public.deals alter column option_days    drop not null;
alter table public.deals alter column option_days    drop default;
alter table public.deals alter column financing_days drop not null;
alter table public.deals alter column financing_days drop default;
alter table public.deals alter column survey_days    drop not null;
alter table public.deals alter column survey_days    drop default;

-- 2. The profile email is not editable by its owner. It is always copied from the sign-in record.
create or replace function public.profile_email_from_auth() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.email := coalesce((select u.email from auth.users u where u.id = new.id), old.email);
  return new;
end $$;
drop trigger if exists profile_email_from_auth on public.profiles;
create trigger profile_email_from_auth before update on public.profiles
  for each row execute function public.profile_email_from_auth();

create or replace function public.sync_profile_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end $$;
drop trigger if exists sync_profile_email on auth.users;
create trigger sync_profile_email after update of email on auth.users
  for each row execute function public.sync_profile_email();

-- 3. AI reads are claimed before the AI is called, in one step that refuses once the daily limit is reached.
--    Failed reads count too, because the claim is made first. Called only by the read-contract server function.
create or replace function public.claim_contract_read(p_owner uuid, p_limit int) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtext('contract_reads:' || p_owner::text));
  select count(*) into n from public.contract_reads where owner = p_owner and created_at > now() - interval '24 hours';
  if n >= p_limit then return false; end if;
  insert into public.contract_reads (owner) values (p_owner);
  return true;
end $$;
revoke all on function public.claim_contract_read(uuid, int) from public, anon, authenticated;

-- 4. Free exports belong to a saved presentation. The key is worked out here, never sent by the browser.
--    An export is reserved before the file is made and confirmed once delivered; a reservation that is never
--    confirmed stops counting after 10 minutes.
alter table public.exports add column if not exists presentation_id uuid references public.presentations(id) on delete set null;
alter table public.exports add column if not exists status text not null default 'delivered';
do $$ begin
  alter table public.exports add constraint exports_status_chk check (status in ('reserved','delivered'));
exception when duplicate_object then null; end $$;

create or replace function public.reserve_export(p_presentation uuid, p_kind text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_addr text; v_id uuid; v_paid boolean;
begin
  select trim(regexp_replace(lower(concat_ws(', ', nullif(address,''), nullif(city,''))), '[^a-z0-9]+', ' ', 'g'))
    into v_addr from public.presentations where id = p_presentation and owner = auth.uid();
  if v_addr is null then raise exception 'presentation_not_found'; end if;
  perform pg_advisory_xact_lock(hashtext('exports:' || auth.uid()::text));
  v_paid := exists (select 1 from public.subscriptions s where s.owner = auth.uid() and s.plan <> 'free' and s.status in ('active','trialing'));
  if not v_paid and exists (
       select 1 from public.exports e
       where e.owner = auth.uid()
         and (e.status = 'delivered' or e.created_at > now() - interval '10 minutes')
         and e.presentation_id is distinct from p_presentation
         and not (e.presentation_id is null and e.property_key = v_addr)) then
    raise exception 'free_export_used';
  end if;
  insert into public.exports (owner, property_key, kind, presentation_id, status)
    values (auth.uid(), 'pres:' || p_presentation::text, p_kind, p_presentation, 'reserved') returning id into v_id;
  return v_id;
end $$;
create or replace function public.confirm_export(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.exports set status = 'delivered' where id = p_id and owner = auth.uid();
$$;
create or replace function public.release_export(p_id uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.exports where id = p_id and owner = auth.uid() and status = 'reserved';
$$;
revoke all on function public.reserve_export(uuid, text), public.confirm_export(uuid), public.release_export(uuid) from public, anon;
grant execute on function public.reserve_export(uuid, text), public.confirm_export(uuid), public.release_export(uuid) to authenticated;
-- the browser can no longer write export rows directly
drop policy if exists "export insert allowed" on public.exports;

-- 5. Waitlist unsubscribe is kept, so a waitlist address that unsubscribed is never mailed again.
alter table public.waitlist add column if not exists unsubscribed_at timestamptz;

-- 6. Admin numbers: revenue only from plans paid through Stripe; an export counts once the file was delivered.
create or replace function public.admin_overview(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365))); r jsonb;
begin
  perform public.admin_guard();
  with pv as (select * from page_views where created_at >= since),
  days as (select generate_series(date_trunc('day', since), date_trunc('day', now()), interval '1 day')::date d),
  signups as (select created_at from profiles where created_at >= since)
  select jsonb_build_object(
    'visitors',  (select count(distinct visitor_id) from pv where kind = 'view'),
    'views',     (select count(*) from pv where kind = 'view'),
    'signups',   (select count(*) from signups),
    'users',     (select count(*) from profiles),
    'paying',    (select count(*) from subscriptions where plan <> 'free' and status in ('active','trialing')),
    -- monthly revenue counts only plans paid through Stripe; a plan granted by hand is not revenue
    'mrr_cents', (select coalesce(sum(pp.monthly_cents),0) from subscriptions s join plan_prices pp on pp.plan = s.plan where s.status in ('active','trialing') and s.provider_customer is not null),
    'revenue_cents', (select coalesce(sum(amount_cents),0) from payments where status = 'succeeded' and created_at >= since),
    'waitlist',  (select count(*) from waitlist),
    'series', (select coalesce(jsonb_agg(jsonb_build_object('d', d,
        'visitors', (select count(distinct visitor_id) from pv where kind='view' and created_at::date = d),
        'views',    (select count(*) from pv where kind='view' and created_at::date = d),
        'signups',  (select count(*) from signups where created_at::date = d)) order by d), '[]') from days),
    'funnel', jsonb_build_object(
        'visitors',     (select count(distinct visitor_id) from pv),
        'signups',      (select count(*) from signups),
        'presentation', (select count(distinct p.owner) from presentations p join profiles f on f.id = p.owner where f.created_at >= since),
        'exported',     (select count(distinct e.owner) from exports e join profiles f on f.id = e.owner where f.created_at >= since and e.status = 'delivered'),
        'deal',         (select count(distinct d.owner) from deals d join profiles f on f.id = d.owner where f.created_at >= since),
        'paid',         (select count(*) from subscriptions s join profiles f on f.id = s.owner where f.created_at >= since and s.plan <> 'free')),
    'usage', jsonb_build_object(
        'presentations', (select count(*) from presentations where created_at >= since),
        'deals',         (select count(*) from deals where created_at >= since),
        'exports',       (select count(*) from exports where created_at >= since and status = 'delivered'),
        'contract_reads',(select count(*) from contract_reads where created_at >= since))
  ) into r;
  return r;
end $$;
