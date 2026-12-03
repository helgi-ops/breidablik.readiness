-- Remove duplicate UNIQUE constraints (Supabase advisor: duplicate_index, constraint-backed half).
--
-- Follow-up to 20260914120000. Each of these tables carries TWO byte-for-byte identical
-- UNIQUE constraints on the same columns. The redundant one still costs write IO on every
-- INSERT/UPDATE (readiness_entries and stage4_decisions are written once per player per day).
-- The identical twin left in place enforces exactly the same rule, so uniqueness is preserved.
--
-- Verified before dropping: no application code (outside supabase/migrations) references any
-- of these constraint names, so column-based ON CONFLICT (player_id, entry_date) upserts are
-- unaffected. Reversible: re-add with ALTER TABLE ... ADD CONSTRAINT <name> UNIQUE (...).

-- readiness_entries: keep readiness_entries_player_id_entry_date_key
ALTER TABLE public.readiness_entries
  DROP CONSTRAINT IF EXISTS readiness_entries_player_date_unique;

-- stage4_decisions: keep stage4_decisions_player_id_entry_date_key
ALTER TABLE public.stage4_decisions
  DROP CONSTRAINT IF EXISTS stage4_decisions_player_date_uniq;

-- microdose_template_variants: keep microdose_template_variants_uniq
ALTER TABLE public.microdose_template_variants
  DROP CONSTRAINT IF EXISTS microdose_template_variants_unique;
