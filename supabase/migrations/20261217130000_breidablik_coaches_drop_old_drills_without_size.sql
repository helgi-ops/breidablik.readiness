-- The same cleanup in the two Breiðablik coaches' personal libraries (asked for by the coach): drills from before
-- 1 December 2026 with no pitch size that were not run on or after that day (24 rows; "Warm up" ran 7 December and stays).
-- Soft delete: the video clips (coach_media) are untouched and come back with the drill.
-- Undo: set deleted_at = null where deleted_at = '2026-12-17T13:00:00Z'.
update public.drill_library d
set deleted_at = '2026-12-17T13:00:00Z'
where d.owner_type = 'coach'
  and d.owner_coach_id in ('ea7a371e-e4d7-46c7-aca7-5581c4cdc532', 'ce8806d3-054d-41ad-a0d6-3d4e23c8ba18')
  and d.deleted_at is null
  and d.created_at < '2026-12-01'
  and (d.field_length_m is null or d.field_width_m is null)
  and not exists (
    select 1 from public.player_drill_load p
    where p.drill_id = d.id and p.session_date >= '2026-12-01'
  );
