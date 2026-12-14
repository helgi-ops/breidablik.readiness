import { describe, it, expect } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveAutoMdContext } from "../loader";
import { fetchMdContextInfo } from "../../playerContext/domains";

/** Stub matching the two query chains fetchMdContext now uses, run together via Promise.all:
 *   match_schedule → .select().eq().gte().lte()  → { data: [{ match_date }] }
 *   week_plans     → .select().eq().gte().lte()  → { data: [{ day_date, day_type }] }
 * Neither ends in .order() any more (post-match-aware rewrite reads a −4…+5 window from both). */
function sb(opts: { fixtures?: string[]; plans?: Array<{ day_date: string; day_type: string }>; intents?: string[] }): SupabaseClient {
  const chain = (rows: unknown[]) => {
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.eq = () => q;
    q.gte = () => q;
    q.lte = () => Promise.resolve({ data: rows, error: null });
    return q;
  };
  // coach_week_setup → .select().eq().eq().maybeSingle() → the week's day intents (2026-12-14).
  const weekSetup = () => {
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.eq = () => q;
    q.maybeSingle = () => Promise.resolve({ data: opts.intents ? { no_match_intents: opts.intents } : null, error: null });
    return q;
  };
  return {
    from: (table: string) =>
      table === "match_schedule"
        ? chain((opts.fixtures ?? []).map((d) => ({ match_date: d })))
        : table === "coach_week_setup"
          ? weekSetup()
          : chain(opts.plans ?? []),
  } as unknown as SupabaseClient;
}

describe("resolveAutoMdContext → fetchMdContext — post-match aware, fixture-or-week driven", () => {
  // ── Forward countdown from the training week (week_plans GAME) ──
  it("GAME tomorrow → MD-1 (the reported bug: no override, reads the plan)", async () => {
    expect(await resolveAutoMdContext(sb({ plans: [
      { day_date: "2026-09-10", day_type: "TRAIN" },
      { day_date: "2026-09-11", day_type: "GAME" },
    ] }), "team1", "2026-09-10")).toBe("MD-1");
  });

  it("GAME in 3 days → MD-3", async () => {
    expect(await resolveAutoMdContext(sb({ plans: [{ day_date: "2026-09-13", day_type: "GAME" }] }), "team1", "2026-09-10")).toBe("MD-3");
  });

  it("matchday (GAME today) → OFF", async () => {
    expect(await resolveAutoMdContext(sb({ plans: [{ day_date: "2026-09-10", day_type: "GAME" }] }), "team1", "2026-09-10")).toBe("OFF");
  });

  it("no GAME in range → MD-3 default", async () => {
    expect(await resolveAutoMdContext(sb({ plans: [{ day_date: "2026-09-10", day_type: "TRAIN" }] }), "team1", "2026-09-10")).toBe("MD-3");
  });

  it("no team → MD-3 default", async () => {
    expect(await resolveAutoMdContext(sb({}), null, "2026-09-10")).toBe("MD-3");
  });

  // ── Post-match recovery: the day(s) AFTER a game now resolve backward ──
  it("day after a game → MD+1 (recovery), from a fixture, with NO week_plans", async () => {
    // Coach forgot the week; match_schedule has yesterday's game → still resolves.
    expect(await resolveAutoMdContext(sb({ fixtures: ["2026-09-09"] }), "team1", "2026-09-10")).toBe("MD+1");
  });

  it("two days after a game (nothing ahead) → MD+2", async () => {
    expect(await resolveAutoMdContext(sb({ fixtures: ["2026-09-08"] }), "team1", "2026-09-10")).toBe("MD+2");
  });

  it("three days after a game → MD+3", async () => {
    expect(await resolveAutoMdContext(sb({ fixtures: ["2026-09-07"] }), "team1", "2026-09-10")).toBe("MD+3");
  });

  it("fixture drives MD when the coach forgot to set the week", async () => {
    // No week_plans at all; the fixture list alone gives the countdown.
    expect(await resolveAutoMdContext(sb({ fixtures: ["2026-09-11"] }), "team1", "2026-09-10")).toBe("MD-1");
  });

  it("congested: game yesterday AND next game in 3 days → MD+1 wins (recovery first)", async () => {
    expect(await resolveAutoMdContext(sb({ fixtures: ["2026-09-09", "2026-09-13"] }), "team1", "2026-09-10")).toBe("MD+1");
  });

  it("mid-week: last game 3 ago, next game in 4 → countdown wins over MD+3 (Wed = MD-4)", async () => {
    // Normal week Sun game + next Sun game: on Wed both are in range; MD-4 (countdown) beats MD+3.
    expect(await resolveAutoMdContext(sb({ fixtures: ["2026-09-07", "2026-09-14"] }), "team1", "2026-09-10")).toBe("MD-4");
  });

  // ── New far-out days (MD-5 build / MD+4 recovery), both at the MARGINS of the chain ──
  it("game in 5 days, no recent match → MD-5 (far-out build day)", async () => {
    expect(await resolveAutoMdContext(sb({ plans: [{ day_date: "2026-09-15", day_type: "GAME" }] }), "team1", "2026-09-10")).toBe("MD-5");
  });

  it("game 4 days ago, nothing ahead → MD+4 (far-out recovery day)", async () => {
    expect(await resolveAutoMdContext(sb({ fixtures: ["2026-09-06"] }), "team1", "2026-09-10")).toBe("MD+4");
  });

  it("MARGIN: a 7-day cadence keeps day-2 as MD+2, NOT MD-5 (recovery branch wins)", async () => {
    // last game 2 ago + next game in 5: MD+2 is checked before MD-5, so the label is unchanged.
    expect(await resolveAutoMdContext(sb({ fixtures: ["2026-09-08", "2026-09-15"] }), "team1", "2026-09-10")).toBe("MD+2");
  });

  it("MARGIN: last game 4 ago + next in 5 → MD+4 (recovery-side) wins over MD-5", async () => {
    expect(await resolveAutoMdContext(sb({ fixtures: ["2026-09-06", "2026-09-15"] }), "team1", "2026-09-10")).toBe("MD+4");
  });
});

