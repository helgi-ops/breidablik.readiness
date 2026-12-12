-- ─────────────────────────────────────────────────────────────────────────
-- player_external_load_daily — the team's load per day, read from an index
--
-- `team_daily_load_sums` runs twice when a player opens the app. It needs three
-- small columns, but read every GPS row of the season to get them: 2,303 pages
-- for Breiðablik. On this database (1 GB of memory) a page that has not been
-- touched for a while costs about half a millisecond, so the same call took
-- 4 ms or 1.2 s. With the three columns in the index it reads 99 pages.
-- Same rows, same sums; 0.9 MB.
-- ─────────────────────────────────────────────────────────────────────────

set local lock_timeout = '5s';

create index if not exists player_external_load_daily_team_day_sums_idx
  on public.player_external_load_daily (team_id, date)
  include (player_load, ima_accel, accelerations);
