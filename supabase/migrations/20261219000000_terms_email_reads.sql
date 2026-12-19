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
