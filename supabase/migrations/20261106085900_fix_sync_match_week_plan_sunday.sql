-- Bug fix: sync_match_to_week_plan() used extract(dow …) for week_plans.day_index, which
-- returns 0 for SUNDAY — but week_plans_day_index_check requires 1..7 (ISO: Mon=1 … Sun=7,
-- which is what every existing week_plans row uses). Result: inserting ANY Sunday fixture into
-- match_schedule failed with "violates check constraint week_plans_day_index_check" (found
-- while seeding a Sunday match for the demo team; it would bite real teams the same way —
-- Besta deildin plays plenty of Sundays). extract(isodow …) gives Mon=1 … Sun=7.
-- Body otherwise identical. Applied live 2026-11-06.

create or replace function public.sync_match_to_week_plan()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  -- Reschedule / delete: drop the auto-created GAME row at the OLD date (only ours).
  if (tg_op = 'DELETE')
     or (tg_op = 'UPDATE' and (new.match_date is distinct from old.match_date
                               or new.team_id is distinct from old.team_id)) then
    delete from public.week_plans
    where team_id = old.team_id and day_date = old.match_date
      and system_key = 'MATCH_SCHEDULE';
  end if;

  -- Insert / update: ensure a GAME day exists for the fixture (never overwrite a coach row).
  if (tg_op = 'INSERT' or tg_op = 'UPDATE') then
    insert into public.week_plans
      (team_id, week_start, day_date, day_index, day_type, focus, planned_load, system_key, day_intent)
    values (
      new.team_id,
      (date_trunc('week', new.match_date))::date,
      new.match_date,
      extract(isodow from new.match_date)::int,   -- was extract(dow): Sunday = 0 → check violation
      'GAME',
      public.match_week_plan_focus(new.opponent, new.is_home),
      9,
      'MATCH_SCHEDULE',
      'GAME'
    )
    on conflict (team_id, day_date) do nothing;
  end if;

  return null; -- AFTER trigger
end;
$function$;
