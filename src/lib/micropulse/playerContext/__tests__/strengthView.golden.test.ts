import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlayerContext } from "../index";
import { strengthView } from "../views/strengthView";
import type { PlayerStrengthSnapshot } from "../../strengthProgramming/types";

/**
 * The convergence contract: the strength snapshot must stay byte-identical after
 * moving its reads into buildPlayerContext.
 *   1. `strengthView` maps a context → snapshot 1:1 (the one place a mapping bug
 *      could slip in) — full deep-equal.
 *   2. `buildPlayerContext` wiring is complete: an empty DB yields the canonical
 *      "no data" snapshot (the Lite-team case), and populated direct tables flow
 *      through the relocated fetchers to the right derived fields.
 * The composed loaders (sprint exposure, deficit ledger, movement screens) are
 * mocked to empty so the context is deterministic; they have their own tests.
 */

vi.mock("@/lib/micropulse/sprintExposure/loader", () => ({
  loadSprintExposure: vi.fn(async () => ({ band: null })),
}));
vi.mock("@/lib/micropulse/movementScreen/loader", () => ({
  loadPlayerMovementScreens: vi.fn(async () => []),
}));
vi.mock("@/lib/micropulse/unifiedDeficits/collect", () => ({
  collectDeficits: vi.fn(async () => ({ rows: [], overrides: [], prehabFlags: [], clearances: [] })),
}));

// Import AFTER the mocks are registered.
import { buildPlayerContext } from "../index";

// ---- a minimal chainable Supabase fake: filters/order are ignored, the table's
// rows are returned as-is; maybeSingle returns the first row (or null). ----
type Row = Record<string, unknown>;
function makeFakeSb(tables: Record<string, Row[]>): SupabaseClient {
  const build = (rows: Row[]) => {
    const qb: Record<string, unknown> = {
      select: () => qb,
      eq: () => qb,
      gte: () => qb,
      lte: () => qb,
      gt: () => qb,
      lt: () => qb,
      order: () => qb,
      limit: () => qb,
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null }),
      then: (res: (v: { data: Row[] }) => unknown) => Promise.resolve({ data: rows }).then(res),
    };
    return qb;
  };
  return { from: (tbl: string) => build(tables[tbl] ?? []) } as unknown as SupabaseClient;
}

function fullContext(): PlayerContext {
  return {
    playerId: "p1",
    playerName: "Test Player",
    todayIso: "2026-09-11",
    teamId: "t1",
    vbtDecrement: null,
    teamConfig: { data: { sport: "football", seasonPhase: "in_season", palette: { power_explosive: ["ex_a"] }, mdStructures: { "MD-1": "contrast" } }, status: { available: true, freshness: "fresh" } },
    externalLoad: { data: { sprintDropPct: 3.2, sprintBand: "SAFE", codAsymmetryPct: 12.5, codWeakerSide: "L", decelBurdenBand: "elevated", decelBurdenHighStreakDays: 2 }, status: { available: true, freshness: "fresh" } },
    forcePlate: { data: { valdAsymmetryPct: 9.4, valdWeakerSide: "R" }, status: { available: true, freshness: "fresh" } },
    wellness: { data: { sleepQuality: 4, muscleSoreness: 2, fatigueEnergy: 3, stressMood: 4, soreAreas: ["hamstring"] }, status: { available: true, freshness: "fresh" } },
    verdict: { data: { action: "MODIFIED" }, status: { available: true, freshness: "fresh" } },
    injury: { data: { status: "cleared" }, status: { available: true, freshness: "fresh" } },
    conditioning: { data: { fosterMonotony: 1.8, fosterStrain: 2200, isCongestedWeek: true }, status: { available: true, freshness: "fresh" } },
    microcycle: { data: { mdContext: "MD-1" }, status: { available: true, freshness: "fresh" } },
    matchExposure: { data: { lastMatchMinutes: 72, lastMatchDnp: false }, status: { available: true, freshness: "fresh" } },
    movementDeficit: { data: { ledgerEmphases: ["posterior_chain"], correctives: [], correctiveEmphases: ["hip_abductor_er"] }, status: { available: true, freshness: "fresh" } },
  };
}

describe("strengthView (pure projection)", () => {
  it("maps every context domain onto the snapshot 1:1", () => {
    const snap = strengthView(fullContext());
    const expected: PlayerStrengthSnapshot = {
      playerId: "p1",
      playerName: "Test Player",
      todayIso: "2026-09-11",
      mdContext: "MD-1",
      verdict: "MODIFIED",
      sprintSpeedDropPct: 3.2,
      sprintExposureBand: "SAFE",
      codAsymmetryPct: 12.5,
      codWeakerSide: "L",
      valdAsymmetryPct: 9.4,
      valdWeakerSide: "R",
      decelBurdenBand: "elevated",
      decelBurdenHighStreakDays: 2,
      wellness: { sleepQuality: 4, muscleSoreness: 2, fatigueEnergy: 3, stressMood: 4, soreAreas: ["hamstring"] },
      vbtDecrement: null,
      injuryStatus: "cleared",
      fosterMonotony: 1.8,
      fosterStrain: 2200,
      isCongestedWeek: true,
      ledgerEmphases: ["posterior_chain"],
      correctives: [],
      correctiveEmphases: ["hip_abductor_er"],
      teamPalette: { power_explosive: ["ex_a"] },
      mdStructures: { "MD-1": "contrast" },
      lastMatchMinutes: 72,
      lastMatchDnp: false,
      sport: "football",
      seasonPhase: "in_season",
    };
    expect(snap).toEqual(expected);
  });
});

