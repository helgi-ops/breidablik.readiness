-- Catapult "Explosive Efforts" (OpenField param explosive_efforts): a per-session count. Arrives in the API stats
-- payload (seen for Breiðablik) and as an optional CSV column; summed across a day's activities like the other counts.
alter table public.player_external_load_daily
  add column if not exists explosive_efforts numeric(10,2) null;

comment on column public.player_external_load_daily.explosive_efforts is
  'Catapult Explosive Efforts (count). API param explosive_efforts / CSV "Explosive Efforts".';
