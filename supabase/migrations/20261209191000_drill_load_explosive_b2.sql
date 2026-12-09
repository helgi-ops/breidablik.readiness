-- Catapult Explosive Efforts (B2) per drill (2026-12-09). explosive_efforts on this table is band 3 only;
-- B2 + B3 = OpenField's "Explosive Efforts B2-3".
alter table public.player_drill_load add column if not exists explosive_efforts_b2 numeric;
comment on column public.player_drill_load.explosive_efforts is 'Catapult Explosive Efforts - band 3 only (IMA high).';
comment on column public.player_drill_load.explosive_efforts_b2 is 'Catapult Explosive Efforts (B2) - IMA medium. B2 + B3 = OpenField Explosive Efforts B2-3.';
