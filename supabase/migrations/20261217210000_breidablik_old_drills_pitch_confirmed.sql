-- The coach confirmed the pitch sizes of the 15 April drills (2026-12-17), so the "Pitch not confirmed" sentence from
-- 20261217190000 is replaced and Drill intensity no longer marks them. Sizes are unchanged.
update public.drill_library
set description = regexp_replace(description, 'Pitch not confirmed:[^\n]*', 'Pitch confirmed by the coach, 17 Dec 2026.')
where team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'
  and drill_code in ('S15','S16','M26','M27','M28','P12','P13','P14','P15','P16','R01','R02','R03','G01','T01')
  and created_at < '2026-12-01' and deleted_at is null
  and description like '%Pitch not confirmed:%';
