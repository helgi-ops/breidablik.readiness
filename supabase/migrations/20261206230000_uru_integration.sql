-- URU (coach.uru.zone) velocity integration, 2026-12-06.
-- URU's private coach API is read-only and server-to-server: a coach API key (Bearer uru_ck_…), a roster of the clients
-- who chose to share with the coach, and their workout sessions with sets (weight kg, mean concentric speed m/s).
-- The key is stored encrypted (same AES-256-GCM helper as VALD); service role only (RLS on, no policies).

create table if not exists public.uru_settings (
  team_id uuid primary key references public.teams(id) on delete cascade,
  encrypted_api_key text not null,
  key_hint text,
  coach_name text,
  sync_enabled boolean not null default true,
  last_test_at timestamptz,
  last_sync_at timestamptz,
  last_sync_summary jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.uru_settings enable row level security;

-- One row per URU client (link_id) the coach's roster has shown. micropulse_player_id null = not matched yet.
-- consent_active false = the client left the roster (sharing turned off): no more syncing, their URU sets are removed.
create table if not exists public.uru_client_map (
  link_id text primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  micropulse_player_id uuid references public.players(id) on delete set null,
  uru_name text,
  match_method text not null default 'none',
  confidence numeric not null default 0,
  consent_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.uru_client_map enable row level security;
create index if not exists uru_client_map_team_idx on public.uru_client_map (team_id);
create index if not exists uru_client_map_player_idx on public.uru_client_map (micropulse_player_id);

-- URU sets go into the same velocity table as GymAware so every reader (suggested weight, load–velocity profile,
-- VBT panels) uses them; `source` says where a set came from. gymaware_set_id holds "uru:<session>:<exercise>:<set>".
alter table public.gymaware_vbt_sessions add column if not exists source text not null default 'gymaware';
create index if not exists gymaware_vbt_sessions_source_athlete_idx on public.gymaware_vbt_sessions (source, gymaware_athlete_id);
