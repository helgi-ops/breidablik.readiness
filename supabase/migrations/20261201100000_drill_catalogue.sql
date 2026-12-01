-- Drill catalogue 2027: every drill fully defined before it is run, a code that ties Catapult periods to it,
-- and the research it is based on. See src/lib/micropulse/drillCatalogue.ts.
--
-- Area per player stays the generated column from total_players. When outfield players are set, the trigger
-- keeps total_players = outfield_players + neutrals (keepers never counted: Riboli 2020; de Dios-Álvarez 2024),
-- so the value is computed, never typed. For games on goals the size class follows Herzig 2026:
-- S under 100 m² per player, M 100–200, L over 200.

alter table public.drill_library
  add column if not exists drill_code text,
  add column if not exists category_code text,
  add column if not exists outfield_players integer,
  add column if not exists neutrals integer,
  add column if not exists goalkeepers integer,
  add column if not exists goal_type text,
  add column if not exists touch_limit integer,
  add column if not exists marking text,
  add column if not exists offside boolean,
  add column if not exists rest_between_reps_s integer,
  add column if not exists coach_encouragement boolean,
  add column if not exists surface text,
  add column if not exists evidence_keys text[] not null default '{}',
  add column if not exists app_rule text not null default 'outfield+neutrals_excl_gk',
  add column if not exists variant_of uuid references public.drill_library(id) on delete set null;

alter table public.drill_library
  add constraint drill_library_drill_code_format check (drill_code is null or drill_code ~ '^[A-Z][0-9]{2,3}$'),
  add constraint drill_library_category_code_check check (category_code is null or category_code in ('W','R','P','S','M','L','T','D','F','H','V','G')),
  add constraint drill_library_outfield_players_check check (outfield_players is null or outfield_players between 1 and 30),
  add constraint drill_library_neutrals_check check (neutrals is null or neutrals between 0 and 10),
  add constraint drill_library_goalkeepers_check check (goalkeepers is null or goalkeepers between 0 and 2),
  add constraint drill_library_goal_type_check check (goal_type is null or goal_type in ('none','small_goals','full_goals','end_zone','gates')),
  add constraint drill_library_touch_limit_check check (touch_limit is null or touch_limit between 1 and 5),
  add constraint drill_library_marking_check check (marking is null or marking in ('zonal','man')),
  add constraint drill_library_rest_check check (rest_between_reps_s is null or rest_between_reps_s between 0 and 1800),
  add constraint drill_library_surface_check check (surface is null or surface in ('grass','artificial','indoor'));

-- One code per library: per team, and per coach for a coach's own drills.
create unique index if not exists drill_library_team_code_uniq
  on public.drill_library (team_id, drill_code)
  where deleted_at is null and drill_code is not null and team_id is not null;
create unique index if not exists drill_library_coach_code_uniq
  on public.drill_library (owner_coach_id, drill_code)
  where deleted_at is null and drill_code is not null and team_id is null and owner_coach_id is not null;
create index if not exists drill_library_variant_of_idx
  on public.drill_library (variant_of) where variant_of is not null;

create or replace function public.drill_library_catalogue_sync()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  app numeric;
begin
  if new.outfield_players is not null then
    new.total_players := new.outfield_players + coalesce(new.neutrals, 0);
  end if;

  if new.category_code in ('S', 'M', 'L')
     and new.total_players > 0 and new.field_length_m is not null and new.field_width_m is not null then
    app := new.field_length_m * new.field_width_m / new.total_players;
    new.category_code := case when app < 100 then 'S' when app <= 200 then 'M' else 'L' end;
  end if;

  if new.drill_code is not null and left(new.drill_code, 1) is distinct from new.category_code then
    raise exception using
      errcode = '23514',
      message = format('Drill code %s does not match category %s', new.drill_code, coalesce(new.category_code, '(none)')),
      hint = 'drill_code_category_mismatch';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_drill_library_catalogue_sync on public.drill_library;
create trigger trg_drill_library_catalogue_sync
  before insert or update on public.drill_library
  for each row execute function public.drill_library_catalogue_sync();

-- Category code for the drills that exist: set by category, games on goals by their area per player.
-- Drill codes are left for the coaches. updated_at is not touched by this backfill.
alter table public.drill_library disable trigger trg_drill_library_updated_at;
update public.drill_library set category_code = case category
    when 'ssg' then case
      when area_per_player_m2 is null then null
      when area_per_player_m2 < 100 then 'S'
      when area_per_player_m2 <= 200 then 'M'
      else 'L' end
    when 'possession' then 'P'
    when 'transition' then 'T'
    when 'finishing' then 'F'
    when 'running' then 'H'
    when 'warmup' then 'W'
    else null end
  where category_code is null and coalesce(sport, 'football') = 'football';
alter table public.drill_library enable trigger trg_drill_library_updated_at;

-- Per-period load: which bout of a drill a period was, and the drill code (for simple queries and exports).
alter table public.player_drill_load
  add column if not exists bout_no integer,
  add column if not exists drill_code text;

alter table public.player_drill_load
  add constraint player_drill_load_matched_by_check
  check (matched_by is null or matched_by in ('code', 'name', 'order', 'manual'));

create index if not exists player_drill_load_team_code_idx
  on public.player_drill_load (team_id, drill_code) where drill_code is not null;
