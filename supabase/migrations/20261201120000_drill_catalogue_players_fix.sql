-- Drill catalogue 2027: players for the drills whose format and player count did not agree
-- (left out of 20261201100100_drill_catalogue_players.sql).
--
-- Rule: total_players is the coach's count of players in the area, so it is kept and area per player
-- does not change. The format describes one group or one phase ("4v2" in several boxes, "2v2 into 3v2"),
-- so it gives only the neutrals. Exception: two possession games counted the keepers in the total
-- ("10v10+GK" = 22, "8v8+GK" = 18). Keepers are never counted (Riboli 2020), so those become
-- 20 and 16 outfield players with 2 keepers, and their area per player rises (151.5 → 166.6 and
-- 149.1 → 167.8 m²).
-- Left for the coach: "Transition 1v0, 2v1, 3v2" (dabaeb4c), whose count of 1 is not a real group.
-- updated_at is not touched by this fix.

alter table public.drill_library disable trigger trg_drill_library_updated_at;

-- Keepers counted in the total.
update public.drill_library set outfield_players = 16, neutrals = 0, goalkeepers = 2
  where id = 'f4ff214a-cd1b-4a06-9620-39bfa35f1078' and outfield_players is null and total_players = 18;
update public.drill_library set outfield_players = 20, neutrals = 0, goalkeepers = 2
  where id = '78dabca9-8771-4c73-a798-34691974f834' and outfield_players is null and total_players = 22;

-- Count kept; neutrals from the format (or from the drill name for "2v2+1").
update public.drill_library d set outfield_players = v.outfield, neutrals = v.neutrals
from (values
  ('5e22c636-276b-4a2c-a831-4364306a3ec6'::uuid, 18, 0, 18),  -- SSG 9v9
  ('7f4d8d5c-7dec-4b8e-aa46-4500ee664404'::uuid, 4, 1, 5),    -- 2v2+1 (name; Catapult text said +2)
  ('33ea489e-38d6-4cd7-a650-0c2a99908002'::uuid, 18, 2, 20),  -- 2v2 + 2, two grids
  ('386f4394-1479-4b73-a7b4-8204b7114958'::uuid, 16, 0, 16),  -- 7v7
  ('c65f5703-c0df-47db-a122-401e765d8c62'::uuid, 16, 0, 16),  -- 7v7
  ('52bea792-642a-4203-a1f8-dfa03bd75c8b'::uuid, 16, 0, 16),  -- 7v7 pt.2
  ('4858abdb-94e2-48bc-88a7-e1c1e2257075'::uuid, 13, 0, 13),  -- 6v3 transition
  ('b8f44e16-ddb5-435b-b5d1-4667ac94523f'::uuid, 20, 0, 20),  -- 5v3 double boxes
  ('8ed1d4c0-b812-483f-b4aa-9ae47096982c'::uuid, 19, 1, 20),  -- 8v7+1
  ('b2f55339-8c0d-4697-9ddc-caae7298c31e'::uuid, 14, 4, 18),  -- 8v8+4
  ('48696834-4a09-4fe4-ab8e-7c9c46658e96'::uuid, 20, 0, 20),  -- 3v2 transition
  ('1f4b8830-f029-4f11-bb5a-998c102c092d'::uuid, 14, 0, 14),  -- 4v2 into 6v4
  ('99ea74dc-1efb-403e-a709-d764fc3fb439'::uuid, 16, 0, 16),  -- 5v3, 2 boxes
  ('01cc0667-ae87-4751-899f-decd5beb19eb'::uuid, 12, 0, 12),  -- 6v2
  ('0aa60da6-991e-4d78-b396-5892e5d0baaf'::uuid, 12, 0, 12),  -- 1v1 into 2v1
  ('f3519d03-d83a-46ee-b0f8-56b2ef9b078e'::uuid, 14, 0, 14),  -- 5v3
  ('fe1fbb04-d395-4f47-bc90-513f899f9dcf'::uuid, 23, 1, 24),  -- 4v2+1, diagonal boxes
  ('9e8742af-f3a5-40f8-9ef3-6259583e9727'::uuid, 12, 0, 12),  -- 6v3 finishing
  ('9b9cf28f-a09f-44fd-92bc-bf45d5383c07'::uuid, 14, 0, 14),  -- 6v3 finishing pt.1
  ('d5ac6156-4668-4006-8e90-8a4245496400'::uuid, 16, 0, 16),  -- 2v2 into 3v2
  ('d4755ba4-62ca-4151-a3a2-c7e219793077'::uuid, 14, 0, 14),  -- GK+3v7
  ('426d0887-15e6-442f-bb91-12d9388433a0'::uuid, 20, 0, 20)   -- 4v2 speed boxes
) as v(id, outfield, neutrals, total)
where d.id = v.id and d.outfield_players is null and d.total_players = v.total;

alter table public.drill_library enable trigger trg_drill_library_updated_at;
