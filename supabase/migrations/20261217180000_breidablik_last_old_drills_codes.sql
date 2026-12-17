-- The last 6 of Breiðablik's uncoded April drills (after 20261217170000). Drills made on or after 1 December 2026 are not
-- to be touched (the coach, 2026-12-17): every statement is limited to created_at < '2026-12-01'.
--   1. Five with the pitch in their own name get a code and become the team's own drills. No evidence for rondos and
--      tactics: the catalogue has no study for them.
--   2. "SSG 9v9 (94+14m) + 2" is archived: its pitch is unclear.
-- Undo: (1) drill_code = null, source = 'seed', category_code = null (P16: 'P') for the five ids; (2) archived_at = null
-- where archived_at = '2026-12-17T17:00:00Z'.
begin;

update public.drill_library d
set category_code = left(v.code, 1), drill_code = v.code, source = 'admin_upload',
    evidence_keys = case when left(v.code, 1) = 'P' then array['rumpf2026','asianclemente2024'] else d.evidence_keys end
from (values
  ('e9cb61c6-c751-4d0b-af41-264e18e463bc'::uuid, 'R01'),   -- 3 liða reitur 9x9
  ('019bd09a-51d5-474c-bbb3-e5f193a5ff89', 'R02'),         -- Dynamic boxes 7x7
  ('c9f75761-bc23-475f-90ef-e980532b3a46', 'R03'),         -- Guardiola reitur 18x14
  ('52d97a75-fb81-4c6d-8e27-ff406fd0a322', 'G01'),         -- Uppspil og hápressa 44x40
  ('8b1f6082-33ef-4e40-8751-a2f4798fbfdc', 'P16')          -- 8v8+7 35x25
) as v(id, code)
where d.id = v.id and d.team_id = '94b52a06-0b83-48da-8664-639ec3486a0c' and d.drill_code is null
  and d.deleted_at is null and d.archived_at is null and d.created_at < '2026-12-01';

update public.drill_library
set archived_at = '2026-12-17T17:00:00Z'
where id = 'a0b17eda-784b-4b5c-b985-66909d7c927d' and team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'
  and drill_code is null and deleted_at is null and archived_at is null and created_at < '2026-12-01';

commit;
