-- The coach asked to keep the 15 drills in the other coach's personal library after all (14 carry a video clip).
-- Reverses that part of 20261217130000; the 9 on the admin account stay deleted.
update public.drill_library
set deleted_at = null
where owner_type = 'coach'
  and owner_coach_id = 'ea7a371e-e4d7-46c7-aca7-5581c4cdc532'
  and deleted_at = '2026-12-17T13:00:00Z';
