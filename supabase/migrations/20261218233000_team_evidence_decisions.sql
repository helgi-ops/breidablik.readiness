-- Roadmap 2027 item 9 (2026-12-18): the club's own evidence. A finding ("at our club, low-and-slow jumpers improved
-- more on max strength than on explosive") is computed on every read and is never a rule. A coach can accept it as
-- "our finding" or reject it, always with a reason; each decision is one row (the newest per finding wins), so the
-- history is kept. Nothing in the plans reads this table.
-- Service role only: RLS on, no policies (the coach reaches it through /api/coach/club-evidence).

create table if not exists public.team_evidence_decisions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  finding_key text not null check (char_length(finding_key) between 3 and 120),
  decision text not null check (decision in ('accepted', 'rejected')),
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  -- The finding as the coach saw it (text + counts), so the log reads the same later.
  snapshot jsonb not null,
  decided_by uuid not null,
  decided_at timestamptz not null default now()
);
create index if not exists team_evidence_decisions_team_idx on public.team_evidence_decisions (team_id, decided_at desc);
alter table public.team_evidence_decisions enable row level security;
