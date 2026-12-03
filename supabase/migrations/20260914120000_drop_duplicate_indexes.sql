-- Drop provably-redundant duplicate indexes (Supabase performance advisor: duplicate_index).
--
-- Motivation: a "running out of Disk IO budget" alert on the small compute tier.
-- Every index must be maintained on every INSERT/UPDATE/DELETE, generating WAL + dirty
-- pages that are checkpointed to disk. These indexes are byte-for-byte duplicates of a
-- constraint-backed index on the SAME columns, so they add write IO for zero read benefit.
-- stage4_decisions and readiness_entries are written once per player per day, so their
-- redundant copies were the biggest ongoing waste.
--
-- Safety rule applied: only indexes that do NOT back a UNIQUE/PK constraint are dropped
-- (verified via pg_constraint.conindid). The constraint-backed twin is kept, so every
-- uniqueness guarantee ("one row per player per day", unique user_id, etc.) is preserved.
--
-- Reversible: the original CREATE statement for each dropped index is kept in a comment.

-- microdose_decisions: redundant unique index, kept microdose_decisions_one_per_day (constraint)
-- CREATE UNIQUE INDEX ux_microdose_decisions_player_entry_date ON public.microdose_decisions USING btree (player_id, entry_date)
DROP INDEX IF EXISTS public.ux_microdose_decisions_player_entry_date;

-- players: redundant unique index, kept players_user_id_key (constraint)
-- CREATE UNIQUE INDEX players_user_id_uq ON public.players USING btree (user_id)
DROP INDEX IF EXISTS public.players_user_id_uq;

-- readiness_entries: redundant unique index, kept readiness_entries_player_date_unique (constraint)
-- CREATE UNIQUE INDEX readiness_unique_player_day ON public.readiness_entries USING btree (player_id, entry_date)
DROP INDEX IF EXISTS public.readiness_unique_player_day;

-- stage4_decisions: three redundant copies on (player_id, entry_date), kept the two
-- constraint-backed uniques (stage4_decisions_player_date_uniq / _player_id_entry_date_key)
-- CREATE INDEX idx_stage4_decisions_player_date ON public.stage4_decisions USING btree (player_id, entry_date)
DROP INDEX IF EXISTS public.idx_stage4_decisions_player_date;
-- CREATE INDEX stage4_decisions_player_date_idx ON public.stage4_decisions USING btree (player_id, entry_date)
DROP INDEX IF EXISTS public.stage4_decisions_player_date_idx;
-- CREATE UNIQUE INDEX stage4_decisions_player_day_ux ON public.stage4_decisions USING btree (player_id, entry_date)
DROP INDEX IF EXISTS public.stage4_decisions_player_day_ux;

-- week_plans: redundant unique index, kept week_plans_team_id_day_date_key (constraint)
-- CREATE UNIQUE INDEX week_plans_team_day_uq ON public.week_plans USING btree (team_id, day_date)
DROP INDEX IF EXISTS public.week_plans_team_day_uq;

-- NOTE (not done here — needs a DROP CONSTRAINT, left for review):
--   readiness_entries still has two IDENTICAL constraint-backed unique indexes
--     (readiness_entries_player_date_unique, readiness_entries_player_id_entry_date_key)
--   microdose_template_variants has two identical unique constraints
--     (microdose_template_variants_uniq, microdose_template_variants_unique)
--   stage4_decisions still has two identical constraint-backed uniques.
--   One of each is redundant but removing it means dropping a constraint, so it is
--   deferred to a reviewed follow-up rather than bundled with these safe index drops.
