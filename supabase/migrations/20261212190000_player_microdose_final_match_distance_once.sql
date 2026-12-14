-- ─────────────────────────────────────────────────────────────────────────
-- v_player_today_microdose_final — same rows, less work
--
-- The player app asks this view for today's strength day on every open. The
-- days to the next match and since the last one were scalar subqueries, and
-- Postgres copies such a subquery into every place its value is used: md_day is
-- read again in training_system (eight times) and in the template join, so one
-- row planned dozens of copies, each with match_schedule's row-level security. The
-- plan was 2.9 MB of text for a single row and took longer to make than to run.
-- On a busy database the call hit the 8 s limit, and the player's plan of the
-- day was missing from the screen.
--
-- The two numbers are now found once per row (lateral aggregates). Rules,
-- columns, their order and the caller's row-level security are unchanged.
-- ─────────────────────────────────────────────────────────────────────────

create or replace view public.v_player_today_microdose_final
with (security_invoker = true) as
with d as (
  select v.player_id,
         v.day_date as entry_date,
         v.team_id,
         v.planned_focus,
         v.final_planned_day_type,
         v.readiness_flag,
         nxt.days_to_match,
         prv.days_since_match
  from public.v_player_daily_decision_v3 v
  -- Aggregates always give exactly one row, so neither join adds or drops one.
  cross join lateral (
    select min(ms.match_date - v.day_date) as days_to_match
    from public.match_schedule ms
    where ms.team_id = v.team_id and ms.match_date >= v.day_date
  ) nxt
  cross join lateral (
    select min(v.day_date - ms.match_date) as days_since_match
    from public.match_schedule ms
    where ms.team_id = v.team_id and ms.match_date < v.day_date
  ) prv
), resolved as (
  select d.player_id,
         d.entry_date,
         d.team_id,
         d.planned_focus,
         d.final_planned_day_type,
         d.readiness_flag,
         case
           when coalesce(d.planned_focus, '') ilike '%MD-5%' then 'MD-5'::text
           when coalesce(d.planned_focus, '') ilike '%MD+3%' then 'MD+3'::text
           when coalesce(d.planned_focus, '') ilike '%MD+2%' then 'MD+2'::text
           when coalesce(d.planned_focus, '') ilike '%MD+1%' then 'MD+1'::text
           when d.days_since_match is not null
                and d.days_since_match >= 1 and d.days_since_match <= 3
                and (d.days_to_match is null or d.days_to_match > 5)
             then 'MD+'::text || d.days_since_match::text
           when upper(coalesce(d.final_planned_day_type, '')) = 'OFF' then 'MD-1'::text
           when upper(coalesce(d.final_planned_day_type, '')) = 'RECOVERY' then 'MD-2'::text
           when coalesce(d.planned_focus, '') ilike '%POLISH / CALM%' then 'MD-2'::text
           when coalesce(d.planned_focus, '') ilike '%NEURAL / VELOCITY%' then 'MD-3'::text
           when coalesce(d.planned_focus, '') ilike '%FORCE%' and coalesce(d.days_to_match, 0) >= 5 then 'MD-5'::text
           when coalesce(d.planned_focus, '') ilike '%FORCE%' then 'MD-4'::text
           else 'GENERIC'::text
         end as md_day_resolved,
         case
           when upper(coalesce(d.final_planned_day_type, '')) in ('OFF', 'RECOVERY') then 'RED'::text
           when upper(coalesce(d.readiness_flag, '')) in ('RED', 'YELLOW', 'GREEN', 'GREEN_PLUS') then upper(d.readiness_flag)
           else 'GREEN'::text
         end as readiness_resolved
  from d
)
select r.player_id,
       r.entry_date,
       r.readiness_resolved                              as readiness_level,
       r.readiness_flag,
       r.planned_focus,
       r.final_planned_day_type,
       coalesce(l.md_day, r.md_day_resolved)             as md_day,
       case coalesce(l.md_day, r.md_day_resolved)
         when 'MD-5' then 'FORCE'::text
         when 'MD-4' then 'FORCE'::text
         when 'MD-3' then 'NEURAL_VELOCITY'::text
         when 'MD-2' then 'POLISH_CALM'::text
         when 'MD-1' then 'ACTIVATION_PRIMER'::text
         else 'POLISH_CALM'::text                        -- MD+1, MD+2, MD+3 and unplanned days
       end                                               as training_system,
       coalesce(l.plan_title, t.title)                   as plan_title,
       coalesce(l.plan_description, t.description)       as plan_description,
       coalesce(l.plan_structure, t.structure)           as plan_structure,
       l.locked_at,
       l.locked_at is not null                           as is_locked
from resolved r
left join public.player_microdose_plan_locks l
  on l.player_id = r.player_id and l.entry_date = r.entry_date
left join public.microdose_templates t
  on t.md_day = coalesce(l.md_day, r.md_day_resolved)
 and t.readiness_level = r.readiness_resolved
 and t.team_id = r.team_id;
