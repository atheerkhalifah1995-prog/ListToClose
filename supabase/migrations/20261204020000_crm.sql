-- =====================================================================
-- ShahiTop CRM: admins, first-party analytics, email templates and log,
-- payments, CRM contacts and notes, and admin-only reporting functions.
-- Every admin read goes through SECURITY DEFINER functions that check
-- public.is_admin(); the browser never gets direct access to other users' rows.
-- =====================================================================

-- ---------- admins ----------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to authenticated;

-- ---------- profile additions ----------
alter table public.profiles add column if not exists acquisition jsonb;
alter table public.profiles add column if not exists marketing_opt_out boolean not null default false;

-- ---------- plan prices (for MRR) ----------
create table if not exists public.plan_prices (
  plan          plan_tier primary key,
  monthly_cents integer not null check (monthly_cents >= 0)
);
insert into public.plan_prices values ('free',0),('solo',3900),('team',9900) on conflict (plan) do nothing;
alter table public.plan_prices enable row level security;

-- ---------- first-party analytics ----------
create table if not exists public.page_views (
  id           bigint generated always as identity primary key,
  kind         text not null default 'view' check (kind in ('view','cta','signup_start','signup')),
  visitor_id   text not null check (char_length(visitor_id) between 8 and 64),
  session_id   text check (char_length(session_id) <= 64),
  user_id      uuid references auth.users(id) on delete set null,
  path         text not null check (char_length(path) <= 300),
  title        text check (char_length(title) <= 200),
  referrer     text check (char_length(referrer) <= 500),
  ref_domain   text check (char_length(ref_domain) <= 120),
  utm_source   text check (char_length(utm_source) <= 120),
  utm_medium   text check (char_length(utm_medium) <= 120),
  utm_campaign text check (char_length(utm_campaign) <= 120),
  utm_term     text check (char_length(utm_term) <= 120),
  utm_content  text check (char_length(utm_content) <= 120),
  label        text check (char_length(label) <= 120),
  device       text check (char_length(device) <= 20),
  lang         text check (char_length(lang) <= 20),
  created_at   timestamptz not null default now()
);
create index if not exists page_views_time_idx on public.page_views(created_at desc);
create index if not exists page_views_visitor_idx on public.page_views(visitor_id, created_at);
create index if not exists page_views_user_idx on public.page_views(user_id, created_at desc);
alter table public.page_views enable row level security;
drop policy if exists "track insert" on public.page_views;
create policy "track insert" on public.page_views for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());

-- ---------- CRM contacts and notes ----------
create table if not exists public.crm_contacts (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  stage      text not null default 'new' check (stage in ('new','active','trial','customer','at_risk','churned','lead')),
  tags       text[] not null default '{}',
  updated_at timestamptz not null default now()
);
create table if not exists public.crm_notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  author     uuid references auth.users(id) on delete set null,
  body       text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists crm_notes_user_idx on public.crm_notes(user_id, created_at desc);
alter table public.crm_contacts enable row level security;
alter table public.crm_notes enable row level security;

-- ---------- email ----------
create table if not exists public.email_templates (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 120),
  category   text not null default 'marketing' check (category in ('marketing','onboarding','product','billing','transactional')),
  subject    text not null check (char_length(subject) between 1 and 200),
  body       text not null check (char_length(body) between 1 and 20000),
  updated_at timestamptz not null default now()
);
create table if not exists public.email_campaigns (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  subject     text not null,
  template_id uuid references public.email_templates(id) on delete set null,
  segment     text not null,
  recipients  integer not null default 0,
  sent        integer not null default 0,
  failed      integer not null default 0,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create table if not exists public.email_log (
  id          bigint generated always as identity primary key,
  campaign_id uuid references public.email_campaigns(id) on delete set null,
  user_id     uuid references auth.users(id) on delete set null,
  to_email    text not null,
  subject     text not null,
  status      text not null check (status in ('sent','failed','skipped')),
  provider_id text,
  error       text,
  created_at  timestamptz not null default now()
);
create index if not exists email_log_time_idx on public.email_log(created_at desc);
create index if not exists email_log_user_idx on public.email_log(user_id, created_at desc);
alter table public.email_templates enable row level security;
alter table public.email_campaigns enable row level security;
alter table public.email_log enable row level security;
drop policy if exists "admin templates" on public.email_templates;
create policy "admin templates" on public.email_templates for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- payments (written by the Stripe webhook with the service role) ----------
create table if not exists public.payments (
  id           text primary key,
  user_id      uuid references auth.users(id) on delete set null,
  email        text,
  amount_cents integer not null,
  currency     text not null default 'usd',
  status       text not null,
  description  text,
  created_at   timestamptz not null default now()
);
create index if not exists payments_time_idx on public.payments(created_at desc);
alter table public.payments enable row level security;

-- ---------- grants ----------
grant insert on public.page_views to anon, authenticated;
grant select, insert, update, delete on public.email_templates to authenticated;
revoke all on public.admins, public.crm_contacts, public.crm_notes, public.email_campaigns, public.email_log, public.payments, public.plan_prices from anon, authenticated;

-- =====================================================================
-- Admin reporting functions
-- =====================================================================
create or replace function public.admin_guard() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
end $$;

-- Overview: KPIs, daily series, funnel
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
    'mrr_cents', (select coalesce(sum(pp.monthly_cents),0) from subscriptions s join plan_prices pp on pp.plan = s.plan where s.status in ('active','trialing')),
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
        'exported',     (select count(distinct e.owner) from exports e join profiles f on f.id = e.owner where f.created_at >= since),
        'deal',         (select count(distinct d.owner) from deals d join profiles f on f.id = d.owner where f.created_at >= since),
        'paid',         (select count(*) from subscriptions s join profiles f on f.id = s.owner where f.created_at >= since and s.plan <> 'free')),
    'usage', jsonb_build_object(
        'presentations', (select count(*) from presentations where created_at >= since),
        'deals',         (select count(*) from deals where created_at >= since),
        'exports',       (select count(*) from exports where created_at >= since),
        'contract_reads',(select count(*) from contract_reads where created_at >= since))
  ) into r;
  return r;
