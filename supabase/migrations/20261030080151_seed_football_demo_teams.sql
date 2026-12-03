-- Seed three football DEMO teams for sales meetings (anonymised Player 1..14).
--   Full   (de300001…): Full Suite — check-ins + full Titan/GPS + advanced IMU + sRPE
--   GPS Pro(de300002…): GPS Intelligence Only — full Titan/GPS, NO check-in
--   GPS Core(de300003…): GPS Intelligence Only — CORE metrics only, NO check-in
--
-- Load/RPE are cloned from the live Breiðablik team (team 94b52a06…) for 14
-- source players over 2026-08-15..2026-10-24, shifted so the window ends ~yesterday.
-- Readiness check-ins (Full only) are synthesised 42 days chronologically so the
-- mp_apply_hybrid_readiness trigger matures each player's personal baseline and
-- today shows a realistic mix (10 green / 3 yellow / 1 red).
--
-- Idempotent: fixed team UUIDs; player id = md5(team||':'||rn). Safe to re-run,
-- though the clone picks up whatever the source team holds at run time.
-- Applied live via execute_sql on 2026-10-30; saved here for reproducibility.

-- ── teams + settings ────────────────────────────────────────────────
insert into teams (id, name, sport) values
 ('de300001-0000-4000-8000-000000000001','MicroPulse Sýnislið – Full','football'),
 ('de300002-0000-4000-8000-000000000002','MicroPulse Sýnislið – GPS Pro','football'),
 ('de300003-0000-4000-8000-000000000003','MicroPulse Sýnislið – GPS Core','football')
on conflict (id) do update set name=excluded.name, sport=excluded.sport;

insert into team_settings (team_id, sport_type, indoor_mode, uses_wellness_features, settings) values
 ('de300001-0000-4000-8000-000000000001','football',false,true ,'{}'::jsonb),
 ('de300002-0000-4000-8000-000000000002','football',false,false,'{}'::jsonb),
 ('de300003-0000-4000-8000-000000000003','football',false,false,'{}'::jsonb)
on conflict (team_id) do update set uses_wellness_features=excluded.uses_wellness_features,
  sport_type='football', indoor_mode=false;

-- ── players (14 per team) ───────────────────────────────────────────
with t(tid) as (values
 ('de300001-0000-4000-8000-000000000001'::uuid),
 ('de300002-0000-4000-8000-000000000002'::uuid),
 ('de300003-0000-4000-8000-000000000003'::uuid)),
pos(rn,p) as (values (1,'GK'),(2,'RB'),(3,'CB'),(4,'CB'),(5,'LB'),(6,'DM'),(7,'CM'),
 (8,'CM'),(9,'RW'),(10,'AM'),(11,'LW'),(12,'ST'),(13,'CB'),(14,'CM'))
insert into players (id, full_name, team, position, is_active, team_id, sport)
select md5(t.tid::text||':'||pos.rn)::uuid, 'Player '||pos.rn,
       (select name from teams where id=t.tid), pos.p, true, t.tid, 'football'
from t cross join pos
on conflict (id) do update set full_name=excluded.full_name, position=excluded.position,
  is_active=true, team_id=excluded.team_id;

