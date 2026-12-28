# Brief: verify, commit and deploy the 2026-11-30 → 12-03 work

**For:** Claude Code (in VS Code, where git and the full typecheck run). **Owner:** Helgi. **Date:** 2026-12-03.

Everything below is written and linted file-by-file in the Cowork sandbox, but **not** built, fully typechecked or
unit-tested there (the full `tsc` runs out of memory in the sandbox; vitest's binding is missing). Your job: check it,
fix what breaks, commit, push to `main` (Vercel deploys from it), then run the post-deploy checks.

Rules (CLAUDE.md): stage specific paths, never `git add -A`; never amend, never force-push; no new lint errors.

## 1. What changed (and why)

| # | Change | Files |
|---|---|---|
| 1 | **Same-name Catapult periods stay apart.** Five OpenField periods all named "SSG 10v10" were summed into one row. The period normalizer now numbers repeated names per day ("SSG 10v10 1…5") by `period_id`, else `start_time`, in start order. Names that occur once are unchanged. | `src/lib/integrations/catapult/normalize.ts`, `…/__tests__/periodSameNameSets.test.ts` (new) |
| 2 | **Explosive efforts ACWR.** EWMA 7:28 acute:chronic + week-vs-week % per player on the Explosive efforts page. History before 1 Dec 2026 is rebuilt from IMA Accel/Decel/CoD-L/CoD-R High (all four required; verified equal to Catapult's count on 1–2 Dec). Shown after 8 session days in 28; counterfactual on rising/spike; GKs never named. Day rows now paged (`fetchAllPages`). | `src/lib/micropulse/explosiveEfforts/acwr.ts` (new), `…/__tests__/acwr.test.ts` (new), `…/explosiveEfforts/report.ts`, `src/app/coach/explosive-efforts/page.tsx` |
| 3 | **Decision Summary:** stale check-in marker ("from 1 Dec") + amber header when no check-in today; "Explosive" load chip. | `src/components/coach/DecisionSummaryCard.tsx`, `src/app/coach/dev-coach-dashboard/DevCoachDashboardClient.tsx` |
| 4 | **Sidebar link** "Did we do enough?" → /coach/post-training. | `src/app/coach/CoachSidebar.tsx` |
| 5 | **Explosive efforts method text** corrected (custom OpenField parameter, inertial). | `src/lib/micropulse/explosiveEfforts/index.ts` |
| 6 | **Player picks: 3 per leg group** (two-leg, one-leg); the 2nd/3rd picks are offered first as swaps on Today, tagged "Your pick / Þitt val". | `strengthProgramming/playerPicks.ts`, `types.ts` (`StrengthSession.playerPicks`), `index.ts`, `toTodayStructure.ts` (`alternatives[].mine`), `src/app/player/PlayerClient.tsx` |
| 7 | **"My exercises" sheet** is exercises only (old on/off strength goal hidden; API unchanged), legs first. | `src/components/player/PlayerExercisePicksSheet.tsx` |
| 8 | **"Set up your training" card on Today** (goal → leg picks → upper/power optional) for players who take part; hides when steps 1–2 are done; "Later" = 3 days. | `src/components/player/PlayerSetupSteps.tsx` (new), `src/app/player/PlayerTabbedClient.tsx` |
| 9 | **DSI in every player's session** (not only goal plans). Team thirds from fresh CMJ+IMTP (≤12 months, ≥4 tested). Heavy two-leg lift on heavy days: lower third −5 points + "move fast"; upper third +3 points (top 90%, only ≤4 reps/set); middle unchanged. Never goal-plan lifts, never near-match, only when the range top ≥80%. Audit `DSI_HEAVY_LIFT_EMPHASIS`. | `strengthProgramming/dsiRule.ts` (new), `…/__tests__/dsiRule.test.ts` (new), `strengthProgramming/index.ts`, `types.ts` (`dsiRead`), `playerContext/index.ts`, `playerContext/views/strengthView.ts` |

| 10 | **MAS tests:** new `mas_tt_1400` (straight, Bellenger factor 0.930) and `mas_tt_1200_shuttle` (12 × 100 m, plain average speed, flagged ≈). | `load/fitnessTests.ts`, `load/speedZones.ts`, `load/fitnessTrend.ts`, `periodization/fitnessTestRead.ts`, `periodization/testingSchedule.ts` |
| 11 | **4 × 4 long intervals at 95% MAS, 3 min rest** (was 105% / 150 s — not doable for 4 bouts). **Course option** straight / shuttles of N m: 0.7 s per 180° turn (Kavanagh 2025 correction; practice), rep shown as lengths + metres. | `load/intervalSession.ts`, `load/__tests__/intervalSession.test.ts`, `planIntent/recommend.ts`, `planIntent/__tests__/planIntent.test.ts`, `components/coach/IntervalSessionCard.tsx` (its two setState-in-effect lint errors are pre-existing) |

| 12 | **Failed IMTP trials not stored.** A trial whose peak force is under 70% of the best trial in the same test (a set-up pull) is dropped before `vald_test_metrics` is written (Helgi, 2026-12-04). Already cleaned in the DB for 4 Dec (6 trials + Ívar's 1-trial set-up test, 942 rows; backup `docs/ops/2026-12-04-imtp-failed-trials-backup.json`). Known gap: a separate 1-trial set-up *test* can't be caught at ingestion — a re-sync of 4 Dec would bring Ívar's back (harmless while it isn't his latest test). | `src/lib/integrations/vald/failedTrials.ts` (new), `…/vald/__tests__/failedTrials.test.ts` (new), `…/vald/sync.ts` |

| 13 | **Activation page for the gym TV + phones** (Helgi, 2026-12-07). Public `/activation/breidablik` (no login, no player data): 9 regions, one exercise each, NEW = added from research; ▶ plays the library clip inline (looked up in `exercise_library` by name, 28 of 28 found; revalidate 1 h); `?tv=1` = one-screen TV layout with a QR to the page. EN/IS. | `src/lib/micropulse/activation/catalogue.ts` (new), `src/app/activation/[team]/page.tsx` + `ActivationClient.tsx` (new), `public/activation/breidablik-qr.svg` (new) |

| 14 | **Goal suggestion fixed after the per-player check** (Helgi, 2026-12-07). (1) Low DSI + early force in the team's top third → Acceleration (already explosive), or Explosive if jump/RSI is in the lower third — same exception as the heavy-lift rule. (2) Middle third: strong-but-slow → Explosive, fast-but-not-strong → Max strength, low RSI → Explosive, strong-and-fast → none (`basis: "profile"`). (3) Jump height + RSI-mod now loaded (`cmjJumpHeightCm`, `cmjRsiMod`). (4) `borderline` flag near the deciding line, shown to coach and player. (5) Early RFD (0–50/0–100 ms) = mean of the two best tries. On the 7 Dec data: Jónatan → Acceleration, Kristinn/Orri → Explosive, Stefan/Valgeir → Max strength, the rest unchanged; heavy-lift tiers unchanged. 8 Dec follow-up: low RSI → Explosive even with a strong, fast pull (Orri); "borderline" also when <1 N/kg above the strength-first line (Birkir, Valgeir). | `strengthProgramming/goalSuggestion.ts`, `loadDsiForTeam.ts`, `deriveDsi.ts`, `dsiText.ts`, `__tests__/goalSuggestion.test.ts`, `__tests__/loadDsiForTeamNkg.test.ts`, `components/player/PlayerGoalSheet.tsx`, `components/coach/PlayerExercisePicksPanel.tsx`, `components/coach/DsiPdf.tsx` |

| 15 | **FMP per drill** (Helgi, 2026-12-08). Six Football Movement Profile durations (very low / low / running medium / running high / dynamic medium / dynamic high, seconds) + total, per player per period, in `player_drill_load` (new columns, migration applied). Requested per period as raw `fmp_*_duration` names in two new top attempts of `fetchActivityPeriodStats` (all six, then only the confirmed `fmp_dynamic_high_duration`); a rejected name falls through to exactly the old sets. CSV path: null. **After deploy: re-sync 8 Dec (and the last weeks) and check `fmp_total_s` is filled for Pressing; if it is null for every row, Catapult rejected the names per period: check with the debug-fields route which FMP keys come back per period.** | `supabase/migrations/20261208190000_player_drill_load_fmp.sql` (new, applied), `lib/integrations/catapult/api.ts`, `…/catapult/normalize.ts` (`periodFmp`), `…/catapult/__tests__/periodFmp.test.ts` (new), `lib/micropulse/drillActuals/index.ts` (`FMP_KEYS`), `…/drillActuals/__tests__/drillActuals.test.ts` |

| 16 | **FMP per drill follow-up** (2026-12-08). Checked live: per period, very low / low / running high / dynamic high sum exactly to the day; running medium and dynamic medium always come back 0 per period. Now stored as null (not 0), and `fmp_total_s` = the period's length, so medium together = total − the four others. Existing rows already fixed in the DB (migration applied). | `lib/integrations/catapult/normalize.ts` (`periodFmp`), `…/__tests__/periodFmp.test.ts`, `supabase/migrations/20261208220000_player_drill_load_fmp_medium_null.sql` (applied) |

| 17 | **Drill vs the player's own matches** (Helgi, 2026-12-09). Pure engine `drillVsMatch.ts` + tests: % of match average per minute (any metric) and % of the player's median match peak for the same length (1/3/5-min windows from `player_load_peak_period`, distance + player_load, match dates only, ≥3 matches with ≥3 km). **To wire (Code):** on the drill report / drill-load page add a "vs your matches" block per drill: loader = `findTeamMatchDates` + `player_load_peak_period` (match dates) + `player_external_load_daily` match rows (per-minute averages using `fmp_total_duration_s`); show % of match peak (distance, Player Load) and % of match average (m/min, high-speed, sprint, CoD, PL, FMP dynamic high); label sets longer than the 5-min window as conservative. Descriptive only. Reference numbers for Breiðablik are in `Pressing-vs-SSG-2026-12-08.pdf` p.2. | `lib/micropulse/load/drillVsMatch.ts` (new), `…/load/__tests__/drillVsMatch.test.ts` (new) |
| 18 | **Match running ≠ fitness (Bok et al. 2026, IJSPP)** (Helgi, 2026-12-09). Wording-only audit: match GPS running is driven by tactics, role and score (CV 14–89 %), is not linked to winning, and must not be used to judge fitness or whether gym/training work "transfers". Changes: second-half fade copy (card, modal, panel, AI system prompt) reads as match context, not conditioning; Match Insights win/loss chips neutral grey, takeaways now "→ To look at" (tactical prompt, never "run more"); Total Player Analysis AI rule + `gym_not_on_pitch` → insight; athlete profile labels `work_capacity` → "Running output in games", `match_durability` → "Second-half intensity" (notes say not a fitness test); curve-shape "Under-conditioned" text → "Low ceiling — check MAS/sprint tests"; role-fit "Below-par engine" → "Below-par running output … check his tests"; physical story "durable endurance engine" → "steady-output engine"; Engine (GPS) "horsepower" copy reworded. Tests updated (matchInsights, totalPlayerAnalysis, roleDemandFit, playerPhysicalStory) — all pass. IDs/enum values unchanged. **For Code later (structural, not in this row):** (a) compute `work_capacity` / `match_durability` percentiles from match rows only and show them as context, not graded strengths/weaknesses; (b) the player-game-report "Form" chip uses ±7 % — inside the match-to-match CV, so raise the threshold or drop the chip. | `matchIntensityHalves/narrative.ts`, `MatchIntensityHalvesCard.tsx`, `MatchIntensityPlayerModal.tsx`, `FirstHalfFadePanel.tsx`, `tutorialCopy.ts`, `matchInsights/narrative.ts` (+test), `app/coach/match-insights/page.tsx`, `playerAnalysis/totalPlayerAnalysis.ts` (+test), `api/coach/total-player-analysis/route.ts`, `playerAnalysis/athleteProfile.ts`, `load/curveShape.ts`, `PeakPeriodCurveCard.tsx`, `roleDemandFit.ts` (+test), `playerPhysicalStory/index.ts` (+test), `app/coach/player-game-report/page.tsx`, `components/player/PlayerGameReportCard.tsx` |
| 19 | **One load-spike engine** (Helgi, 2026-12-09). Pure engine `spike/index.ts` + 10 tests: spike judged over several sessions against the player's OWN week-to-week swing, uncoupled seeded EWMA, "back after a break" handling, big-session note, match share, confidence, counterfactual. Checked on real data. **Wiring + retiring the 13 old detectors: see `docs/tasks/spike-engine-consolidation-brief.md`.** No readiness-colour change. | `lib/micropulse/spike/index.ts` (new), `…/spike/__tests__/spike.test.ts` (new), `docs/tasks/spike-engine-consolidation-brief.md` (new) |
| 20 | **Lengjubikarinn is pre-season, not the season start** (Helgi, 2026-12-11). New `periodization/fixtureKind.ts`: friendly / pre-season cup (Lengjubikarinn, deildabikar, league cup, Fótbolti.net, Reykjavíkurmót, Faxaflóamót — read from `competition`) / league. Only a league game ends the pre-season: `detectSeasonPhases`, the loader (this, previous and next season openers), `weekPhaseServer`, Macro "first league game", the Macro PDF. Macro "Add game" gets a third type "Pre-season cup (Lengjubikarinn)"; amber badge. Breiðablik 2027: pre-season now runs to Besta deild 3 Apr (was 30 Jan, Selfoss in Lengjubikar). Data already labelled — no DB change. 4 new tests; periodization tests 106/106. **After deploy: open Periodization Hub 2027 and check the first league game reads 3 Apr and the Meso blocks re-cut.** | `lib/micropulse/periodization/fixtureKind.ts` (new), `…/__tests__/fixtureKind.test.ts` (new), `periodization/index.ts`, `periodization/loader.ts`, `weekSetup/weekPhaseServer.ts`, `components/coach/MacroSetupCards.tsx`, `components/coach/PeriodizationMacroPdf.tsx`, `app/coach/periodization-hub/page.tsx` |
| 21 | **Training week vs the match** (Helgi, 2026-12-18). Pure engine `drillIntensity/weekExposure.ts` + 4 tests: per player per week, training high-speed running and hard IMA in match-equivalents (his own match per 90), match kept apart; "short on running" under 0.5 match (1.0 for non-starters). Breiðablik 2026 in-season: running 0.2–0.9 vs movement 1.1–2.9 matches a week. **Wiring: `docs/tasks/week-exposure-brief.md`.** No readiness-colour change. | `lib/micropulse/drillIntensity/weekExposure.ts` (new), `…/__tests__/weekExposure.test.ts` (new), `docs/tasks/week-exposure-brief.md` (new) |
| 22 | **Test profile: did the goal work, real change, CMJ strategy** (Helgi, 2026-12-18). Pure engine `testProfile/index.ts` + 10 tests: `realChange` (typical error from repeat pairs or provisional from measured trial CVs; real/likely/noise, worthwhile vs SWC), `goalOutcome` (goal metrics before vs after, too early < 4 wk), `cmjStrategy` (efficient / slow / low output / low and slow + long braking, training focus). Breiðablik Dec CMJ classified; goals retest ~1–7 Feb. **Wiring: `docs/tasks/test-profile-brief.md`.** No readiness-colour change. | `lib/micropulse/testProfile/index.ts` (new), `…/__tests__/testProfile.test.ts` (new), `docs/tasks/test-profile-brief.md` (new) |

Data already changed in Supabase (no migration needed): Breiðablik `team_strength_palette` leg lists widened (5 two-leg,
7 one-leg); test player Arnór Tristan's goal plan stopped (event logged) and his picks cleared.

Also uncommitted from earlier sessions (must ship together or the build breaks — e.g. `explosiveEfforts/` is untracked):
everything else under `src/` shown by `git status`, and the `.sql` files under `supabase/migrations/` (already applied to
the DB; committing only records them).

## 2. Verify

```bash
git status --porcelain -- src supabase/migrations
npx tsc --noEmit
npx vitest run periodSameNameSets acwr dsiRule
npx vitest run src/lib/micropulse/strengthProgramming src/lib/micropulse/goalPlan src/lib/micropulse/playerContext
npx eslint <each touched file above>
npm run build
```

Watch for:
- **Golden / snapshot tests** in `strengthProgramming/__tests__` that compare whole sessions: change 6 adds `mine` to
  `alternatives` and change 9 may shift a heavy lift's % when a fixture carries a `dsiRead`. Fixtures without
  `dsiRead` must be byte-identical — if one differs, that is a bug in this work, not a fixture to update.
- `playerContext` "byte-identical to loadPlayerStrengthSnapshot" contract: `dsiRead` is only spread in when present.
- `PlayerClient.tsx` / `CoachSidebar.tsx` / `DecisionSummaryCard.tsx` have pre-existing lint errors (setState in effect,
  lines ~356, ~1646, ~1749) — not ours; make sure no NEW ones.
- Auto-send performance: `buildPlayerContext` now calls `loadDsiForTeam` per player (3 queries). If the 09:00 cron
  gets slow, hoist it to `loadAutoTeamContext` once per team and pass the map in.

Fix anything that fails. Don't change the rules' numbers without asking Helgi.

## 3. Commit and push

```bash
git add src public/activation supabase/migrations docs/ops docs/tasks/deploy-2026-12-03-brief.md \
  docs/drill-catalogue-2027-brief.md docs/goal-plans-gym-first-brief.md
git commit -m "Setup steps on Today, 3 leg picks as swaps, DSI in daily session, explosive ACWR, split same-name Catapult periods, Decision Summary stale check-in + explosive chip

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push
```

Leave the binaries (pdf/pptx/xlsx/docx in the repo root and `docs/`) and `supabase/.temp/` unstaged.

## 4. After the deploy

1. **Re-sync 2 Dec** (Catapult backfill for 2026-12-02 on Breiðablik) → `player_drill_load` should show
   "SSG 10v10 1" … "SSG 10v10 5". The old merged "SSG 10v10" row and three stale 1 Dec rows ("SSG 10v10+1",
   "7v3 Rondo", 1-player "Warm Up" from the 2 Dec 10:55 sync) remain: **ask Helgi before deleting** them.
2. **Explosive efforts page** loads; ACWR column says "x of 8 days" for most players (2 session days since the break).
3. **Arnór Tristan's Today:** "Set up your training" 0/2 shows; picks sheet offers 3 + 3 leg lifts; after picking,
   the next 09:00 session shows "Your pick" in Swap.
4. **/activation/breidablik** loads logged-out on a phone (▶ plays a clip) and `/activation/breidablik?tv=1` fits one 16:9 screen with no scroll; the QR opens the page.
5. After IMTP on 4 and 7 Dec: a heavy-day session for a lower/upper-third player carries the `DSI_HEAVY_LIFT_EMPHASIS`
   line; a middle-third player's session is unchanged.

## Done when

Typecheck, tests and build green; committed and pushed; checks 1–3 confirmed; Helgi told what (if anything) was fixed.