describe("buildPlayerContext → strengthView (wiring)", () => {
  it("empty DB → the canonical no-data snapshot (Lite-team case)", async () => {
    const sb = makeFakeSb({});
    const snap = strengthView(await buildPlayerContext(sb, { playerId: "p1", teamId: null, todayIso: "2026-09-11" }));
    expect(snap).toEqual({
      playerId: "p1",
      playerName: undefined,
      todayIso: "2026-09-11",
      mdContext: "MD-3",
      verdict: null,
      sprintSpeedDropPct: null,
      sprintExposureBand: null,
      codAsymmetryPct: null,
      codWeakerSide: null,
      valdAsymmetryPct: null,
      valdWeakerSide: null,
      decelBurdenBand: null,
      decelBurdenHighStreakDays: 0,
      wellness: { sleepQuality: null, muscleSoreness: null, fatigueEnergy: null, stressMood: null, soreAreas: [] },
      vbtDecrement: null,
      injuryStatus: null,
      fosterMonotony: null,
      fosterStrain: null,
      isCongestedWeek: false,
      ledgerEmphases: [],
      correctives: [],
      correctiveEmphases: [],
      teamPalette: {},
      mdStructures: {},
      lastMatchMinutes: null,
      lastMatchDnp: false,
      sport: null,
      seasonPhase: null,
    });
  });

  it("populated direct tables flow through the relocated fetchers", async () => {
    const sb = makeFakeSb({
      teams: [{ sport: "football" }],
      // A saved phase (the stored values are preseason / inseason / playoffs / offseason).
      coach_week_setup: [{ season_phase: "inseason" }],
      // one Catapult row carries the CoD columns (sprint stays null — no valid mv/hsr). The decel band is worked out
      // from the GPS rows against 28 days (externalLoad/decelBurden.ts, 2026-12-08); one row is too little history.
      player_external_load_daily: [{ player_id: "p1", date: "2026-09-11", source: "catapult", ima_cod_left_high: 20, ima_cod_right_high: 12, decel_b2_3_tot_effs_gen2: 20, decelerations: 90, max_velocity: null, max_vel: null, high_speed_distance: null }],
      readiness_entries: [{ entry_date: "2026-09-11", sleep_quality: 4, muscle_soreness: 2, fatigue_energy: 3, stress_mood: 4, sore_areas: ["hamstring"], notes: null }],
      v_coach_readiness_today_v8: [{ final_color: "green", is_imputed: false }],
      player_injuries: [{ status: "injured" }],
      session_rpe_entries: [{ session_load: 100 }, { session_load: 200 }, { session_load: 300 }],
      // Congested (contradiction 8): he played 90 min on 09-08 and the team plays again on 09-12 (fixture list).
      match_player_minutes: [{ match_date: "2026-09-08", minutes_played: 90 }],
      match_schedule: [{ match_date: "2026-09-12" }],
      week_plans: [{ day_date: "2026-09-12", day_type: "GAME" }],
    });
    const snap = strengthView(await buildPlayerContext(sb, { playerId: "p1", teamId: "t1", todayIso: "2026-09-11" }));

    expect(snap.verdict).toBe("FULL");
    expect(snap.injuryStatus).toBe("injured");
    expect(snap.mdContext).toBe("MD-1");           // GAME in 1 day
    expect(snap.isCongestedWeek).toBe(true);       // played ≥60 min on 09-08, team plays 09-12
    expect(snap.sport).toBe("football");
    expect(snap.seasonPhase).toBe("inseason");
    expect(snap.codAsymmetryPct).toBe(40);         // |20-12|/20*100 (at least 20 cuts on one side)
    expect(snap.codWeakerSide).toBe("R");          // right side has fewer CoD
    expect(snap.decelBurdenBand).toBeNull();       // < 10 days of history: no band (decelBurden.test.ts covers HIGH)
    expect(snap.decelBurdenHighStreakDays).toBe(0);
    expect(snap.wellness.sleepQuality).toBe(4);
    expect(snap.wellness.soreAreas).toContain("hamstring");
    expect(snap.fosterMonotony).not.toBeNull();    // 3 varied loads → computable
    expect(snap.sprintSpeedDropPct).toBeNull();    // no valid sprint row
  });
});
