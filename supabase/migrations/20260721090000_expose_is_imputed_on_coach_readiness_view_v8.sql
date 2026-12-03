-- Surface imputation provenance on the canonical verdict view.
--
-- WHY: v_coach_readiness_today_v8.final_color is the canonical verdict colour
-- (CLAUDE.md). The mp_apply_hybrid_readiness trigger correctly EXCLUDES imputed
-- rows from a player's 28-day personal baseline, but it still writes a colour and
-- a training_action onto the imputed row itself. Because this view did not expose
-- is_imputed, no downstream consumer could tell a verdict built from a real
-- check-in apart from one built from a rolling_10d_median estimate. On 2026-07-20
-- that was 21 of 24 verdicts on one club's dashboard.
--
-- This is the null-vs-zero rule in another form: an imputed entry is a claim about
-- the DATA ("he did not answer"), not about the ATHLETE. The colour stays — it is a
-- useful estimate — but consumers must now be able to say so.
--
-- Columns are appended at the end so CREATE OR REPLACE VIEW is non-breaking for
-- the ~30 existing consumers of this view.
create or replace view public.v_coach_readiness_today_v8 as
 SELECT re.id AS readiness_entry_id,
    re.player_id,
    p.full_name,
    p.team,
    p.team_id,
    p."position",
    re.entry_date,
    re.created_at,
    re.readiness,
    re.sleep,
    re.soreness,
    re.total_score,
    re.notes,
    re.sore_areas,
    re.computed_auto_flag AS final_flag,
    re.color AS final_color,
    re.computed_auto_reason AS final_reason,
    s.system_decision,
    s.coach_decision,
    s.final_decision,
    s.final_source,
    s.coach_note,
    s.locked,
    s.updated_at AS stage4_updated_at,
    re.fatigue_energy,
    re.sleep_quality,
    re.sleep_duration,
    re.stress_mood,
    re.muscle_soreness,
    COALESCE(re.is_imputed, false) AS is_imputed,
    re.imputed_method
   FROM readiness_entries re
     JOIN players p ON p.id = re.player_id
     LEFT JOIN stage4_decisions_final s ON s.player_id = re.player_id AND s.entry_date = re.entry_date
  WHERE p.is_active IS NOT FALSE;
