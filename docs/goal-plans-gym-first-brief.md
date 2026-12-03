# Brief: goal plans gym-first, with an optional 3-minute pitch slot

**For:** Claude Code. **Owner:** Helgi. **Date:** 2026-12-03.

## Why

Players can't be asked to do extra work on the pitch (session C on an off day, a 15–20 min session A). In practice
everything has to happen in the gym. The one exception worth keeping is a short pitch drill for the goals the gym
cannot train: top speed, acceleration and braking. Whether the football coach gives the players **3 minutes of the
team session** for it is still being agreed, so it must be a **team switch**, off by default.

## Target model (all 7 goals)

| Goal | Gym part (B — inside the team strength session) | Pitch slot (only when the team switch is ON: 3 min in the team warm-up on the speed day) |
|---|---|---|
| Top speed | today's B (hip extension, Nordic, RDL, fast lifts) | flying sprints, 2–3 × 20–30 m fly |
| Acceleration | today's B (technique strength); sled push/pull in the gym if the team has a sled | starts, 3 × 10–20 m |
| Braking | today's B + the landings / eccentric now in A and C | accelerate → stop within 5 m, 3–4 reps |
| Vertical jump | today's B + the hops now in A (hops, box jumps, drop jumps all fit in a gym) | none |
| Max strength, Explosive, Strength + power | unchanged (already gym-only) | none |

Rules:

1. **Session C goes, for every goal and level.** Nothing on an off day.
2. **Session A** becomes the pitch slot: max **3 minutes**, one drill, in the team warm-up, speed day only
   (`WHEN.speed_day`), never MD-1 / MD+1. Exists only when the team switch is ON. Doses above are the ceiling; keep each
   week's progression but cut to fit 3 minutes (reps × distance + walk-back).
3. **Switch OFF** (default): top speed / acceleration / braking keep only their gym part. Jump moves its hops into B.
   The goal card must say plainly what is missing: "Top speed needs sprinting. Your team has no pitch slot, so this
   plan trains the muscles behind speed in the gym; your speed is measured from training (Catapult)."
4. **Tests that needed the pitch:**
   - Top speed test → when the switch is OFF, read the player's max velocity from Catapult training/match data in the
     test week (the daily `max_velocity`); say so on the card. When ON, keep the timed test in the slot.
   - Braking cut test → same: OFF = no timed test; the outcome uses IMA decel counts per minute from training (shown,
     not judged). ON = keep it.
   - CMJ test is a force-plate test in the gym already; unchanged.
5. **Running plans:** the new structure applies from the plan's next week; weeks already done stay as logged. No
   restart, no change of week number. Paused plans pick it up when they resume.
6. **One main goal** and the injury-prevention add-ons rule (`mainGoalRule.ts`) are unchanged.

## Team switch

- `teams.goal_pitch_slot boolean not null default false` — migration, saved under `supabase/migrations/` (CLAUDE.md).
- Coach toggle on /coach/strength under the send-mode picker: "3 minutes in the team warm-up for goal drills
  (top speed, acceleration, braking)". Log changes with a reason, like the send-mode change (`logTeamModeChange`).
- Read where the plan is built (`goalPlan/index.ts` + the four pitch-goal files) and passed down; the gym merge
  (`gymForSession.ts`, `today.ts`) needs no change other than B now carrying the moved blocks.

## Where in code

- `src/lib/micropulse/goalPlan/topSpeed.ts`, `acceleration.ts`, `braking.ts`, `jump.ts`, `qualityPlans.ts` — week
  tables: drop `sessionC`/`sessC`/`offSeason`; A → `pitchSlot(...)` gated by the switch, `minutes: 3`.
- `goalPlan/common.ts` — `WHEN.speed_day` text: "3 minutes in the team warm-up …"; remove `off_day` use.
- `goalPlan/index.ts:311` and `today.ts:508/627` read slot C — simplify.
- `PlayerGoalSheet.tsx` / `PlayerGoalTodayCard.tsx` — plan preview and card: no C; A shown only when ON; the OFF line
  from rule 3.
- Tests: `goldenWeeks.test.ts`, `goalPlanLevels.test.ts`, `today.test.ts`, `sessionOrder.test.ts` will change —
  update the golden weeks deliberately, and add: switch OFF → no A, no C in any week of any goal; switch ON → A ≤ 3 min
  and only on the speed day; jump has no pitch session either way.

## Explainability (CLAUDE.md five questions)

Each goal card keeps its sources (`qualityWhy.ts`). Verdict-first on the card ("Week 3 of 8 · gym today"); the
missing-sprint line above is the plain "why" when the switch is OFF. Rules decide; no AI.

## Done when

Migration applied + saved; toggle on /coach/strength with logged changes; no session C anywhere; A only with the switch
ON and ≤ 3 min; tests updated and green; `npx eslint` clean on touched files; typecheck passes.