end $$;

-- Marketing: pages, sources, campaigns, devices
create or replace function public.admin_marketing(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365))); r jsonb;
begin
  perform public.admin_guard();
  with pv as (select * from page_views where created_at >= since),
  first_touch as (select distinct on (visitor_id) visitor_id,
      coalesce(nullif(utm_source,''), nullif(ref_domain,''), 'Direct') as source, utm_medium, utm_campaign
    from pv where kind = 'view' order by visitor_id, created_at),
  conv as (select distinct visitor_id from pv where kind = 'signup')
  select jsonb_build_object(
    'pages', (select coalesce(jsonb_agg(x order by x->>'views' desc), '[]') from (
        select jsonb_build_object('path', path, 'views', count(*), 'visitors', count(distinct visitor_id)) x
        from pv where kind='view' group by path order by count(*) desc limit 25) t),
    'sources', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('source', f.source, 'visitors', count(*), 'signups', count(c.visitor_id)) x
        from first_touch f left join conv c using (visitor_id) group by f.source order by count(*) desc limit 25) t),
    'campaigns', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('campaign', f.utm_campaign, 'source', f.source, 'medium', f.utm_medium, 'visitors', count(*), 'signups', count(c.visitor_id)) x
        from first_touch f left join conv c using (visitor_id) where f.utm_campaign is not null
        group by f.utm_campaign, f.source, f.utm_medium order by count(*) desc limit 25) t),
    'devices', (select coalesce(jsonb_object_agg(coalesce(device,'unknown'), n), '{}') from (
        select device, count(distinct visitor_id) n from pv where kind='view' group by device) t),
    'ctas', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('label', label, 'path', path, 'clicks', count(*)) x
        from pv where kind='cta' group by label, path order by count(*) desc limit 15) t),
    'recent', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('at', created_at, 'path', path, 'source', coalesce(utm_source, ref_domain, 'Direct'), 'device', device, 'kind', kind, 'label', label) x
        from pv order by created_at desc limit 40) t)
  ) into r;
  return r;
end $$;

-- Customer list
create or replace function public.admin_customers(p_search text default '', p_plan text default '', p_stage text default '') returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.admin_guard();
  select coalesce(jsonb_agg(x order by (x->>'created_at') desc), '[]') into r from (
    select jsonb_build_object(
      'id', p.id, 'email', p.email, 'name', p.full_name, 'brokerage', p.brokerage, 'phone', p.phone,
      'created_at', p.created_at, 'plan', s.plan, 'status', s.status, 'opt_out', p.marketing_opt_out,
      'stage', coalesce(c.stage, 'new'), 'tags', coalesce(c.tags, '{}'),
      'source', coalesce(p.acquisition->>'utm_source', p.acquisition->>'ref_domain', case when p.acquisition is null then null else 'Direct' end),
      'campaign', p.acquisition->>'utm_campaign',
      'last_seen', (select max(created_at) from page_views v where v.user_id = p.id),
      'presentations', (select count(*) from presentations x where x.owner = p.id),
      'deals', (select count(*) from deals x where x.owner = p.id),
      'exports', (select count(*) from exports x where x.owner = p.id)) x
    from profiles p
    left join subscriptions s on s.owner = p.id
    left join crm_contacts c on c.user_id = p.id
    where (p_search = '' or p.email ilike '%'||p_search||'%' or p.full_name ilike '%'||p_search||'%' or p.brokerage ilike '%'||p_search||'%')
      and (p_plan = '' or s.plan::text = p_plan)
      and (p_stage = '' or coalesce(c.stage,'new') = p_stage)
    limit 2000) t;
  return r;
