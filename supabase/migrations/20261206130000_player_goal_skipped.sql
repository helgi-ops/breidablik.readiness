-- "Skip the goal" (2026-12-06, the coach's call): a player who does not want an 8-week goal can skip it on
-- "Set up your training", and the coach sees it in the players' choices table (goal requests page).
-- Additive: one nullable column + two new event kinds. Cleared when the player starts a goal or moves team.

alter table public.player_strength_picks
  add column if not exists goal_skipped_at timestamptz;

comment on column public.player_strength_picks.goal_skipped_at is
  'When the player chose "Skip the goal" (no 8-week goal for now); null = not skipped. Cleared when they start a goal.';

-- No DB function references these tables or the constraint (checked in pg_proc, 2026-12-06).
alter table public.player_strength_pick_events
  drop constraint if exists player_strength_pick_events_kind_check;
alter table public.player_strength_pick_events
  add constraint player_strength_pick_events_kind_check check (kind = any (array[
    'picked', 'coach_set', 'locked', 'unlocked', 'enabled', 'disabled', 'goal_set', 'goal_locked', 'goal_unlocked',
    'test_on', 'test_off', 'player_out', 'player_in', 'goal_skipped', 'goal_unskipped'
  ]::text[]));
