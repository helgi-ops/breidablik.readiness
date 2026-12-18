-- Roadmap 2027 item 10 (2026-12-18): the shared drill library between clubs. A club's drills (form + measured dose
-- only, never names, pictures, the club or players) go into the pool only while `sharing` is true. Only a MicroPulse
-- admin switches it, after the club's written consent; the terms version and the consent date are kept, and every
-- change is a row in the log. The pool is computed on each read (nothing is copied), so switching off removes the
-- club's drills at once.
-- Service role only: RLS on, no policies (coach read via /api/coach/drill-pool, admin write via /api/admin/drill-share).

create table if not exists public.drill_share_consent (
  team_id uuid primary key references public.teams(id) on delete cascade,
  sharing boolean not null default false,
  terms_version text,
  consent_date date,
  consent_note text check (consent_note is null or char_length(consent_note) <= 500),
  set_by uuid not null,
  set_at timestamptz not null default now(),
  check (not sharing or (terms_version is not null and consent_date is not null))
);
alter table public.drill_share_consent enable row level security;

create table if not exists public.drill_share_consent_log (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  sharing boolean not null,
  terms_version text,
  consent_date date,
  consent_note text,
  set_by uuid not null,
  set_at timestamptz not null default now()
);
create index if not exists drill_share_consent_log_team_idx on public.drill_share_consent_log (team_id, set_at desc);
alter table public.drill_share_consent_log enable row level security;

-- Defence in depth: the browser roles get nothing on either table.
revoke all on public.drill_share_consent, public.drill_share_consent_log from anon, authenticated;