end $$;

-- One customer, everything about them
create or replace function public.admin_customer(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.admin_guard();
  select jsonb_build_object(
    'profile', to_jsonb(p) - 'net_defaults',
    'subscription', (select to_jsonb(s) from subscriptions s where s.owner = p.id),
    'contact', (select to_jsonb(c) from crm_contacts c where c.user_id = p.id),
    'counts', jsonb_build_object(
       'presentations', (select count(*) from presentations x where x.owner = p.id),
       'listings', (select count(*) from listings x where x.owner = p.id),
       'deals', (select count(*) from deals x where x.owner = p.id),
       'exports', (select count(*) from exports x where x.owner = p.id),
       'contract_reads', (select count(*) from contract_reads x where x.owner = p.id),
       'views', (select count(*) from page_views x where x.user_id = p.id)),
    'activity', (select coalesce(jsonb_agg(jsonb_build_object('at', a.created_at, 'message', a.message) order by a.created_at desc), '[]')
                 from (select * from activity a where a.owner = p.id order by created_at desc limit 30) a),
    'views', (select coalesce(jsonb_agg(jsonb_build_object('at', v.created_at, 'path', v.path, 'kind', v.kind) order by v.created_at desc), '[]')
              from (select * from page_views v where v.user_id = p.id order by created_at desc limit 30) v),
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'at', n.created_at, 'body', n.body) order by n.created_at desc), '[]') from crm_notes n where n.user_id = p.id),
    'emails', (select coalesce(jsonb_agg(jsonb_build_object('at', e.created_at, 'subject', e.subject, 'status', e.status) order by e.created_at desc), '[]')
               from (select * from email_log e where e.user_id = p.id order by created_at desc limit 30) e),
    'payments', (select coalesce(jsonb_agg(to_jsonb(y) order by y.created_at desc), '[]') from payments y where y.user_id = p.id)
  ) into r from profiles p where p.id = p_user;
  return r;
end $$;

