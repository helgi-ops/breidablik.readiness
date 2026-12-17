-- Breiðablik: the coach asked to remove the drills from before 1 December 2026 that carry no pitch size.
-- Data only, and reversible: nothing is hard-deleted and no GPS number changes.

-- 1. The team's own library drills with no pitch size that were not run on or after 1 December (75 rows).
--    Undo: set deleted_at = null where deleted_at = '2026-12-17T12:00:00Z' for this team.
update public.drill_library d
set deleted_at = '2026-12-17T12:00:00Z'
where d.team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'
  and d.owner_type = 'team'
  and d.deleted_at is null
  and d.created_at < '2026-12-01'
  and (d.field_length_m is null or d.field_width_m is null)
  and not exists (
    select 1 from public.player_drill_load p
    where p.drill_id = d.id and p.session_date >= '2026-12-01'
  );

-- 2. Old untied small-sided periods whose name gives no pitch: set aside, so the SSG page stops offering them.
--    matched_by 'manual' with no drill survives a re-sync. Undo: set matched_by = null on the same rows.
update public.player_drill_load p
set matched_by = 'manual'
where p.team_id = '94b52a06-0b83-48da-8664-639ec3486a0c'
  and p.drill_id is null
  and p.matched_by is null
  and p.session_date >= '2026-09-01' and p.session_date < '2026-12-01'
  and p.period_name ~* '(ssg|[0-9]+ ?v ?[0-9]+)'
  and p.period_name !~* '[0-9]+ ?[x×] ?[0-9]+';