-- ── clone external load (Full+Pro full cols; Core core-only) ────────
do $$
declare
  v_breid uuid := '94b52a06-0b83-48da-8664-639ec3486a0c';
  v_off int := (current_date - 1) - date '2026-10-24';
  v_full_cols text; v_core_cols text;
  v_map text := $m$ (values
    (1,'d9f1e2a0-2d3a-4624-b5c3-6e1039a0723f'::uuid),(2,'d372a2ea-a0c4-4a0b-9492-e9f04a091975'),
    (3,'debd8c5d-a70f-4d2a-a274-72dabf349010'),(4,'02b6a94e-9386-496e-b3dc-7d7b989fb409'),
    (5,'90aef56f-1f6e-4c73-b00c-44369ec5d22d'),(6,'0eef76b8-1aed-4bb0-926d-528f0e8010bc'),
    (7,'f8196567-0329-4edb-ad81-ed4af8bd91a8'),(8,'65cb3004-0c06-4806-a9ff-28ee77d43fef'),
    (9,'6429def5-7816-47c3-bbd5-47b2fe822602'),(10,'b1eed779-69c6-4e46-9403-f2358cb2ac3d'),
    (11,'67ebee97-2194-4edd-adfc-389636001860'),(12,'73a1c9ec-2ba2-408a-9aed-ec6c523ed507'),
    (13,'c67e779a-e0e5-4428-9de5-3ec6e668c152'),(14,'4a6d7211-e9ad-4ba5-a921-2829aea8eb5d')
  ) m(rn, src) $m$;
  core_set text[] := array['total_distance','high_speed_distance','hir_dist','sprint_distance',
    'player_load','accelerations','decelerations','max_velocity','max_vel','metabolic_power',
    'session_duration_minutes','md_day_label','source','activity_count','tot_as','tot_ds'];
  rec record;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_full_cols
  from information_schema.columns
  where table_schema='public' and table_name='player_external_load_daily' and is_generated='NEVER'
    and column_name not in ('player_id','team_id','date','created_at','updated_at','source_team_id','external_athlete_id');
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_core_cols
  from information_schema.columns
  where table_schema='public' and table_name='player_external_load_daily' and is_generated='NEVER'
    and column_name = any(core_set);
  for rec in select tid, core from (values
      ('de300001-0000-4000-8000-000000000001'::uuid, false),
      ('de300002-0000-4000-8000-000000000002'::uuid, false),
      ('de300003-0000-4000-8000-000000000003'::uuid, true)) as x(tid, core)
  loop
    execute format($f$
      insert into player_external_load_daily (player_id, team_id, date, %1$s)
      select md5(%2$L||':'||m.rn)::uuid, %2$L::uuid, e.date + %3$s, %1$s
      from player_external_load_daily e join %4$s on e.player_id = m.src
      where e.team_id = %5$L and e.date between date '2026-08-15' and date '2026-10-24'
      on conflict do nothing
    $f$, case when rec.core then v_core_cols else v_full_cols end,
         rec.tid::text, v_off, v_map, v_breid);
  end loop;
end $$;

-- ── clone session RPE (Full only) ──────────────────────────────────
insert into session_rpe_entries
 (player_id, team_id, session_date, session_type, session_name, duration_minutes, rpe, source, is_imputed)
select md5('de300001-0000-4000-8000-000000000001:'||m.rn)::uuid,
       'de300001-0000-4000-8000-000000000001'::uuid,
       s.session_date + ((current_date-1) - date '2026-10-24'),
       s.session_type, s.session_name, s.duration_minutes, s.rpe, 'demo', coalesce(s.is_imputed,false)
from session_rpe_entries s
join (values
 (1,'d9f1e2a0-2d3a-4624-b5c3-6e1039a0723f'::uuid),(2,'d372a2ea-a0c4-4a0b-9492-e9f04a091975'),
 (3,'debd8c5d-a70f-4d2a-a274-72dabf349010'),(4,'02b6a94e-9386-496e-b3dc-7d7b989fb409'),
 (5,'90aef56f-1f6e-4c73-b00c-44369ec5d22d'),(6,'0eef76b8-1aed-4bb0-926d-528f0e8010bc'),
 (7,'f8196567-0329-4edb-ad81-ed4af8bd91a8'),(8,'65cb3004-0c06-4806-a9ff-28ee77d43fef'),
 (9,'6429def5-7816-47c3-bbd5-47b2fe822602'),(10,'b1eed779-69c6-4e46-9403-f2358cb2ac3d'),
 (11,'67ebee97-2194-4edd-adfc-389636001860'),(12,'73a1c9ec-2ba2-408a-9aed-ec6c523ed507'),
 (13,'c67e779a-e0e5-4428-9de5-3ec6e668c152'),(14,'4a6d7211-e9ad-4ba5-a921-2829aea8eb5d')
) m(rn, src) on s.player_id = m.src
where s.team_id='94b52a06-0b83-48da-8664-639ec3486a0c' and s.session_date between date '2026-08-15' and date '2026-10-24'
on conflict do nothing;

