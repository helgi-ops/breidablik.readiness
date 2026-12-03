-- Breiðablik 2024–2025 Catapult history backfill (2026-11-30). Data ops, not a schema migration.
-- 1) 30 former players created on Breiðablik (names = Catapult names) + manual catapult_athlete_map rows
--    (Tumi G's map moved from Tumi Fannar Gunnarsson 3cd5b12f… to a new Breiðablik row).
-- 2) 7 existing team-less ex-Breiðablik players were moved onto Breiðablik + active for the import only.
-- After the import, run the RESTORE block below.

-- RESTORE (after backfill):
-- a) existing 7 back to original state (team_id null; Arnór Gauti inactive, others active)
update players set team_id = null, is_active = true
 where id in ('41cb7abf-ec0f-4c4f-a967-351723df7f45','9dca35eb-5398-4a4e-ae1d-620722603e58',
              '684c88c0-eca5-4df7-a191-00501427852f','73a1c9ec-2ba2-408a-9aed-ec6c523ed507',
              '07d30d3e-e81a-44fa-b1dc-614d3594c62b','90aef56f-1f6e-4c73-b00c-44369ec5d22d');
update players set team_id = null, is_active = false where id = 'd24149e4-7ca3-429d-83a1-39e3cc813f7a';
-- b) the 30 new former-player rows -> inactive (stay on Breiðablik)
update players set is_active = false
 where team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'
   and id in (select micropulse_player_id from catapult_athlete_map where match_method = 'manual'
              and catapult_athlete_name in ('Guðmundur M.','Arnor Sveinn A.','Benedikt W.','Gunnlaugur G.','Klaemint O.',
              'Oliver Si.','Oliver St.','Jason Dadi S.','Alex Freyr E.','Daniel O.','Stefan Ingi S.','Eythor Aron W.',
              'Damir M.','Benjamin S.','Petur Theodor A.','Gunnlaugur G. (2)','Bjartur J.','Dagur Dan T.','Þór W.',
              'Patrik J.','Tobias T.','Viktor Elmar G.','Isak Snær Þ.','Tomas Orri R.','Alexander Helgi S.',
              'Arnar Númi G.','Gisli E.','Agust Edvald H.','Solvi Snaer G.','Tumi G'));
