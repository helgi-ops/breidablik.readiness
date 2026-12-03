-- Demo – Full (checkin) (de300001…): make the team usable for a micro-cycle / in-season
-- periodisation exercise with BOTH 1-game and 2-game weeks.
--
--   1. Fixtures: score the 4 Nov match and add an in-season block that alternates
--      2-game week (Wed 4 + Sun 8 Nov) → 1-game week (Sat 14) → 2-game week (Wed 18 +
--      Sun 22) → 1-game week (Sat 28). The Sun 8 Nov match lands on the course weekend so
--      Today shows MD-1 / MD live.
--   2. Training load 30 Oct → 7 Nov: the demo load is a date-shifted copy of real
--      Breiðablik data, which ends 24 Oct, so for each player + date we CLONE one of that
--      player's own historical rows that had the same MD tag (MD, MD+1, MD-1…MD-4) — keeps
--      the real per-player, per-MD-day distributions. Tag priority is MD → MD+1 → MD-x →
--      MD+2 so a congested week works: 2 days after a Wed match is MD-2 for the Sun match
--      (a session), not a rest day. MD+2 is a rest day (no row) only when no match is near.
--      Populates the whole Wed 4 → Sun 8 micro-cycle (MD-2, MD-1, MD, MD+1, MD-2, MD-1) so it
--      is "executed" on the course weekend.
--   3. Match minutes for the four played matches (11 starters, 3 subs) so MD+1 recovery /
--      substitute top-up logic has data. Readiness check-ins already roll daily (cron).
--
-- Descriptive demo data only — never writes readiness_entries.color. Applied live 2026-11-06.
-- Note: refresh_demo_football_teams() shifts load dates +g daily but collides with the
-- (player_id,date,source) PK on consecutive days and so is a no-op here — load stays
-- aligned to the fixed fixtures, which is what the demo needs.

-- 1) Fixtures ---------------------------------------------------------------------------
update match_schedule set goals_for = 2, goals_against = 2
 where team_id = 'de300001-0000-4000-8000-000000000001' and match_date = date '2026-11-04';

insert into match_schedule (id, team_id, match_date, kickoff_time, competition, opponent, is_home, goals_for, goals_against, is_friendly)
select md5('de300001:inseason:'||g.n)::uuid, 'de300001-0000-4000-8000-000000000001'::uuid,
       g.d, g.ko, 'Besta deildin', g.opp, g.home, null, null, false
from (values
  (1, date '2026-11-08', time '14:00', 'Sýni ÍF',      true ),  -- Sun  → 2-game week (Wed 4 + Sun 8)
  (2, date '2026-11-14', time '14:00', 'Prufu United', false),  -- Sat  → 1-game week
  (3, date '2026-11-18', time '19:15', 'Demo FC',      true ),  -- Wed  ┐ 2-game week
  (4, date '2026-11-22', time '14:00', 'Sýni ÍF',      false),  -- Sun  ┘
  (5, date '2026-11-28', time '14:00', 'Prufu United', true )   -- Sat  → 1-game week
) g(n, d, ko, opp, home)
on conflict (id) do nothing;

-- 2) MD-aware training load 30 Oct → 5 Nov --------------------------------------------
do $$
declare
  v_team uuid := 'de300001-0000-4000-8000-000000000001';
  v_cols text; d date; p record; v_tag text; v_next date; v_last date;
  v_src_date date; v_src_source text;
begin
  select string_agg(column_name, ', ') into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'player_external_load_daily'
    and is_generated = 'NEVER'
    and column_name not in ('player_id','team_id','date','created_at','updated_at','md_day_label');

  create temp table fx on commit drop as
    select match_date from match_schedule where team_id = v_team;

  -- Tag every historical demo row (the original seeded window) with its MD day relative to
  -- the fixtures. Priority: MD → MD+1 → MD-x (next match within 4 days) → MD+2 → MID.
  create temp table hist on commit drop as
  select e.player_id, e.date as src_date, e.source,
    case
      when exists (select 1 from fx where match_date = e.date) then 'MD'
      when e.date - (select max(match_date) from fx where match_date < e.date) = 1 then 'MD+1'
      when (select min(match_date) from fx where match_date > e.date) - e.date between 1 and 4
        then 'MD-' || ((select min(match_date) from fx where match_date > e.date) - e.date)
      when e.date - (select max(match_date) from fx where match_date < e.date) = 2 then 'MD+2'
      else 'MID' end as tag
  from player_external_load_daily e where e.team_id = v_team and e.date < date '2026-10-30';

  for d in select generate_series(date '2026-10-30', date '2026-11-07', interval '1 day')::date loop
    select min(match_date) into v_next from fx where match_date > d;
    select max(match_date) into v_last from fx where match_date < d;
    if exists (select 1 from fx where match_date = d) then v_tag := 'MD';
    elsif v_last is not null and d - v_last = 1 then v_tag := 'MD+1';
    elsif v_next is not null and v_next - d between 1 and 4 then v_tag := 'MD-' || (v_next - d);
    elsif v_last is not null and d - v_last = 2 then v_tag := 'MD+2';   -- rest day (no match near)
    else v_tag := 'MID'; end if;

    if v_tag = 'MD+2' then continue; end if;

    for p in select id from players where team_id = v_team and is_active loop
      if exists (select 1 from player_external_load_daily where player_id = p.id and date = d) then continue; end if;

      select h.src_date, h.source into v_src_date, v_src_source
      from hist h where h.player_id = p.id and h.tag = v_tag order by random() limit 1;
      if v_src_date is null then
        select h.src_date, h.source into v_src_date, v_src_source
        from hist h where h.player_id = p.id and h.tag not in ('MD','MD+2') order by random() limit 1;
      end if;
      if v_src_date is null then continue; end if;

      execute format(
        'insert into player_external_load_daily (player_id, team_id, date, md_day_label, %1$s)
         select player_id, team_id, %2$L::date, %5$L, %1$s
         from player_external_load_daily
         where player_id = %3$L and date = %4$L and source = %6$L
         on conflict (player_id, date, source) do nothing',
        v_cols, d, p.id, v_src_date, nullif(v_tag,'MID'), v_src_source);
      v_src_date := null; v_src_source := null;
    end loop;
  end loop;
end $$;

-- 3) Match minutes for the played matches ----------------------------------------------
insert into match_player_minutes (player_id, match_date, team_id, minutes_played, is_dnp, started)
select p.id, m.match_date, 'de300001-0000-4000-8000-000000000001'::uuid,
       case when r.rn <= 8 then 90
            when r.rn = 9 then 62 when r.rn = 10 then 70 when r.rn = 11 then 78   -- subbed off
            when r.rn = 12 then 28 when r.rn = 13 then 20 else 12 end,            -- subs on
       false, r.rn <= 11
from (select generate_series(1, 14) as rn) r
join players p on p.id = md5('de300001-0000-4000-8000-000000000001:' || r.rn)::uuid
cross join (select match_date from match_schedule
            where team_id = 'de300001-0000-4000-8000-000000000001' and match_date <= current_date) m
on conflict (player_id, match_date) do nothing;
