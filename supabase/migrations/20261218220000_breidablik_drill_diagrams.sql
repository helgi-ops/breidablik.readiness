-- Breiðablik: a diagram for each drill that had none (24), drawn in the SSG guide's look (public/drills/ssg:
-- to scale on a 105 × 68 m pitch, team A orange, team B white, keepers yellow, floaters pink; length goes goal to goal).
-- Only rows without a diagram are filled; nothing else on the drill changes except the S12–S14 text, which now
-- reads 25 × 30 m like the drill name and the pitch (20261218210000/211000). Applied 2026-12-18 at the coach's request.
update drill_library d set diagram_url = v.url, updated_at = now()
from (values
  ('L14', '/drills/ssg/l14-11v11-full-pitch.svg'),
  ('M24', '/drills/ssg/m24-ssg-11v11-60x38.svg'),
  ('M25', '/drills/ssg/m25-11v11-60x66.svg'),
  ('M26', '/drills/ssg/m26-8v8-42x40.svg'),
  ('M27', '/drills/ssg/m27-8v8-52-5-x-36-m.svg'),
  ('M28', '/drills/ssg/m28-8v8-67x40m.svg'),
  ('P08', '/drills/ssg/p08-possession-9v9-3-38x38.svg'),
  ('P12', '/drills/ssg/p12-8v8-1-3-battar-3x90-sek-36x32m.svg'),
  ('P13', '/drills/ssg/p13-possesion-7v7-3-gk-40x30.svg'),
  ('P14', '/drills/ssg/p14-possession-11v11-an-gk-50x22-hapressa.svg'),
  ('P15', '/drills/ssg/p15-possession-bd-9v9-gk-50-22m-hapressa.svg'),
  ('P17', '/drills/ssg/p17-possession-8v8-2-38x38.svg'),
  ('S12', '/drills/ssg/s12-ssg-5v5-25x30.svg'),
  ('S13', '/drills/ssg/s13-ssg-4v4-25x30.svg'),
  ('S14', '/drills/ssg/s14-ssg-6v6-25x30.svg'),
  ('S15', '/drills/ssg/s15-ssg-5v5-gk-32-26-hapressa.svg'),
  ('S16', '/drills/ssg/s16-ssg-6v6-gk-32-26-hapressa.svg'),
  ('P11', '/drills/ssg/p11-possession-10v7-1-40x30.svg'),
  ('P16', '/drills/ssg/p16-8v8-7j-2-a-endum-3-i-midju-4v4-a-hvorum-helming-16-3-16x25.svg'),
  ('G01', '/drills/ssg/g01-uppspil-og-hapressa-44x40-6-spila-ut-fra-marki.svg'),
  ('T01', '/drills/ssg/t01-3-a-2-4-centers-3x4min-67x40m.svg'),
  ('R01', '/drills/ssg/r01-3-lida-reitur-9-x-9-m.svg'),
  ('R03', '/drills/ssg/r03-guardiola-reitur-4x75sek-18x14metrar.svg'),
  ('R02', '/drills/ssg/r02-dynamic-boxes-2-reitir-8v2-1-9v2-1-7x7metrar.svg')
) as v(code, url)
where d.team_id = '94b52a06-0b83-48da-8664-639ec3486a0c' and d.drill_code = v.code
  and d.deleted_at is null and d.diagram_url is null;

update drill_library set description = replace(description, '30 × 25 m', '25 × 30 m'), updated_at = now()
where team_id = '94b52a06-0b83-48da-8664-639ec3486a0c' and drill_code in ('S12', 'S13', 'S14')
  and deleted_at is null and description like '%30 × 25 m%';
