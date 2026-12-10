-- Drill codes for the SSG guide's 54 small-sided games in Breiðablik's drill library (2026-12-10, coach-approved).
-- A Catapult period named with the code ("M07 L1", "M07 L2" …) ties itself to the game at the next sync, so the
-- load comes in as a run on /coach/ssg without a click. The letter is the game's size class (S / M / L) or P for
-- possession; numbers run from the fewest players to the most, then from the smallest pitch to the largest.
-- Idempotent: only games without a code get one, and nothing happens once the team has any S/M/L/P code.
with ranked as (
  select id, category_code,
         row_number() over (
           partition by category_code
           order by outfield_players, coalesce(neutrals, 0), field_length_m * field_width_m, drill_name
         ) as n
  from public.drill_library
  where team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'::uuid
    and deleted_at is null
    and diagram_url like '/drills/ssg/%'
    and category_code in ('S', 'M', 'L', 'P')
)
update public.drill_library d
set drill_code = r.category_code || lpad(r.n::text, 2, '0')
from ranked r
where d.id = r.id
  and d.drill_code is null
  and not exists (
    select 1 from public.drill_library x
    where x.team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'::uuid
      and x.deleted_at is null
      and x.drill_code ~ '^[SMLP]'
  );
