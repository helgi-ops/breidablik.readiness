-- The coach's yes / no on a drill the rules suggest for the week (roadmap item 3, 2026-12-18).
-- When players would still be under half a match of high-speed running before the match, the week view suggests a
-- measured running drill for MD-3 / MD-2. Nothing is added by itself: the coach says yes (opens it in Build Session)
-- or no, with a reason — the audit trail CLAUDE.md asks for on every override. Service role only (RLS on, no policies):
-- the coach API (requireCoachAccessForTeam) reads and writes it, filtered to the coach's team.
create table if not exists public.drill_suggestion_decisions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  week_start date not null,
  day date not null,
  drill_id uuid references public.drill_library(id) on delete set null,
  drill_name text,
  decision text not null check (decision in ('accepted', 'declined')),
  reason text,
  sets integer,
  minutes numeric,
  gap numeric,
  players_under integer,
  created_by uuid,
  created_at timestamptz not null default now(),
  constraint drill_suggestion_decline_reason check (decision <> 'declined' or length(btrim(coalesce(reason, ''))) > 0)
);
alter table public.drill_suggestion_decisions enable row level security;
create index if not exists drill_suggestion_decisions_team_week_idx on public.drill_suggestion_decisions (team_id, week_start);
