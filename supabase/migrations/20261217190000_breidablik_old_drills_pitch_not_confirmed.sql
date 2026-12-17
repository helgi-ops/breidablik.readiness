-- The 15 April drills coded today (20261217170000, 20261217180000) have their pitch from the drill's own name. Nobody has
-- confirmed the sizes, so the description says so and Drill intensity shows "pitch not confirmed" (pitchDoubt in ssgPitch.ts
-- looks for the words "Pitch not confirmed"). Take the sentence out when the coach confirms a size.
-- Drills made on or after 1 December 2026 are not touched.
update public.drill_library
set description = concat_ws(E'\n', nullif(description, ''),
  case drill_code
    when 'S15' then 'Pitch not confirmed: "32+26" in the name was read as 32 x 26 m.'
    when 'S16' then 'Pitch not confirmed: "32+26" in the name was read as 32 x 26 m.'
    when 'P15' then 'Pitch not confirmed: "50+22m" in the name was read as 50 x 22 m.'
    when 'P16' then 'Pitch not confirmed: "16+3+16x25" in the name was added up to 35 x 25 m.'
    else 'Pitch not confirmed: read from the drill''s name.' end)
where team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'
  and drill_code in ('S15','S16','M26','M27','M28','P12','P13','P14','P15','P16','R01','R02','R03','G01','T01')
  and created_at < '2026-12-01' and deleted_at is null
  and coalesce(description, '') not like '%Pitch not confirmed%';
