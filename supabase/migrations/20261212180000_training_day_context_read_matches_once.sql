-- ─────────────────────────────────────────────────────────────────────────
-- v_training_day_context / v_training_day_context_team — same rows, less work
--
-- The view names every day of every set-up week (MD, MD+1, MD-1 … MD-4, OTHER)
-- from the week's matches. It used to look the matches up again for every day
-- and every column: four correlated reads of v_week_matches per day, repeated
-- wherever the column was used in days_since_prev / days_to_next / md_day. A
-- read of the whole view cost ~166,000 pages for 455 rows, and each of those
-- reads carried its own copy of the row-level security rules, so even the
-- one-day read behind the coach's Today spent most of its time being planned.
--
-- Now each week's matches are read once and the seven days pick from that list.
--
-- Nothing else changes:
--   * the rules for prev/next match and md_day are the ones that were here;
--   * the caller's row-level security still applies (security_invoker);
--   * v_week_matches stays the only place that decides what a match is.
-- If a week ever holds two matches on one date, match_id now breaks the tie, so
-- the same id comes back every time (the old view returned either one).
--
-- team_id is added as the last column of the base view, so the team view reads
-- it from there instead of joining coach_week_setup a second time.
-- ─────────────────────────────────────────────────────────────────────────

create or replace view public.v_training_day_context
with (security_invoker = true) as
select cws.id                           as week_setup_id,
       cws.week_start_date,
       cws.week_type,
       d.day_date                       as date,
       p.match_id                       as prev_match_id,
       p.match_date                     as prev_match_date,
       n.match_id                       as next_match_id,
       n.match_date                     as next_match_date,
       d.day_date - p.match_date        as days_since_prev,
       n.match_date - d.day_date        as days_to_next,
       case
         when n.match_date = d.day_date then 'MD'::text
         when d.day_date - p.match_date = 1 then 'MD+1'::text
         when n.match_date - d.day_date between 1 and 4
           then 'MD-'::text || (n.match_date - d.day_date)::text
         else 'OTHER'::text
       end                              as md_day,
       cws.team_id
from public.coach_week_setup cws
cross join lateral (
  select cws.week_start_date + gs.i as day_date
  from generate_series(0, 6) gs(i)
) d
-- The week's matches, read once.
left join lateral (
  select array_agg(wm.match_id   order by wm.match_date, wm.match_id) as ids,
         array_agg(wm.match_date order by wm.match_date, wm.match_id) as dates
  from public.v_week_matches wm
  where wm.week_setup_id = cws.id
) m on true
-- Latest match on or before the day.
left join lateral (
  select u.match_id, u.match_date
  from unnest(m.ids, m.dates) u(match_id, match_date)
  where u.match_date <= d.day_date
  order by u.match_date desc, u.match_id
  limit 1
) p on true
-- First match on or after the day.
left join lateral (
  select u.match_id, u.match_date
  from unnest(m.ids, m.dates) u(match_id, match_date)
  where u.match_date >= d.day_date
  order by u.match_date, u.match_id
  limit 1
) n on true
order by cws.week_start_date, d.day_date;

create or replace view public.v_training_day_context_team
with (security_invoker = true) as
select tdc.team_id,
       tdc.week_setup_id,
       tdc.week_start_date,
       tdc.week_type,
       tdc.date,
       tdc.prev_match_id,
       tdc.prev_match_date,
       tdc.next_match_id,
       tdc.next_match_date,
       tdc.days_since_prev,
       tdc.days_to_next,
       tdc.md_day
from public.v_training_day_context tdc;
