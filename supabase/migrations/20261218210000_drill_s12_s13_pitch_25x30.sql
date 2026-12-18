-- Breiðablik S12 (SSG 5v5 25x30) and S13 (SSG 4v4 25x30): the pitch is written 25 × 30 m, as the coach named
-- the drills, not 30 × 25 m. Only the order of the two sides changes: area (750 m²) and m² per player stay.
-- Every reader treats the two sides either way round (area, specKey, nameClashesWithCard), so no number moves.
-- Applied 2026-12-18 at the coach's request.
update drill_library set field_length_m = 25.0, field_width_m = 30.0, updated_at = now()
where team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'
  and id in ('5d0bd03f-0e0f-40bf-a0de-28762396bcac', '725c4cb9-12b4-4055-be66-c4536fb5b03c')
  and field_length_m = 30.0 and field_width_m = 25.0;
