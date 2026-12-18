# Brief: test profile — did the goal work, real change, CMJ strategy

Helgi, 2026-12-18 ("Gerðu 1, 2 og 3"). Engine + tests written (Cowork). Code builds loaders + UI.

## Why

Tests are the yardstick for a player's capacity and for whether training works (Bok et al. 2026). MicroPulse already
profiles players from VALD (IMTP, CMJ, DSI, NordBord, ForceFrame) and sets goals from it. Three things close the loop:

1. **Did the goal work?** — before vs after on the goal's own tests.
2. **Is a change real?** — against the test's normal noise, not "any number that went up".
3. **How he jumps** — fast/slow, high/low, long braking → a more precise training focus than DSI alone.

## What exists now

`src/lib/micropulse/testProfile/index.ts` (pure) + `__tests__/testProfile.test.ts` (10 tests).

- `realChange(metric, before, after, {pairs?, squadSdPct?})` → band (real / likely / within noise, better or worse),
  worthwhile (≥ 0.2 × squad SD), the value the next test must reach to read "real", bilingual sentence.
  Typical error: from repeat pairs (≥ 10 pairs ≤ 14 days apart) when available, else provisional
  max(1.5 × within-session trial CV, floor). Breiðablik trial CVs measured 2026-12-18 (CMJ height 2.6 %, RSImod
  5.8 %, time to take-off 4.6 %, braking time 6.0 %, impulse 1.1 %, take-off speed 0.8 %, power/kg 1.9 %).
- `goalOutcome({quality, startDate, today, tests})` → achieved / partly / no change / worse / too early (< 4 weeks)
  / no retest / no baseline; primary + guard metrics per goal (`GOAL_METRICS`); verdict, facts, next step.
- `cmjSquadCuts(squad)` + `cmjStrategy(score, cuts)` → efficient / slow strategy / low output / low and slow, plus
  long braking; facts and a training focus.

## Breiðablik now (Dec 2026 CMJ, mean of 2 best trials, squad thirds)

- Efficient: Jónatan, Höskuldur, Anton Ari, Stefan, Kristinn, Danijel, Viktor, Hlynur, Davíð, Ásgeir.
- Slow strategy (high but slow): Valgeir, Birkir, Dagur, Anton Logi.
- Low output (quick but low): Gabríel, Bjartur, Óli Valur, Þorleifur.
- Low and slow: Ívar, Orri, Andri.
- Worth a coach look (strategy vs goal): Dagur and Anton Logi have max-strength goals but jump high and slowly
  (reactive work may pay more); Ívar and Orri have explosive goals but are low and slow (strength first?);
  Þorleifur's explosive goal vs a low-output jump. Shown as a prompt, never auto-changed.
- Goals started 14 Dec and end 7 Feb 2027 → **retest window ~1–7 Feb**. The Dec battery is the baseline.

## To do (Code)

1. **Loaders** (`testProfile/loader.ts`): CMJ score = mean of the 2 best valid trials per test
   (`vald_forcedecks_results`); IMTP rel peak + RFD100 (`vald_test_metrics`, failed trials already filtered); DSI from
   the existing `loadDsiForTeam`; sprints from `player_fitness_test`; NordBord/ForceFrame from their tables. Repeat
   pairs: same player, same test, ≤ 14 days apart, no goal start in between.
2. **Player profile / goal sheet:** goal card shows `goalOutcome` (verdict → facts → next step), and from week 6
   "Due a retest". Each test value shows its `realChange` badge vs the previous test.
3. **CMJ strategy** on the player profile and on the goal suggestion screen: verdict + facts + training focus; and a
   soft note when the strategy and the goal disagree ("jumps high but slowly — reactive work may pay more than max
   strength"). The coach decides; nothing changes automatically.
4. **Team view:** a table of goal outcomes after the Feb retest (achieved / partly / no change).
5. Never the readiness colour. Citations: Hopkins 2000/2004, Weir 2005, Bok 2026 (add keys to ruleRefs if missing).

## Done when

Typecheck, tests, build green; Breiðablik's Dec strategies match the list above; goal cards show "no retest yet"
until February.
