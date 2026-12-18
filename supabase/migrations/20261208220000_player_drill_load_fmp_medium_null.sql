-- FMP per drill, follow-up (2026-12-08). Catapult sends running medium and dynamic medium as 0 per period (the day
-- has them; per period they never come), while very low / low / running high / dynamic high add up exactly to the
-- day. So per period: medium = null (not sent), and fmp_total_s = the period's length, so that
-- medium together = fmp_total_s - the four other types. A real non-zero medium value is kept (code: periodFmp).
update public.player_drill_load
set fmp_running_medium_s = null,
    fmp_dynamic_medium_s = null,
    fmp_total_s = greatest(round(duration_min * 60, 1),
                           coalesce(fmp_very_low_s,0) + coalesce(fmp_low_s,0) + coalesce(fmp_running_high_s,0) + coalesce(fmp_dynamic_high_s,0))
where fmp_total_s is not null
  and coalesce(fmp_running_medium_s,0) = 0 and coalesce(fmp_dynamic_medium_s,0) = 0
  and duration_min > 0;

comment on column public.player_drill_load.fmp_running_medium_s is 'Catapult FMP Running Medium (s). Null per period: Catapult does not send it per period (only per day).';
comment on column public.player_drill_load.fmp_dynamic_medium_s is 'Catapult FMP Dynamic Medium (s). Null per period: Catapult does not send it per period (only per day).';
comment on column public.player_drill_load.fmp_total_s is 'Period length (s) when the medium types are not sent; medium together = total - very low - low - running high - dynamic high.';
