-- Metres per minute for a GPS day, as Catapult reports it (meterage_per_minute). Two sessions on one day are combined
-- as total distance / total activity minutes in the sync. Not derived from session_duration_minutes, which other pages
-- read as a player's time on pitch. 2026-12-09.
alter table public.player_external_load_daily
  add column if not exists meterage_per_minute numeric;

comment on column public.player_external_load_daily.meterage_per_minute is
  'Metres per minute over the session (Catapult meterage_per_minute; two sessions combined as distance / minutes).';
