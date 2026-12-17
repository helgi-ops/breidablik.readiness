# Brief: Drill catalogue 2027 — fully specified drills, code-based period matching, evidence per drill

**For:** Claude Code (implementer). **Owner:** Helgi. **Date:** 2026-11-30.
**Companion doc (protocol, Icelandic):** "Breiðablik 2027 – Æfingakort" (Claude Doc).

## Goal

From December 2026 every Breiðablik drill is defined in `drill_library` *before* it is run (format, pitch size,
area per player, rules), every Catapult period is tied to that definition by a **drill code**, and every drill
carries the **research it is based on**. After one season we can say, per drill: typical load per minute,
its variability, and % of match / peak-match demands.

## Where things stand (verified in code + DB, 2026-11-30)

- `drill_library` already has: `category`, `drill_name`, `drill_format`, `field_length_m`, `field_width_m`,
  `total_players`, `field_area_m2`, `area_per_player_m2`, `reps`, `duration_min`, `cup_principle`,
  `stimulus_type`, `parent_template_id`, and all load columns.
- `player_drill_load` stores per-player per-period load with `drill_id`, `matched_by` (`name` | `order` | null).
- Matching (`src/lib/micropulse/drillActuals/index.ts → matchPeriodsToItems`): pass 1 = exact normalised
  `drill_name`; pass 2 = **order fallback**.
- Breiðablik 2026: 10,106 player-period rows, 113 distinct period names, only **340** rows tied to a drill.
  Names like `period 1`, `quarter 5`, `autocreatedperiod` carry no information.

## Changes

### 1. `drill_library` — new columns (migration + save `.sql` under `supabase/migrations/`, per CLAUDE.md)

| Column | Type | Notes |
|---|---|---|
| `drill_code` | text | e.g. `S04`. Unique per `team_id` (partial unique index where `deleted_at is null`). Pattern `^[A-Z][0-9]{2,3}$` |
| `category_code` | text | one of `W R P S M L T D F H V G` (see doc §3). `S/M/L` should be **derived** from area per player (below) and validated |
| `outfield_players` | int | per drill total, both teams |
| `neutrals` | int | floaters / jokers inside the pitch |
| `goalkeepers` | int | 0–2 |
| `goal_type` | text | `none` (possession) / `small_goals` / `full_goals` / `end_zone` / `gates` |
| `touch_limit` | int null | null = free |
| `marking` | text | `zonal` / `man` |
| `offside` | bool | |
| `rest_between_reps_s` | int | |
| `coach_encouragement` | bool | |
| `surface` | text | `grass` / `artificial` / `indoor` — default for the drill; session item can override |
| `evidence_keys` | text[] | keys into the reference registry (`ruleRefs.ts` / `RULE_REFS`) |
| `app_rule` | text | constant `'outfield+neutrals_excl_gk'`; stored so every ApP value carries its definition |

**Area per player:** compute server-side, never trust a typed value:
`area_per_player_m2 = field_length_m × field_width_m ÷ (outfield_players + neutrals)` (GK excluded —
Riboli 2020/2023, de Dios-Álvarez 2024/2025). Size class: `< 100` → `S`, `100–200` → `M`, `> 200` → `L`
(Rumpf 2026, JFMK 11(3):306). Only for game-type categories (`S/M/L/P/T`); other categories keep their code.

Variants: a 4v4 on 30×25 and on 40×30 are **two rows** linked by `parent_template_id`. Editing dimensions of a
drill that already has `player_drill_load` rows must create a new variant, not mutate the old row (otherwise
history is re-labelled).

### 2. Code-based matching (`drillActuals/index.ts`)

- New pass 0, before name match: parse a leading code from the period name —
  `^([A-Z]\d{2,3})\b` and optional bout suffix `\bL(\d{1,2})$` (e.g. `S04 4v4+2 30x25 L2`). Match on
  `drill_code` within the team's library (not only the day's built session — a coach may run a drill that wasn't
  planned). `matched_by = 'code'`.
- **Bouts:** several periods may map to the same drill. Today `used` blocks a second match — allow many periods
  per item when matched by code. Add `bout_no int` to `player_drill_load` (from the `L<n>` suffix, else null).
  The upsert key `player_id,session_date,period_norm,source` already keeps bouts apart since names differ.
- **Order fallback:** keep for legacy sessions, but when ≥ 1 period in the session carried a code, do **not** run
  the order pass (it would mis-assign drills). Mark order matches as low confidence in UI.
- Extend `matched_by` check to `'code' | 'name' | 'order'`.
- Add `drill_code` (denormalised) to `player_drill_load` for simple querying/exports.

### 3. Session-item deviations

On `saved_sessions.items[]` allow `actual_spec` overrides: `field_length_m`, `field_width_m`,
`outfield_players`, `neutrals`, `goalkeepers`, `surface`, `note`. When present, the per-period analysis uses the
*actual* ApP, and the item is flagged "ran differently from plan".

### 4. Unmatched-period review

