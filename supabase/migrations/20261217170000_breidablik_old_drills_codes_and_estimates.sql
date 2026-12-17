-- Breiðablik's 45 drills from April 2026 without a code (source = 'seed': hidden in the Coaching Library and Build Session,
-- shown only on the Drill intensity page). The coach left the choice to us (2026-12-17). None has GPS rows or is in a
-- saved session.
--   1. 10 drills whose pitch is written in their own name get a code and become the team's own drills ('admin_upload'),
--      so a Catapult period can be tied to them. "+ GK" in the name is put in the format (keepers are not in the area).
--   2. 28 drills whose pitch was ESTIMATED on 2026-11-30 (20261130210000, partly from the drill's own load) are archived:
--      load against an estimated pitch would be circular. One more is archived as a copy ("short") of S16.
--   3. "8v8 +7j … 16+3+16x25": the card held one half (16 x 25); the whole area in the name is 35 x 25.
-- Left as they are: four rondo / build-up drills and "SSG 9v9 (94+14m) + 2" (the pitch is unclear).
-- Undo: (1) drill_code = null, source = 'seed' for the ten ids; (2) archived_at = null where archived_at = '2026-12-17T16:00:00Z';
-- (3) field_length_m = 16.
begin;

update public.drill_library d
set drill_code = v.code, drill_format = coalesce(v.fmt, d.drill_format), goalkeepers = coalesce(v.gk, d.goalkeepers),
    source = 'admin_upload',
    evidence_keys = case left(v.code, 1)
      when 'P' then array['rumpf2026','asianclemente2024']
      when 'T' then array['chootsungnoen2026']
      else array['riboli2020','herzig2026','delloiacono2023'] end
from (values
  ('a398325a-8b87-4e09-9aae-e8014ecfac38'::uuid, 'M26', null, null::int),        -- 8v8 42x40
  ('9b770154-c6bc-4ec1-bc25-a0115e34cc95', 'M27', null, null),                   -- 8v8 52.5x36
  ('61a98d2b-0b1f-4264-96ad-0fa5312ee985', 'M28', null, null),                   -- 8v8 67x40
  ('95338fa6-4657-40f9-86c6-f98925a47987', 'S15', '5v5+GK', 2),                  -- 5v5+GK 32x26
  ('a00809c4-f2aa-483b-8b7b-d7b865e81464', 'S16', '6v6+GK', 2),                  -- 6v6+GK 32x26
  ('a1b19eab-85c7-4cba-a418-54f218fc4ea3', 'P12', null, null),                   -- 8v8+1 36x32
  ('bf6c7ce7-805c-4674-9af8-8f9ed08cad76', 'P13', '7v7+3+GK', 2),                -- 7v7+3+GK 40x30
  ('2f401822-7dff-4638-a6e4-5376398b7c53', 'P14', null, null),                   -- 11v11 50x22, no keepers
  ('65734059-9392-4a35-9378-72dd37256b53', 'P15', '9v9+GK', 2),                  -- 9v9+GK 50x22
  ('31ba1693-67de-496b-9057-8b6f75adf5ff', 'T01', null, null)                    -- 3 á 2, 67x40
) as v(id, code, fmt, gk)
where d.id = v.id and d.team_id = '94b52a06-0b83-48da-8664-639ec3486a0c' and d.drill_code is null and d.deleted_at is null;

update public.drill_library
set archived_at = '2026-12-17T16:00:00Z'
where team_id = '94b52a06-0b83-48da-8664-639ec3486a0c' and source = 'seed' and drill_code is null
  and deleted_at is null and archived_at is null
  and id in (
    'e3f2aee6-d829-425b-8170-5fa92115c346','e5276fea-cb3d-4513-a767-27ba3def79a4','24d18d1e-1761-4ead-8e57-913be21772e0',
    '4f172b62-6bad-4c2a-b098-f972fb9a275a','41303432-6a42-48e8-8a85-dbf1f8d9e7a3','df37f7c2-fc8e-4421-bd9c-8e6c6c9fad52',
    '9a3747c5-01b9-47b5-bdf4-360b773f4731','c7f3d564-45f5-4c9e-b911-80c4f65da599','7a491c56-9521-4754-a88f-c4bb491ffc92',
    '1e19b003-6f3a-4c96-8f18-acc0b5ee0ee0','5223d0e2-ee5a-47fe-b879-f1bae5732448','505da779-ba4e-4645-9261-122ecc460458',
    '7a1243e2-0a28-4c53-9b87-5e249a6c8419','3278afd6-3c25-41a3-8777-71168f0bc59a','4f45b526-3b82-4e2e-9568-53d6e9372e2f',
    'd880681f-cdb1-461c-a41d-84b2ae642f41','9926dc77-5aa5-4d5c-96f5-e301f2e24bfa','66a59222-8d8f-4aaa-9c14-f80c6eca5178',
    '824ef3f9-e8eb-4d1b-9f73-d1ff2445dfb5','cdefb850-41fb-4f64-adcb-f290bfb42818','febc4578-aac9-443a-b568-8c992fda021c',
    '815fb0d3-1e12-4266-beb1-82a35484bd8f','fcf880e2-88af-4aa5-86c6-30f109f33fde','2d606324-c008-4fbc-99e5-9ece3fdfdc24',
    'ad009d9b-496d-43c8-9848-25bb6afea32b','4686d488-852e-49ec-9ba8-d5c57ef52d30','d04bb28a-f205-4639-8dd6-0113423c2a1c',
    '686f7db7-fea4-4524-bc29-f223725cd55e',
    'b0190c87-df08-4a5c-8b14-db3b1f3abc77');

update public.drill_library
set field_length_m = 35
where id = '8b1f6082-33ef-4e40-8751-a2f4798fbfdc' and team_id = '94b52a06-0b83-48da-8664-639ec3486a0c' and field_length_m = 16;

commit;
