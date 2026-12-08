# Fitness tests in the Periodization Hub

The hub and Conditioning use **one list of tests and one reading of results** (2026-11-11).

## One list

`AEROBIC_TESTS` in `src/lib/micropulse/periodization/testingSchedule.ts` is built from the shared registry
`FITNESS_TESTS` (`src/lib/micropulse/load/fitnessTests.ts`): the aerobic tests Conditioning records.

| Test | Key | What the number gives the plan |
|---|---|---|
| 30-15 IFT (default) | `ift_30_15` | VIFT for %VIFT intervals; MAS from it is an estimate (× 0.86, Buchheit 2008) |
| Yo-Yo IR1 / IR2 | `yo_yo_ir1`, `yo_yo_ir2` | A distance: a capacity trend, no running speed |
| Beep test (20 m MSFT) | `msft_beep` | MAS from the final running speed |
| VAMEVAL / UMTT | `mas_vameval` | MAS directly |
| 4-min max run (the club's test) | `mas_run_4min` | MAS = distance ÷ 4 (approximate: shorter than the validated 5 min) |
| 5-min max run | `mas_run_5min` | MAS = distance ÷ 5 (Berthon 1997) |
| 6-min max run | `mas_run_6min` | MAS = distance ÷ 6 |
| 1000 m with turns (10 × 100 m) | `mas_tt_1000_shuttle` | Time → MAS ≈ 1000 m ÷ time. **Approximation** (no study validates it): shown with "≈", no benchmark band, a MAS "estimate", no Critical Speed effort |
| 1200 / 1600 / 2000 m time trial | `mas_tt_1200`, `mas_tt_1600`, `mas_tt_2000` | Time → MAS = average speed × (0.766 + 0.117 × km) (Bellenger 2015: × 0.906 / 0.953 / 1.00) |

Time trials are stored in seconds (`result_unit` `s`, `time_s` + `distance_m` filled), typed as min:sec or
seconds (`parseFitnessResult`) and shown as min:sec (`formatFitnessResult`); a lower time is the better trend.

History: 2026-11-27 (f36f762) made a 6-min run the MAS run and hid the 4-min run; 2026-11-29 restored the 4-min
run as the club's test, kept the 6-min run and added the 5-min run, the 1000 m shuttle and the time trials.

The coach picks the team's test on the hub's **Testing** tab. It is saved in `season_plans.overrides.aerobicTest`
(validated on POST; GET returns the loaded season's choice, else the newest season that set one, else 30-15 IFT).
The choice names the "Aerobic" chips, the protocols in the pre-season and block schedules, and Week setup's
"Testing this week" (`PreseasonStartWeekCard`). The three hand-written protocols (30-15, Yo-Yo IR1, VAMEVAL)
stay; the others are built from the registry text, so no protocol text is invented.

## Speed and change-of-direction tests (2026-11-30)

Recorded on Conditioning's team test-day table (`FitnessTestBulkCard`) next to the aerobic tests, but **not** aerobic:
they are not in `AEROBIC_TEST_KEYS`, give no MAS and no Critical Speed effort, and never steer a plan.

| Test | Key | Stored as |
|---|---|---|
| 10 m sprint | `sprint_10m` | seconds, two decimals |
| 30 m sprint | `sprint_30m` | seconds, two decimals |
| 505 change of direction, left / right | `cod_505_left`, `cod_505_right` | seconds, two decimals; one dropdown option with a column per side (`pairedWith` / `pairSecondary`), saved as two rows |

`decimals: 2` keeps the time from being rounded to whole seconds (`formatFitnessResult`); a lower time is the better
trend (`LOWER_IS_BETTER` in `fitnessTrend.ts`). Total Player Analysis reads them through
`playerAnalysis/fieldTestSignals.ts`, which also reads an uploaded assessment's `sprint_10m_s` / `sprint_30m_s`; the newest
test wins, and on the same day the test-day row wins. 10 m sprint and 505 (mean of both sides, newest day with both)
are analysis-only qualities; 30 m and the 505 left–right gap are shown in the side blocks with no radar axis and no band.
**Time lost turning** (COD deficit, Nimphius 2016) = the 505 mean minus the 10 m time **from the same test day**
(days are never mixed) — the turn without the straight-line speed; also an analysis-only quality (lower is
better), with a row in the running-profile block showing both numbers it came from.
Citations: 505 = Nimphius 2016 (505 left and right next to a 30 m sprint with a 10 m split) · Stewart 2014
(505 test–retest reliability, ICC 0.88–0.95); sprints = Haugen & Buchheit 2016 (sprint testing methods) · Nimphius 2016.

## Sprint testing page (2026-12-08)

`/coach/sprint-testing` (sidebar "Sprint testing", card on Assessments, link from the VALD Assessment sprint card): the
whole squad's 30 m sprint with its 10 m split on one test day. Pure read in `sprintTesting/sprintDay.ts`, route
`/api/coach/sprint-testing`, team PDF `SprintTestingPdf.tsx`. Descriptive only — it steers no plan, goal suggestion or
readiness colour (the coach's call, 2026-12-08).

- **Same run.** `player_fitness_test.split_10m_s` (migration 20261208150000) holds the 10 m split of the SAME run on a
  30 m row (SmartSpeed's middle gate, assumed at 10 m). The 10 m and the 10–30 m stretch come from it; the day's fastest
  10 m from another run is shown beside it, never subtracted from the 30 m. `fieldTestSignals.splitDays` uses it too.
- **Change between tests** is real at 3% or more (Altmann 2019, `GATE_CHANGE`), as on My profile and Retests.
- **Profile, acceleration or speed** (MicroPulse's description, not from a study): each stretch against the squad
  median the same day in %; a gap of 3 points or more names the relatively weaker one ("Acceleration weaker" /
  "Speed weaker"), else "Even". The 3 borrows the test-noise mark. Shown only from 8 runners that day.
- **Reference:** the squad medians against the one cited group in `SPRINT_REFERENCE` (men: Oleksy 2024), never a grade.
- **Position** (MicroPulse's description, added 2026-12-08): the player's 30 m (else 10 m) against the median of the
  OTHER players in his position group who ran that day (`positionGroup`: CB, FB, CM, attack & wide, CF, GK); shown from
  2 others, 3% or more = faster / slower, less = "same". Plus a "By position" table of group medians. No published
  10 / 30 m position bands exist for adult men; research gives only a pattern: in Serie A full backs and forwards had the
  highest top speed, centre backs and central midfielders the lowest, ~4–5% apart (Manzi 2025, Sports 13:181, n = 195);
  several studies find no positional gap at 10–30 m. Shown as that pattern, never as a target.

## One reading of results

`loadPeriodization` reads MAS through `resolveMas` (`load/speedZonesData.ts`, the same resolver as Conditioning's
speed zones): a measured MAS (VAMEVAL / beep / a timed run or time trial, either store) beats a 30-15 estimate; the freshest
one wins. Each player also carries `latestTests` (latest result per test type, every test) and `aerobicTestAgeDays` (freshest aerobic
test of any kind). "Due now" and the stale-test gap read `aerobicTestAgeDays`, so a fresh Yo-Yo counts as tested
even though it gives no speed. Pure helpers: `src/lib/micropulse/periodization/fitnessTestRead.ts`.

The Players tab shows the MAS with its test, age and an "estimate" tag, the latest tests, and the Conditioning
entry form (`FitnessTestCard`, preselected to the team's test); saving reloads the plan.

Not changed: `coach_test_schedule.test_key` stays `aerobic` (no migration); the readiness colour is never touched.

**Any test on the calendar (2026-11-30).** "Add a test" on the hub's Testing tab lists every test, grouped:
the five the plan recommends (aerobic = the team's chosen test, CMJ, strength, NordBord, sprint), then every
fitness-registry test (one 505 entry for both sides), IMTP, ForceFrame, the movement screen and body
composition (`SCHEDULE_KEYS` / `scheduleTestGroups` in `periodization/testingSchedule.ts`). The extra keys are
calendar entries only: they never change the recommendations or the "due now" counts. The API validates with
`isScheduleKey`, and the table's check constraint (migration `20261130150000`) holds the same list (a unit test
compares them). Week setup names them with `scheduleTestName`.

Before this change the hub read only `player_running_test` (4-min runs), so Demo Lite's 21 30-15 results gave
no MAS in the hub; now all 21 do. Breiðablik: all 17 current players with a test have a MAS (the store's other
3 players have left the squad).

## Conditioning profile (Critical Speed / ASR / speed zones)

`/api/coach/load/peak-period` takes MAS from the player's **newest** max-run test (`load/masFromRuns.ts`, both
stores), named by its test (before 2026-11-29 the longest run won). Timed runs and straight time trials are also
Critical Speed efforts (`masRunEffort`); the 1000 m shuttle is not (its turns break the distance–time line).
