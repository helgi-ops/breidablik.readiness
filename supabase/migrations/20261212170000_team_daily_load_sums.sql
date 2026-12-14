-- Season load per day for one team, summed in the database.
--
-- Finding today's block (resolveCurrentBlock → loadSeasonBlockInputs) needs the team's load per week and per match
-- day. It read every GPS row of the season for that: 4–5 pages of 1,000 rows, each page scanning from the season's
-- start again, for the player's Today and the send routes. One scan here returns one row per training day.
--
-- No new data and no new access: SECURITY INVOKER, and only the server role may call it.
create or replace function public.team_daily_load_sums(p_team_id uuid, p_from date, p_to date)
returns table (date date, load_sum numeric, load_n integer, has_ima boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select d.date,
         coalesce(sum(d.player_load) filter (where d.player_load > 0), 0),
         (count(*) filter (where d.player_load > 0))::integer,
         bool_or(d.ima_accel is not null or d.accelerations is not null)
  from public.player_external_load_daily d
  where d.team_id = p_team_id and d.date >= p_from and d.date <= p_to
  group by d.date
  order by d.date
$$;

revoke all on function public.team_daily_load_sums(uuid, date, date) from public, anon, authenticated;
grant execute on function public.team_daily_load_sums(uuid, date, date) to service_role;

comment on function public.team_daily_load_sums(uuid, date, date) is
  'Team GPS load per day (sum and count of player_load > 0, and whether any row has accel counts). Read by loadSeasonBlockInputs.';
