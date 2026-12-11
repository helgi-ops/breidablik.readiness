-- The SSG guide's 54 small-sided games in Breiðablik's library (9e27e54) were inserted with source = 'seed',
-- and the drill library + Build Session hide seed rows (`.neq("source", "seed")`), so the games showed on the
-- Drill intensity / SSG page but not in the Coaching Library or the Build Session picker. They are the team's
-- own games: mark them 'admin_upload' (2026-12-11, at the user's request) — the existing value for drills added from
-- the admin side, so no change to drill_library_source_check. Only the guide's rows (diagram under
-- /drills/ssg/) of this one team; the team's older seed drills are left as they are. Reversible: set back to 'seed'.
update drill_library
   set source = 'admin_upload'
 where team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'
   and source = 'seed'
   and diagram_url like '/drills/ssg/%'
   and deleted_at is null;
