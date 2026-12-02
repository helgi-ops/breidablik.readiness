-- One-off cleanup of duplicate VALD raw tests (approved 2026-12-02).
--
-- Before 78c763d the ingestion key embedded the payload hash, so a changed VALD payload for the same
-- test inserted a second raw row (and a second set of normalized rows). On 2026-12-02 that doubled
-- 98 NordBord tests; 44 ForceDecks tests and 3 "unknown" tests were doubled in Mar/Jul 2026.
--
-- Keep the newest raw row per (team_id, vald_test_id); delete the older ones. The normalized tables
-- (vald_forcedecks_results / vald_nordbord_results / vald_forceframe_results) reference
-- vald_raw_tests ON DELETE CASCADE, so their duplicate rows go with them.
-- Checked before running: every kept row has >= as many normalized rows as the row it replaces, and
-- the same players; vald_test_metrics has no rows pointing at the deleted raw ids.

with ranked as (
  select id,
         row_number() over (partition by team_id, vald_test_id order by created_at desc, id desc) as rn
  from public.vald_raw_tests
  where vald_test_id is not null
)
delete from public.vald_raw_tests t
using ranked r
where t.id = r.id
  and r.rn > 1;