create or replace function public.admin_save_contact(p_user uuid, p_stage text, p_tags text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard();
  insert into crm_contacts (user_id, stage, tags, updated_at) values (p_user, p_stage, coalesce(p_tags,'{}'), now())
  on conflict (user_id) do update set stage = excluded.stage, tags = excluded.tags, updated_at = now();
end $$;

create or replace function public.admin_add_note(p_user uuid, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare nid uuid;
begin
  perform public.admin_guard();
  insert into crm_notes (user_id, author, body) values (p_user, auth.uid(), p_body) returning id into nid;
  return nid;
end $$;

create or replace function public.admin_delete_note(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin perform public.admin_guard(); delete from crm_notes where id = p_id; end $$;

create or replace function public.admin_set_plan(p_user uuid, p_plan text, p_status text default 'active') returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard();
  insert into subscriptions (owner, plan, status) values (p_user, p_plan::plan_tier, p_status)
  on conflict (owner) do update set plan = excluded.plan, status = excluded.status, updated_at = now();
  insert into crm_notes (user_id, author, body) values (p_user, auth.uid(), 'Plan changed to '||p_plan||' ('||p_status||') by admin');
end $$;

-- Subscriptions, payments, waitlist, email history
create or replace function public.admin_billing() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.admin_guard();
  select jsonb_build_object(
    'subscriptions', (select coalesce(jsonb_agg(jsonb_build_object('user_id', s.owner, 'email', p.email, 'name', p.full_name, 'plan', s.plan, 'status', s.status,
        'period_end', s.current_period_end, 'updated_at', s.updated_at, 'mrr_cents', case when s.status in ('active','trialing') then pp.monthly_cents else 0 end) order by s.updated_at desc), '[]')
        from subscriptions s join profiles p on p.id = s.owner join plan_prices pp on pp.plan = s.plan where s.plan <> 'free' or s.status <> 'active'),
    'plans', (select jsonb_object_agg(plan, n) from (select plan, count(*) n from subscriptions group by plan) t),
    'payments', (select coalesce(jsonb_agg(to_jsonb(y) order by y.created_at desc), '[]') from (select * from payments order by created_at desc limit 200) y),
    'waitlist', (select coalesce(jsonb_agg(to_jsonb(w) order by w.created_at desc), '[]') from waitlist w)
  ) into r;
  return r;
end $$;

create or replace function public.admin_email_history() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.admin_guard();
  select jsonb_build_object(
    'campaigns', (select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at desc), '[]') from (select * from email_campaigns order by created_at desc limit 100) c),
    'log', (select coalesce(jsonb_agg(to_jsonb(l) order by l.created_at desc), '[]') from (select * from email_log order by created_at desc limit 200) l)
  ) into r;
  return r;
end $$;

-- Who a segment reaches (also used by the send-email function)
create or replace function public.admin_segment(p_segment text) returns table(user_id uuid, email text, full_name text, brokerage text, plan text)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is not null then perform public.admin_guard(); end if;
  return query
  select p.id, p.email, p.full_name, p.brokerage, s.plan::text
  from profiles p left join subscriptions s on s.owner = p.id
  where not p.marketing_opt_out and p.email <> '' and (
       p_segment = 'all'
    or (p_segment = 'free' and coalesce(s.plan::text,'free') = 'free')
    or (p_segment = 'paid' and s.plan <> 'free')
    or (p_segment = 'free_used' and coalesce(s.plan::text,'free') = 'free' and exists (select 1 from exports e where e.owner = p.id))
    or (p_segment = 'no_presentation' and not exists (select 1 from presentations x where x.owner = p.id))
    or (p_segment = 'no_deal' and not exists (select 1 from deals x where x.owner = p.id))
    or (p_segment = 'inactive_14' and coalesce((select max(created_at) from page_views v where v.user_id = p.id), p.created_at) < now() - interval '14 days')
    or (p_segment = 'new_7' and p.created_at >= now() - interval '7 days'));
end $$;

revoke all on function public.admin_overview(integer), public.admin_marketing(integer), public.admin_customers(text,text,text), public.admin_customer(uuid),
  public.admin_save_contact(uuid,text,text[]), public.admin_add_note(uuid,text), public.admin_delete_note(uuid), public.admin_set_plan(uuid,text,text),
  public.admin_billing(), public.admin_email_history(), public.admin_segment(text), public.admin_guard() from public, anon;
grant execute on function public.admin_overview(integer), public.admin_marketing(integer), public.admin_customers(text,text,text), public.admin_customer(uuid),
  public.admin_save_contact(uuid,text,text[]), public.admin_add_note(uuid,text), public.admin_delete_note(uuid), public.admin_set_plan(uuid,text,text),
  public.admin_billing(), public.admin_email_history(), public.admin_segment(text) to authenticated;
grant execute on function public.admin_segment(text) to service_role;

-- ---------- starter email templates ----------
insert into public.email_templates (name, category, subject, body)
select * from (values
 ('Welcome', 'onboarding', 'Welcome to ShahiTop, {{first_name}}',
  E'Hi {{first_name}},\n\nThanks for joining ShahiTop. Two things to try first:\n\n1. Drop a signed purchase contract on the Home screen. Every deadline is scheduled for you.\n2. Build your free listing presentation from a few house photos and your comps.\n\nOpen ShahiTop: {{app_url}}\n\nReply to this email if anything is unclear.\n\nAtheer\nShahiTop'),
 ('Finish your free presentation', 'onboarding', 'Your free listing presentation is waiting',
  E'Hi {{first_name}},\n\nYou have not built your free listing presentation yet. It takes about ten minutes: add the address, a few photos and your comps, and ShahiTop prices the home, builds the seller net sheet and exports a branded PDF.\n\nStart it here: {{app_url}}\n\nAtheer\nShahiTop'),
 ('Solo is open', 'billing', 'Solo is open: unlimited presentations for $39/month',
  E'Hi {{first_name}},\n\nYou used your free presentation. Solo gives you unlimited presentations and marketing kits, AI contract reading and every deal tool for $39 a month.\n\nUpgrade here: {{app_url}}\n\nAtheer\nShahiTop'),
 ('We miss you', 'marketing', 'Anything we can help with, {{first_name}}?',
  E'Hi {{first_name}},\n\nIt has been a while since you opened ShahiTop. If something got in the way, reply and tell me. I read every reply.\n\nYour workspace: {{app_url}}\n\nAtheer\nShahiTop')
) v(name, category, subject, body)
where not exists (select 1 from public.email_templates);

-- ---------- admin invites: an invited email becomes admin on sign-up ----------
create table if not exists public.admin_invites (email text primary key check (email = lower(email)));
alter table public.admin_invites enable row level security;
revoke all on public.admin_invites from anon, authenticated;
create or replace function public.claim_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.admin_invites where email = lower(new.email)) then
    insert into public.admins (user_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists trg_claim_admin on public.profiles;
create trigger trg_claim_admin after insert on public.profiles for each row execute function public.claim_admin();
-- To invite an admin (run in the SQL editor):
--   insert into public.admin_invites values (lower('you@example.com')) on conflict do nothing;
--   insert into public.admins select u.id from auth.users u join public.admin_invites i on lower(u.email) = i.email on conflict do nothing;

notify pgrst, 'reload schema';
