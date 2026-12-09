-- Catapult Explosive Efforts split (2026-12-09). The existing explosive_efforts column is band 3 only
-- (= OpenField "Explosive Efforts (B3)"); these add B2, B2+B3 and B2-B3 per minute.
alter table public.player_external_load_daily
  add column if not exists explosive_efforts_b2 numeric,
  add column if not exists explosive_efforts_b2_b3 numeric,
  add column if not exists explosive_efforts_b2_b3_per_min numeric;

comment on column public.player_external_load_daily.explosive_efforts is 'Catapult Explosive Efforts - band 3 only (OpenField "Explosive Efforts (B3)").';
comment on column public.player_external_load_daily.explosive_efforts_b2 is 'Catapult Explosive Efforts (B2) - count.';
comment on column public.player_external_load_daily.explosive_efforts_b2_b3 is 'Catapult Explosive Efforts (B2-B3) - count, B2 + B3.';
comment on column public.player_external_load_daily.explosive_efforts_b2_b3_per_min is 'Catapult Explosive Efforts (B2-B3 per Minute).';
