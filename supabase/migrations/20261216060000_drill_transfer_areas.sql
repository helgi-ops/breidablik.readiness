-- Drills played on more than one area, with a run across when the ball is won (2026-12-16, coach: P11 is two 40 x 30 m
-- areas; the seven who win the ball and the seven who lose it run over to the other one). The pitch size and the m² per
-- player stay those of ONE area — the space while the ball is in play — and this says how many areas there are, so the
-- explanation names the runs between them and does not compare the drill with one-area drills. Null = one area.
alter table public.drill_library
  add column if not exists transfer_areas smallint;

alter table public.drill_library drop constraint if exists drill_library_transfer_areas_check;
alter table public.drill_library
  add constraint drill_library_transfer_areas_check check (transfer_areas is null or transfer_areas between 2 and 4);

comment on column public.drill_library.transfer_areas is
  'How many areas of field_length_m x field_width_m the drill is played on, with a run across between them. Null = one area.';

-- P11 in Breiðablik's library.
update public.drill_library
set transfer_areas = 2,
    description = 'Possession 10v7 with 1 floater on two 40 × 30 m areas. When the seven win the ball they play it over to the other area, where three team-mates wait, and seven from the team that lost it run across to press. 1200 m² per area, about 67 m² per player in play incl. the floater.'
where id = '93ff8550-83ad-4104-9361-31b6601874fb'
  and team_id = '94b52a06-0b83-48da-8664-639ec3486a0c';
