-- The Catapult import of 2024–2025 (2026-11-30 21:29–22:33) created 30 players in the Breiðablik squad
-- who are no longer there. The user chose to hide them (2026-12-01): they are set inactive and keep
-- their data. Kept active: the three who have Catapult data from 2026 (they are in the current squad).
-- The 2024–2025 load rows of players already in the squad are kept.

-- Same pair the coach Players page writes when a coach makes a player inactive.
update public.players p set is_active = false, status = 'INACTIVE'
where p.team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'
  and p.created_at between '2026-11-30 21:29:00+00' and '2026-11-30 21:30:00+00'
  and p.user_id is null
  and p.is_active = true
  and not exists (
    select 1 from public.player_external_load_daily d
    where d.player_id = p.id and d.date >= '2026-01-01'
  );
