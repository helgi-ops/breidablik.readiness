-- Heart rate per period (drill / set) on player_drill_load, from Catapult per-period stats
-- (mean/max/% heart rate + seconds in OpenField HR bands 1..8). Null = no belt reading.
-- Shown on the Post-Training report only; never fed to drill-library averages or template calibration.
alter table public.player_drill_load
  add column if not exists avg_heart_rate numeric,
  add column if not exists max_heart_rate numeric,
  add column if not exists pct_avg_heart_rate numeric,
  add column if not exists pct_max_heart_rate numeric,
  add column if not exists hr_zone_1_time_s numeric,
  add column if not exists hr_zone_2_time_s numeric,
  add column if not exists hr_zone_3_time_s numeric,
  add column if not exists hr_zone_4_time_s numeric,
  add column if not exists hr_zone_5_time_s numeric,
  add column if not exists hr_zone_6_time_s numeric,
  add column if not exists hr_zone_7_time_s numeric,
  add column if not exists hr_zone_8_time_s numeric;
