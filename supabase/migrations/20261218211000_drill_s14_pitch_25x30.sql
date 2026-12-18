-- Breiðablik S14 (SSG 6v6 25x30): the pitch is written 25 × 30 m (length × width), as the coach named it.
-- Same change as S12/S13 (20261218210000): only the order of the sides, area 750 m² and m² per player stay.
-- Applied 2026-12-18 at the coach's request.
update drill_library set field_length_m = 25.0, field_width_m = 30.0, updated_at = now()
where team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'
  and id = 'd0e5a23e-e6ca-4241-95e0-891e984ad7cd'
  and field_length_m = 30.0 and field_width_m = 25.0;
