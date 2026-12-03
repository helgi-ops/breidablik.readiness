-- Catapult "Explosive Efforts" per drill: the per-player period rows and the drill library profile (per set).
alter table public.player_drill_load add column if not exists explosive_efforts numeric(10,2) null;
alter table public.drill_library     add column if not exists explosive_efforts numeric(10,2) null;