describe("fetchMdContextInfo — \"no match nearby\" (2026-11-17: in pre-/off-season every strength session is a goal day)", () => {
  it("nothing scheduled from 4 days back to 5 ahead → MD-3 + noMatchNearby", async () => {
    expect(await fetchMdContextInfo(sb({ plans: [{ day_date: "2026-09-10", day_type: "TRAIN" }] }), "team1", "2026-09-10", null))
      .toEqual({ mdContext: "MD-3", noMatchNearby: true });
  });
  it("a real MD-3 (game in 3 days) is not \"no match nearby\"", async () => {
    expect(await fetchMdContextInfo(sb({ fixtures: ["2026-09-13"] }), "team1", "2026-09-10", null))
      .toEqual({ mdContext: "MD-3", noMatchNearby: false });
  });
  it("a coach-chosen MD day and no team are never \"no match nearby\"", async () => {
    expect(await fetchMdContextInfo(sb({}), "team1", "2026-09-10", "MD-3")).toEqual({ mdContext: "MD-3", noMatchNearby: false });
    expect(await fetchMdContextInfo(sb({}), null, "2026-09-10", null)).toEqual({ mdContext: "MD-3", noMatchNearby: false });
  });
  it("a game 5 days ahead or 4 days back is near", async () => {
    expect((await fetchMdContextInfo(sb({ fixtures: ["2026-09-15"] }), "team1", "2026-09-10", null)).noMatchNearby).toBe(false);
    expect((await fetchMdContextInfo(sb({ fixtures: ["2026-09-06"] }), "team1", "2026-09-10", null)).noMatchNearby).toBe(false);
  });
});

describe("fetchMdContext — the coach's week plan (2026-12-14)", () => {
  // Mon 14 Dec 2026: friendly Sat 12, next match Sat 19; the week plan has FORCE_LIGHT on Monday.
  const WEEK = ["FORCE_LIGHT", "FORCE", "NEURAL_VELOCITY", "ACTIVATION", "ACTIVATION", "GAME", "OFF"];
  const FIX = ["2026-12-12", "2026-12-19"];

  it("a training day in the week plan takes the Micro cycle's MD day: Monday = MD-5, not MD+2", async () => {
    expect(await resolveAutoMdContext(sb({ fixtures: FIX, intents: WEEK }), "team1", "2026-12-14")).toBe("MD-5");
    expect(await resolveAutoMdContext(sb({ fixtures: FIX, intents: WEEK }), "team1", "2026-12-15")).toBe("MD-4");
  });

  it("no week plan → the engine's own count (MD+2), as before", async () => {
    expect(await resolveAutoMdContext(sb({ fixtures: FIX }), "team1", "2026-12-14")).toBe("MD+2");
  });

  it("the day after a match stays MD+1 whatever the plan says", async () => {
    expect(await resolveAutoMdContext(sb({ fixtures: ["2026-12-13", "2026-12-19"], intents: WEEK }), "team1", "2026-12-14")).toBe("MD+1");
  });

  it("an OFF day in the plan keeps the engine's count", async () => {
    const off = ["OFF", ...WEEK.slice(1)];
    expect(await resolveAutoMdContext(sb({ fixtures: FIX, intents: off }), "team1", "2026-12-14")).toBe("MD+2");
  });
});
