-- Demo videos for the strength engine's exercises that had none (2026-12-06, the coach's go-ahead).
-- Global rows (owner_team_id NULL) so /api/player/exercise-videos serves them; names match the engine
-- library (exerciseLibrary.ts) after the player app's name folding, so no alias is needed.
-- Each URL was checked to exist (YouTube oEmbed) and its title to name the exercise. Idempotent.
insert into public.exercise_library (name, name_is, exercise_type, category, sport, is_bilateral, video_url)
select v.name, v.name_is, 'strength', v.category, 'general', v.is_bilateral, v.video_url
from (values
  ('Single-Leg Box Jump', 'Einfætt boxstökk', 'plyometric', false, 'https://www.youtube.com/watch?v=w5PUa6QYpe0'),
  ('Med Ball Scoop Throw', 'Med-ball lyftukast (vertical)', 'plyometric', true, 'https://www.youtube.com/watch?v=LcwfLuXjKg4'),
  ('Safety Bar Squat', 'Safety-bar hnébeygja', 'compound', true, 'https://www.youtube.com/watch?v=HPRpKD4oP4c'),
  ('Belt Squat', 'Beltishnébeygja', 'compound', true, 'https://www.youtube.com/watch?v=qcM16Goe0wQ'),
  ('B-Stance RDL', 'B-stance RDL (einfótar-biased)', 'compound', false, 'https://www.youtube.com/watch?v=hu0maV4nzwo'),
  ('Front-Foot-Elevated Split Squat', 'Fram-fótur-hækkaður split squat', 'compound', false, 'https://www.youtube.com/watch?v=GfSPDkvevlU'),
  ('Split Squat', 'Split squat', 'compound', false, 'https://www.youtube.com/watch?v=u705lnY8CBc'),
  ('Copenhagen ISO', 'Copenhagen ISO (hald)', 'isolation', false, 'https://www.youtube.com/watch?v=R4_i_pD1C4w'),
  ('Chest-Supported Row', 'Róður með bringu á bekk', 'compound', true, 'https://www.youtube.com/watch?v=0-DXJiceG-0'),
  ('Yuri (Standing Horizontal Hip Drive)', 'Yuri (lárétt mjaðmaýting standandi)', 'sprint', false, 'https://www.youtube.com/watch?v=dDtWZ2GVrqw')
) as v(name, name_is, category, is_bilateral, video_url)
where not exists (
  select 1 from public.exercise_library e where e.owner_team_id is null and lower(e.name) = lower(v.name)
);
