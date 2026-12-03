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
git add src supabase/migrations docs/ops docs/tasks/deploy-2026-12-03-brief.md \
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
4. After IMTP on 4 and 7 Dec: a heavy-day session for a lower/upper-third player carries the `DSI_HEAVY_LIFT_EMPHASIS`
   line; a middle-third player's session is unchanged.

## Done when

Typecheck, tests and build green; committed and pushed; checks 1–3 confirmed; Helgi told what (if anything) was fixed.
