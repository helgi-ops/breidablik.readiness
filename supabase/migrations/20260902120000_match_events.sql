-- Wyscout SportsCode time-stamped events -> per-(match, subject) tactical event store.
-- The tactical feed for the physical x tactical Fusion overlay. Descriptive context only --
-- never touches the readiness colour, the load target, or the daily decision.
create table if not exists match_events (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams(id) on delete cascade,
  match_date date not null,
  opponent text,
  home boolean,
  source text not null default 'wyscout_sportscode',
  subject_type text not null,
  subject_code text not null,
  player_id uuid references players(id) on delete set null,
  start_s numeric not null,
  end_s numeric,
  labels text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists match_events_team_date_idx on match_events (team_id, match_date desc);
create index if not exists match_events_player_date_idx on match_events (player_id, match_date desc);
create index if not exists match_events_subject_idx on match_events (match_date, subject_type, subject_code);
alter table match_events enable row level security;
drop policy if exists match_events_read on match_events;
create policy match_events_read on match_events for select using (
  team_id in (
    select p.team_id from profiles p where p.id = auth.uid()
    union
    select ct.team_id from coach_teams ct where ct.coach_id = auth.uid()
  )
);
