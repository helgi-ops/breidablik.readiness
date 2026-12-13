-- Exercise-template assignments (player_template_assignments): coaches see and change ONLY their own
-- teams' rows.
--
-- The old policy `pta_coach_all` let ANY user whose profile role was COACH / ADMIN / STAFF read and write
-- EVERY team's assignments (no team check). The new policy is scoped like the other coach tables:
--   • read / change a row when its team is one you coach, OR the player is on a team you coach
--     (players.team_id), OR the player is reachable through an active membership / data grant
--     (player_accessible_to_current_coach) — team_id is nullable and older rows have it empty;
--   • a written row must be for such a player, and its team_id must be empty or a team you coach;
--   • elevated staff (staff_users.role = 'staff') keep full access, as on session_rpe_entries.
-- The player's own read policy (player_template_assignments_sel_authenticated_merged) is unchanged.

drop policy if exists pta_coach_all on public.player_template_assignments;

create policy pta_coach_team on public.player_template_assignments
  for all to authenticated
  using (
    (select public.is_elevated_staff())
    or team_id in (select public.coach_team_ids())
    or player_id in (select pl.id from public.players pl where pl.team_id in (select public.coach_team_ids()))
    or public.player_accessible_to_current_coach(player_id)
  )
  with check (
    (select public.is_elevated_staff())
    or (
      (team_id is null or team_id in (select public.coach_team_ids()))
      and (
        player_id in (select pl.id from public.players pl where pl.team_id in (select public.coach_team_ids()))
        or public.player_accessible_to_current_coach(player_id)
      )
    )
  );
