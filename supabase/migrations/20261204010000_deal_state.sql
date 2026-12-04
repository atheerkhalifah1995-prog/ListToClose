-- Contract state for each deal (two-letter code, OT = other state). Drives the deadline timeline.
alter table public.deals add column if not exists state text not null default 'TX';
do $$ begin
  alter table public.deals add constraint deals_state_chk check (state ~ '^[A-Z]{2}$');
exception when duplicate_object then null; end $$;
