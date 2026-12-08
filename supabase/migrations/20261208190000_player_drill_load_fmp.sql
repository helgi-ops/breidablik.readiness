-- Football Movement Profile (FMP) per drill (2026-12-08, Helgi: "hver drilla fái FMP").
-- Catapult's inertial split of each period into six movement types, in seconds. Until now FMP was stored per day
-- only (player_external_load_daily.fmp_*), so a drill's running vs dynamic share could not be read.
-- Null = not sent for that period (older rows, orgs without FMP). fmp_total_s = sum of the six parts.
alter table public.player_drill_load
  add column if not exists fmp_very_low_s numeric,
  add column if not exists fmp_low_s numeric,
  add column if not exists fmp_running_medium_s numeric,
  add column if not exists fmp_running_high_s numeric,
  add column if not exists fmp_dynamic_medium_s numeric,
  add column if not exists fmp_dynamic_high_s numeric,
  add column if not exists fmp_total_s numeric;

comment on column public.player_drill_load.fmp_running_high_s is 'Catapult FMP Running High duration in this period (s): straight, fast running.';
comment on column public.player_drill_load.fmp_dynamic_high_s is 'Catapult FMP Dynamic High duration in this period (s): cutting, turning, short bursts.';
comment on column public.player_drill_load.fmp_total_s is 'Sum of the six FMP duration parts for this period (s).';
