# Brief: the training week vs the match (running + movement in match-equivalents)

Helgi, 2026-12-18. Engine + tests written (Cowork); Code wires it into the week view.

## Why

The drill types (mechanical / locomotive / mixed, `drillIntensity/stimulus.ts`) say what each drill gave. Coaches also
need the week as a whole: did training give the players match-level **running** and **movement**?

Breiðablik 2026 (in-season, Jul–Oct; analysis 2026-12-18, IMA + GPS only, no FMP):

| | High-speed running from training | Hard movements (IMA) from training |
|---|---|---|
| Typical in-season week | 0.2–0.9 matches | 1.1–2.9 matches |
| Worst weeks (24 Aug, 14 Sep, 12 Oct) | 0.22–0.31 | 1.2–2.1 |
| Pre-season week 7 Dec | 1.38 | 2.87 |

Movement is always covered; **running is the gap**. The locomotive day often did not give match-level running, and
players who did not play the match got almost none that week.

## What exists now

`src/lib/micropulse/drillIntensity/weekExposure.ts` (pure) + `__tests__/weekExposure.test.ts` (4 tests).

- Per player per week: training high-speed running (bands 5+6) ÷ his match HSR per 90, and training hard IMA
  (accel + braking + CoD, medium + high — same as `hardIma.ts`) ÷ his match's per 90. The match is kept apart
  ("+ N from the match").
- `short_on_running`: training running < 0.5 match (< 1.0 for a player with < 45 match minutes that week).
  Movement is shown, not judged. Lines are MicroPulse's.
- Gates: 2+ training sessions in the week; 3+ matches of 45+ min for his match level (same as `stimulus.ts`).
- Team: verdict → 2–3 facts → counterfactual ("about N m more high-speed running each, e.g. a large-sided game or
  tempo runs") → confidence. Citations `WEEK_EXPOSURE_CITATIONS` (Malone 2018; Bok 2026).

## To do (Code)

1. **Loader** next to `weekLoader.ts`: the week's `player_external_load_daily` rows (one per player-day, catapult >
   manual), match flags + minutes from `match_player_minutes`, match rates from the existing `ownMatchRate` (×90).
   Hard IMA from `DAY_IMA_COLS` via the same band sum as `hardIma`.
2. **Week view** (`drillIntensity/week.ts` surface): add a header strip per week —
   verdict (layer 0); facts (layer 1): "Training: 0.4 matches of running · 1.9 of movement"; "Show details": per
   player table (running / movement / match minutes / status / missing m). Non-starters first.
3. **Before the week ends** (the useful part): on Wed/Thu show "so far" with the days left before MD; a player short on
   running is a prompt for the MD-3/MD-2 locomotive drill or a top-up for non-starters.
4. Never the readiness colour. No new DB columns.

## Done when

Typecheck, tests, build green; week view shows the strip for Breiðablik's weeks; numbers match the table above
(±0.05) for 24 Aug, 14 Sep, 5 Oct and 7 Dec.