-- ── synth readiness check-ins (Full only), chronological for baseline ──
do $$
declare
  v_team uuid := 'de300001-0000-4000-8000-000000000001';
  d int; rn int; fe int; sq int; sd int; sm int; ms int; tot int; pid uuid;
begin
  delete from readiness_entries where team_id = v_team;
  for d in reverse 41..0 loop
    for rn in 1..14 loop
      pid := md5(v_team::text||':'||rn)::uuid;
      fe := 4; sq := 4; sd := case when (d % 4)=0 then 5 else 4 end; sm := 4;
      ms := case when ((rn+d) % 5)=0 then 5 else 4 end;
      if d = 0 then
        if rn = 1 then fe:=3; sq:=3; sd:=4; sm:=3; ms:=3;            -- RED
        elsif rn in (3,5,9) then fe:=4; sq:=4; sd:=4; sm:=3; ms:=3;  -- YELLOW
        else fe:=4; sq:=4; sd:=5; sm:=4; ms:=4;                      -- GREEN
        end if;
      elsif d = 1 and rn = 1 then fe:=4; sq:=3; sd:=4; sm:=4; ms:=4;
      end if;
      tot := fe+sq+sd+sm+ms;
      insert into readiness_entries
        (player_id, team_id, entry_date, readiness, sleep, soreness,
         fatigue_energy, sleep_quality, sleep_duration, stress_mood, muscle_soreness, is_imputed)
      values (pid, v_team, current_date - d, round(tot/5.0)::int, sq, ms,
              fe, sq, sd, sm, ms, false);
    end loop;
  end loop;
end $$;

-- ── recent matches (all three) ─────────────────────────────────────
insert into match_schedule (id, team_id, match_date, kickoff_time, competition, opponent, is_home, goals_for, goals_against, is_friendly)
select md5(t.tid::text||':match:'||g.n)::uuid, t.tid::uuid, current_date - g.days, time '19:15',
       'Besta deildin', g.opp, g.home, g.gf, g.ga, false
from (values ('de300001-0000-4000-8000-000000000001'),
             ('de300002-0000-4000-8000-000000000002'),
             ('de300003-0000-4000-8000-000000000003')) t(tid)
cross join (values (1,2,'Demo FC',true,2,1),(2,9,'Sýni ÍF',false,1,1),(3,16,'Prufu United',true,3,0))
           g(n, days, opp, home, gf, ga)
on conflict (id) do nothing;

-- ── keep demos evergreen (roll dates forward daily at 03:00) ────────
create or replace function public.refresh_demo_football_teams()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_teams uuid[] := array['de300001-0000-4000-8000-000000000001',
    'de300002-0000-4000-8000-000000000002','de300003-0000-4000-8000-000000000003']::uuid[];
  t uuid; g int;
begin
  foreach t in array v_teams loop
    select current_date - max(entry_date) into g from readiness_entries where team_id=t;
    if g is not null and g <> 0 then update readiness_entries set entry_date = entry_date + g where team_id=t; end if;
    select (current_date-1) - max(date) into g from player_external_load_daily where team_id=t;
    if g is not null and g <> 0 then update player_external_load_daily set date = date + g where team_id=t; end if;
    select (current_date-1) - max(session_date) into g from session_rpe_entries where team_id=t;
    if g is not null and g <> 0 then update session_rpe_entries set session_date = session_date + g where team_id=t; end if;
    select (current_date-2) - max(match_date) into g from match_schedule where team_id=t;
    if g is not null and g <> 0 then update match_schedule set match_date = match_date + g where team_id=t; end if;
  end loop;
end $$;
select cron.schedule('refresh_demo_football_teams_daily','0 3 * * *','select public.refresh_demo_football_teams()');
