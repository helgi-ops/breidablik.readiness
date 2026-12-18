# My profile (player app)

Since 2026-12-07 the player app has a **My profile** tab (More sheet, and "See more" on Today). It replaced the
Elite-only VALD tab and is open to every team. It shows a player every test result they have, each explained in plain
English. English only, by the coach's call, also when the app is set to Icelandic.

## What the player sees

- **Top:** one sentence (how many results, the latest one), up to three facts (new bests in the last 30 days, the
  oldest result that needs a retest, what results are compared with) and how many test days it rests on.
- **Sections** (only those with data): Speed (10 m, 30 m, top speed, timed top-speed test), Jump & power (jump height,
  jump quickness = RSI-mod, jump power per kg), Strength (pull = IMTP per kg, Nordic hamstring, groin squeeze),
  Endurance (every fitness test on record), Change of direction (505 per foot).
- **Each card:** name and what it measures → the number, date and how it was measured → one line against the player's
  own best → 1–2 facts (change since the last test; a published reference group or band where one exists; left vs
  right) → how many tests → "Behind the numbers" (all tests, how it is measured, caveats, why it matters and what
  improves it from the goal plans' `QUALITY_WHY`, with studies).

## Rules

- Compared with the player's own history and published research only. Never teammates, never another player's number,
  no percentile, no injury or medical field, no readiness colour (`assertNoMedicalLeak` on the response).
- "A real change" uses marks the system already has: timing gates < 3% between tests (Altmann 2019); jump height 3.2%,
  jump quickness 5.4% and jump power per kg 10.4% (between-session CV, Carroll 2019 — power is the least repeatable,
  ICC 0.41); groin squeeze 6.3% (Ryan 2019); endurance 3% / 5% (MicroPulse's working marks, said as such); pull 3%,
  Nordic 15 N and 3% (MicroPulse's personal-best margins). A test without a mark would show the difference without
  calling it real or noise.
- Since 2026-12-18 (the coach's choice, test profile brief) the tests the test profile knows — 10/30 m sprints, jump
  height, jump quickness, jump power per kg, pull per kg, Nordic, groin squeeze — are read against the test's normal
  noise instead (`realChange`, `src/lib/micropulse/testProfile`): twice the typical error or more = "Real improvement" /
  "Real drop", once = "Likely better" / "Likely worse", less = "Within normal test noise" (Hopkins 2000). The noise is
  measured from the squad's repeat tests ≤ 14 days apart once there are 10 pairs, else the engine's provisional value;
  the player sees only the noise, never a teammate's value. Tests without an engine metric (505, the 10–30 m stretch,
  endurance) keep the marks above, worded with the same labels (no "likely" band).
- The same rule (`compareWithLast`) gives the card's pill and the coach's Retests page (`/coach/retests`) and the DSI
  page's retests, so all always agree.
- Reference groups: sprints = `SPRINT_REFERENCE` (Oleksy 2024 men, Booysen 2019 / Gepfert 2026 women), worded
  faster / slower than, never a grade; force plates = `classifyValdMetric` (same bands as the coach), a band with no
  published norm is called "a rough guide"; endurance = `classifyFitnessResult`.
- Top speed = 3rd-fastest GPS day in 12 months, or a faster timed test (`referenceTopSpeed`); not shown for FREE clubs
  (GPS is paid), never marked "old".
- Force-plate reads follow the coach side: CMJ mean of the test's jumps; IMTP failed pulls (< 70% of the test's best)
  out; ForceFrame hip tests split into adduction / abduction from the raw pads, groin = adduction.
- Pull strength also shows max force (N) and the share of it reached in 0.1 and 0.2 s (`imtpShortTime`, the same read as
  the coach's DSI page, without the team's middle). Shown only: no mark, no better / worse, since one test's pulls differ a lot.
- "Strength and power: in total and per kilo" (`strengthPower.ts`) closes the Strength section: pull (N, N/kg) and jump power
  (W, W/kg) from the same test, with the player's own test before and whether it is better, the same or worse (`compareWithLast`). The coach's table on the DSI page has the team; this one
  never does, it is not judged, and it does not print body weight.
- A result older than 6 months is marked "Old result".

## Code

`src/lib/micropulse/playerProfile/` (`testCopy.ts`, `buildPlayerProfile.ts` pure, `adapters.ts` pure, `loader.ts`
server) → `GET /api/player/my-profile` → `src/components/player/PlayerProfilePage.tsx`. Citations in the folder are
checked by the references test (`OTHER_CITATION_SOURCES`). The page reads on every open, so new results (a VALD sync,
a typed test) show at once.
