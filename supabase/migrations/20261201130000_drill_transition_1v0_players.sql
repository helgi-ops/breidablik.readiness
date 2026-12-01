-- "Transition 1v0, 2v1, 3v2" (dabaeb4c) was saved with 1 player. The coach confirmed 5 outfield players
-- (2026-12-01). The drill has no pitch, so area per player stays empty. updated_at is not touched by this fix.

alter table public.drill_library disable trigger trg_drill_library_updated_at;

update public.drill_library set outfield_players = 5, neutrals = 0
  where id = 'dabaeb4c-bdb4-41a8-bbbf-a9761abca16c' and outfield_players is null and total_players = 1;

alter table public.drill_library enable trigger trg_drill_library_updated_at;
