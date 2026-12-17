-- The coach (2026-12-17): the 10v10+GK game of 9 December 2026 was on the full pitch, not on L11's 85 x 61 m (a size estimated
-- in the SSG guide). 10v10+GK on 105 x 68 m is L14 "11v11 Full Pitch", so its 6 sets move from L11 to L14. Only the tie of
-- the rows changes: no GPS value and no drill is touched. L11 has no runs after this.
-- Undo: the same update the other way round for session_date = '2026-12-09'.
update public.player_drill_load
set drill_id = '94aaf107-1ed8-4757-b817-9fbe4ecc8db4', drill_code = 'L14'
where team_id = '94b52a06-0b83-48da-8664-639ec3486a0c' and session_date = '2026-12-09'
  and drill_id = '4609e507-6678-4f09-936b-174ad4aa9915' and matched_by = 'manual';
