-- Roadmap 2027 item 6 (2026-12-18): read-only connector for the team's own AI (MCP at /api/mcp).
-- A coach creates a read key for one team; only its SHA-256 hash is stored. Keys expire, can be revoked, and stop
-- working when their creator no longer coaches the team. Player names go out only when the team switches them on
-- (default off: a stable code per player instead). Every key use and every change is logged.
-- Service role only: RLS on, no policies (the coach reaches these through /api/coach/ai-connector).

create table if not exists public.team_ai_tokens (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  created_by uuid not null,
  label text not null check (char_length(label) between 1 and 60),
  token_hash text not null unique,
  token_hint text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_used_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid
);
create index if not exists team_ai_tokens_team_idx on public.team_ai_tokens (team_id, created_at desc);
alter table public.team_ai_tokens enable row level security;

create table if not exists public.team_ai_connector (
  team_id uuid primary key references public.teams(id) on delete cascade,
  share_names boolean not null default false,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table public.team_ai_connector enable row level security;

create table if not exists public.team_ai_audit (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  token_id uuid references public.team_ai_tokens(id) on delete set null,
  actor uuid,
  action text not null,
  ok boolean not null default true,
  at timestamptz not null default now()
);
create index if not exists team_ai_audit_team_idx on public.team_ai_audit (team_id, at desc);
alter table public.team_ai_audit enable row level security;
