# Brief: one load-spike engine (wire `spike/` and retire the duplicates)

Helgi, 2026-12-09. Engine + tests are written (Cowork). Code wires it in.

## Why

The app had **13 spike checks, 6 ACWR formulas, thresholds from 1.1 to 1.8**, none of which knew how much a given
player's load normally swings. A single session or match says little (match running varies 14–89 % game to game —
Bok et al. 2026). Principle: **a spike is judged from several sessions, against the player's own normal swing.**

## What exists now

`src/lib/micropulse/spike/index.ts` — pure, tested (`__tests__/spike.test.ts`, 10 tests).

- Metrics: PlayerLoad, high-speed running, sprint distance, decelerations, explosive efforts (B2-B3).
- Ratio: this week's daily mean ÷ EWMA-28 that **ends the day before this week** (uncoupled), EWMA seeded with the first
  week's mean, rest days = 0 (Williams 2017; Lolli 2019). Lines 0.8 / 1.3 / 1.5 (Gabbett 2016).
- **Own swing:** this week's total vs his previous complete weeks (up to 8), z with SD floored at 10 % of his mean.
  spike = ratio ≥ 1.5 **and** z ≥ 1.5; ratio ≥ 1.5 inside his usual swing → "rising (within his usual swing)".
- **Back after a break:** ≥ 14 days without sessions that ended within the last 21 days → his base has dropped; z is not
  used, a normal week reads as a jump, and the headline says so ("Back after 37 days…"). Ratios > 3 print as "over 3×".
  A new player's empty start is not a break.
- **Big single session** (≥ 2 SD over his own last training sessions, matches excluded, ≥ 8 prior) is reported but is
  never a spike on its own.
- **Match share** of the acute week ("most of it came from the match").
- Gates: 8 session days in 28 (or, after a break, 8 in the series + 3 this week); the metric must have ≥ 8 days of
  its own history (stops new parameters — explosive efforts since Dec 2026 — reading as fake spikes).
- Output per player: band, drivers, per-metric detail, confidence (session days, weeks of history, estimated share),
  bilingual headline, counterfactual ("if his high-speed running this week had been ≤ X…").

Checked on real Breiðablik data (`docs/ops/report-builders/spike_realdata_check.js`):
- 9 Dec: the squad is 8 days back from a ~5-week break → Viktor, Ívar, Jónatan, Ásgeir "back after a break" spike;
  Bjartur (no history) and Þór (5 old sessions) → building.
- 20–24 Oct (in season): Jónatan high-speed running 2.45× beyond his ±58 % swing → spike (mostly the match);
  Viktor sprint 1.56× but inside his swing → rising, not spike. That is the personal-swing logic doing its job.

## To do (Code)

1. **Loader** `spike/loader.ts`: per team, 63 days of `player_external_load_daily` deduped with `oneRowPerDate`
   (manual > catapult), match flags from `findTeamMatchDates`, `estimated/away` from `raw_payload_json`. Page past the
   1000-row cap. Explosive via `explosiveFromRow`.
2. **API** `GET /api/coach/load/spike?teamId=` → `PlayerSpike[]` + a team summary.
3. **Team summary:** if ≥ 50 % of players with data are "back after a break", show ONE team line ("The squad is back
   after N days off — the next 3–4 weeks are a build-up") instead of 20 red rows; list only those beyond it.
4. **Surfaces:** Load Verdict card and the coach-signal chip read this engine; player drawer shows headline → 2–3
   facts (ratio, own swing, match share) → per-metric table behind "Show details". Confidence shown. Citations:
   `SPIKE_CITATIONS`.
5. **Retire / point at it:** `playerLoadAcwr` bands, `loadVerdict.deriveBand` spike logic, `signalPack/ewmaAcwr`
   GPS contributors, `explosiveEfforts/acwr` band, `imaRunningLoad`, `longRuns/signalLoad`, `availabilityBoard`
   spike, `decision/constants` LOAD_SPIKE. Keep their pages; swap the band source. One threshold set: the constants
   in `spike/index.ts`.
6. **Do NOT change the readiness colour** with this engine (CLAUDE.md: canonical verdict = `readiness_entries.color`).
   It is a labelled "load" signal next to the colour. The per-day Catapult modifier (`catapultReadiness.ts`) and the
   sRPE ACWR in `readiness/rules.ts` stay as they are until Helgi decides otherwise.
7. Bugs found on the way (fix while there): `explosiveEfforts/report.ts`, `signalPack` GPS query and
   `unifiedDeficits/loadFlags.ts` don't dedupe sources; load-verdict route `.limit(8000)` without paging;
   `signalPack/ewma` seeds with day 1 (often 0) → inflated ratios; explosive `TREND_METHOD` text says B3 / 1 Dec,
   code does B2+B3 / 9 Dec.

## Done when

Typecheck, tests and build green; spike route returns the 9 Dec result above for Breiðablik; one threshold set in use.
