-- Delete the players created by the 2024–2025 Catapult import (2026-11-30 21:29), at the user's request (2026-12-01).
-- The 27 hidden in 20261201140000 are no longer in the squad. The current players must register themselves for
-- the 2027 season, so they are deleted too. Alexander Helgi S. had already been removed.
-- Their load, drill and peak-period rows and Catapult athlete links go with them (on delete cascade).
-- Players with a login are never touched; nor are the squad's other inactive players.

delete from public.players p
where p.team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'
  and p.created_at between '2026-11-30 21:29:00+00' and '2026-11-30 21:30:00+00'
  and p.user_id is null;
