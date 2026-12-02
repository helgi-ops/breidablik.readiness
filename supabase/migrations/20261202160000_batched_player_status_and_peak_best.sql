-- Coach Today was firing one request per player for each of two status RPCs (22 + 22 at once). On the
-- small instance that burst filled PostgREST's connection pool, so every other request on the page queued
-- (statement timeouts, "Thread killed by timeout manager", 30 s waits on player routes).
--
-- 1. Batched wrappers: the same per-player function, called once per id inside one request. Returns
--    { "<player_id>": <the function's own jsonb> }. SECURITY INVOKER, and the ids are first filtered
--    through `players` under the caller's RLS, so a coach only gets players they can already read.
-- 2. v_player_load_peak_best: best value per player / metric / window from player_load_peak_period.
--    The Critical Speed fit only needs the max per window, but read all ~22k rows in 22 serial pages.
--    security_invoker keeps the table's RLS.

create or replace function public.get_indoor_load_status_many(p_player_ids uuid[])
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(jsonb_object_agg(p.id::text, public.get_indoor_load_status(p.id)), '{}'::jsonb)
  from public.players p
  where p.id = any(p_player_ids);
$$;

create or replace function public.get_mcburnie_decel_status_many(p_player_ids uuid[])
returns jsonb
language sql
volatile
security invoker
set search_path = public
as $$
  select coalesce(jsonb_object_agg(p.id::text, public.get_mcburnie_decel_status(p.id)), '{}'::jsonb)
  from public.players p
  where p.id = any(p_player_ids);
$$;

revoke all on function public.get_indoor_load_status_many(uuid[]) from public, anon;
revoke all on function public.get_mcburnie_decel_status_many(uuid[]) from public, anon;
grant execute on function public.get_indoor_load_status_many(uuid[]) to authenticated, service_role;
grant execute on function public.get_mcburnie_decel_status_many(uuid[]) to authenticated, service_role;

create or replace view public.v_player_load_peak_best
with (security_invoker = true) as
select team_id, player_id, metric, window_min, max(value) as value
from public.player_load_peak_period
where value is not null and window_min is not null
group by team_id, player_id, metric, window_min;

revoke all on public.v_player_load_peak_best from anon;
grant select on public.v_player_load_peak_best to authenticated, service_role;
