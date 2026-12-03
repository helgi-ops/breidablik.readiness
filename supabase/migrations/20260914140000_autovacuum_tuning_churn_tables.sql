-- Per-table autovacuum tuning for high-churn tables (root-cause fix for the Disk IO alert).
--
-- Diagnosis: pg_stat_user_tables showed last_autovacuum / last_autoanalyze = NULL on EVERY
-- table, i.e. autovacuum had never fired since the database was created. With the default
-- scale_factor of 0.20, a 15k-row table must accumulate ~3k dead tuples before autovacuum
-- triggers, so these frequently-written tables drifted into bloat + stale planner stats
-- between (rare) triggers, steadily inflating disk IO.
--
-- Fix: lower the thresholds ONLY on the hot, frequently-written tables so autovacuum keeps
-- them lean and their statistics fresh. Trigger point becomes ~5% of rows + 100. Frequent
-- small vacuums are far cheaper in IO than the read amplification of a bloated table, and
-- keep the query planner honest. Static/rarely-written tables are left on defaults.
--
-- Reversible: ALTER TABLE <t> RESET (autovacuum_vacuum_scale_factor, ...); restores defaults.

ALTER TABLE public.readiness_entries            SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_analyze_scale_factor = 0.05, autovacuum_vacuum_threshold = 100, autovacuum_analyze_threshold = 100);
ALTER TABLE public.stage4_decisions             SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_analyze_scale_factor = 0.05, autovacuum_vacuum_threshold = 100, autovacuum_analyze_threshold = 100);
ALTER TABLE public.player_microdose_plan_locks  SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_analyze_scale_factor = 0.05, autovacuum_vacuum_threshold = 100, autovacuum_analyze_threshold = 100);
ALTER TABLE public.rpe_notification_log         SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_analyze_scale_factor = 0.05, autovacuum_vacuum_threshold = 100, autovacuum_analyze_threshold = 100);
ALTER TABLE public.checkin_notification_log     SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_analyze_scale_factor = 0.05, autovacuum_vacuum_threshold = 100, autovacuum_analyze_threshold = 100);
ALTER TABLE public.player_external_load_daily   SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_analyze_scale_factor = 0.05, autovacuum_vacuum_threshold = 100, autovacuum_analyze_threshold = 100);
ALTER TABLE public.player_drill_load            SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_analyze_scale_factor = 0.05, autovacuum_vacuum_threshold = 100, autovacuum_analyze_threshold = 100);
ALTER TABLE public.athlete_decision_history     SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_analyze_scale_factor = 0.05, autovacuum_vacuum_threshold = 100, autovacuum_analyze_threshold = 100);