- Coach page (Week setup or Drill library tab): **"Unmatched periods"** for the last 7 days — period name, date,
  minutes, players; one-click "assign to drill" (writes `drill_id`, `matched_by='manual'`).
- KPI on that page: % of non-warm-up period minutes tied to a drill this week. Target ≥ 95%.

### 5. Evidence on each drill

- Drill editor: multi-select from the reference registry → `evidence_keys`. Drill card and PDF show short cites;
  "Show details" shows full references (existing `findRefByShort` pattern).
- Add to `RULE_REFS` (verify each against PubMed/Crossref as the file header requires; do **not** copy from this
  brief unverified): Riboli 2020 (PLoS ONE 15(9):e0229194), Riboli 2023 (Biol Sport 40(3):639–647),
  de Dios-Álvarez 2024 (Biol Sport 41(1):95–106), de Dios-Álvarez 2025 (J Hum Kinet 95:123–138),
  Martín-García 2019 (Biol Sport 36(2):171–180), Beato 2023a (Front Sports Act Living 5:1150461),
  Beato 2023b (5:1165242), Dello Iacono 2023 (Sports Med 53:371–413), Clemente 2022 (Biol Sport 39(3):647–672),
  Clemente 2019 (J Hum Kinet 70:191–198), Casamichana 2014 (J Hum Kinet 41:113–123), 2015 (47:259–268),
  2018 (64:171–180), Hulka 2016 (J Hum Kinet 51:175–181), Praça 2022 (J Hum Kinet 81:163–176),
  Zanetti 2022 (J Hum Kinet 83:165–173), Rumpf 2025 (Front Sports Act Living 7:1705921),
  Rumpf 2026a (Front Sports Act Living 8:1784555), Rumpf 2026b (J Funct Morphol Kinesiol 11(3):306),
  Asian-Clemente 2024 (Biol Sport 41(4):109–117), Chootsungnoen 2026 (J Funct Morphol Kinesiol 11:354),
  Nunes 2020 (Front Psychol), Rábano-Muñoz 2019 (Sports), García-Calvo 2021 (IJERPH).
  `vanrenterghem2017` already exists.
- Suggested defaults by category (coach can edit): `S/M/L` → Riboli 2020, Rumpf 2026b, Dello Iacono 2023;
  `P` → Rumpf 2026a, Asian-Clemente 2024; `T` → Chootsungnoen 2026; `H` → Rumpf 2026b. `R`, `D`, `F` have no
  adult load study yet — leave empty, never invent one.

### 6. Analysis view (phase 2, after ≥ 5 sessions per drill)

SQL view `v_drill_load_per_min`: per drill × player × bout, metrics ÷ `duration_min`, joined to the drill spec.
Then per drill: median and CV across bouts/days; % of the player's own match per-minute mean and of
`player_load_peak_period` (1/3/5-min windows). Drills with < 5 sessions → "provisional". CV of HSR/min > 25% →
"unreliable for planning" (Dello Iacono 2023 pooled CV ≈ 23%). Plot on the existing Quadrant axes
(locomotor vs mechanical, Vanrenterghem 2017).

## Out of scope

Back-filling 2026 names into codes (separate one-off mapping task), video, tactical KPIs.

## Explainability check (CLAUDE.md)

Provenance: each drill shows its spec + evidence keys. Verdict-first card: "4v4+2 on 94 m² → high braking,
low sprint". Facts layer: ApP, % of match. Details: raw per-minute table. No AI writes load numbers.

## Done when

- Migration applied **and** saved under `supabase/migrations/`.
- A CSV with periods `S04 4v4+2 30x25 L1` … `L4` produces 4 × n rows with `drill_id`, `bout_no`,
  `matched_by='code'`; no order fallback runs in that session.
- Unit tests for code parsing, bout suffix, ApP computation and size-class derivation.
- `npx eslint` clean on touched files; typecheck passes.

## Drills made from their definition (added 2026-12-17)

The coach defines a drill by kind (SSG, possession, transition), players, pitch and sets; the system gives the code. Rules in
`src/lib/micropulse/drillSpec.ts`, database in `drillSpecServer.ts`.

- **Two ways in.** The form "New drill with a code" (Drills tab, and "Make the drill" on an untied period), or the Catapult period
  name itself: "SSG 6v6 40x30 L1". The sync ties the period and makes the drill when the library does not have it.
- **A name must say all of it and nothing else:** kind + players + pitch. "SSG 7v7" (no pitch), "6v6 40x30" (game or possession?) and
  "Build up 8v8 60x40" wait in Unmatched periods. "11v11 60x66" is a game; "Full Pitch" = 105 × 68 m.
- **The same drill** = same kind, players, keepers and pitch, either way round. It is used again, never made twice. In a game 11v11 is
  10 outfield players and a keeper a side.
- **Code:** letter from m² per player for games (Herzig 2026), P for possession, T for transition; the next free number, also counting
  deleted drills. A code written in the name is used when it fits and is free.
- A drill the sync made and the coach deleted is not made again by the sync. Hand-tied periods and the names in the day's built session
  come first. Football teams only.
