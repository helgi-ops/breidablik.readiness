import { describe, expect, it } from "vitest";
import { goalOutcomeReport, changeLine, type NoiseRow } from "../outcomeReport";
import type { TestProfileRow } from "../scores";
import type { ChangeBand } from "../index";

const bi = (en: string) => ({ en, is: en });
type Status = NonNullable<NonNullable<TestProfileRow["goal"]>["outcome"]>["status"];

function row(name: string, quality: string, status: Status | null, opts: { style?: "efficient" | "slow_strategy" | null; band?: ChangeBand; guard?: ChangeBand; end?: string; due?: boolean; note?: boolean } = {}): TestProfileRow {
  return {
    playerId: name, name,
    strategy: opts.style === null ? null : { type: opts.style ?? "efficient", label: bi(opts.style === "slow_strategy" ? "High but slow" : "Efficient"), verdict: bi(""), facts: [], focus: bi(""), date: "2026-12-10" },
    goal: {
      quality, label: bi(quality === "max_strength" ? "Max strength" : "Explosive"), status: "approved", startDate: "2026-12-14", endDate: opts.end ?? "2027-02-07",
      outcome: status ? {
        status, label: bi(status), verdict: bi(""), facts: [], nextStep: bi(""), dueRetest: !!opts.due,
        changes: opts.band ? [
          { metric: "imtp_peak_force_rel", primary: true, band: opts.band, changePct: 6.1, tePct: 5, teSource: "provisional" },
          ...(opts.guard ? [{ metric: "cmj_jump_height" as const, primary: false, band: opts.guard, changePct: -8, tePct: 3.7, teSource: "repeat_pairs" as const }] : []),
        ] : [],
      } : null,
      note: opts.note ? bi("note") : null,
    },
  };
}

const noise: NoiseRow[] = [
  { metric: "cmj_jump_height", label: bi("jump height"), tePct: 3.7, source: "repeat_pairs", pairs: 111 },
  { metric: "imtp_peak_force_rel", label: bi("max strength (IMTP, per kg)"), tePct: 5, source: "provisional", pairs: 0 },
];

describe("goalOutcomeReport", () => {
  it("counts improved of judged and splits by goal and jump style", () => {
    const r = goalOutcomeReport([
      row("Anna A", "max_strength", "achieved", { band: "real_better" }),
      row("Bjarni B", "max_strength", "no_change", { band: "within_noise", style: "slow_strategy" }),
      row("Carl C", "explosive", "achieved", { band: "real_better" }),
      row("Dóra D", "explosive", "no_retest"),
    ], noise, { today: "2027-02-10" });
    expect(r.verdict.en).toBe("2 of 3 players with a retest improved beyond the test's normal noise on their goal.");
    expect(r.tone).toBe("green");
    expect(r.totals).toMatchObject({ goals: 4, improved: 2, no_change: 1, waiting: 1 });
    expect(r.byGoal.find((g) => g.key === "max_strength")).toMatchObject({ goals: 2, improved: 1, no_change: 1 });
    expect(r.byStyle.map((g) => g.key)).toEqual(["efficient", "slow_strategy"]);
    expect(r.facts[1].en).toBe("By goal: Explosive 1 of 1 · Max strength 1 of 2 improved.");
    expect(r.players.map((p) => p.name)).toEqual(["Anna A", "Bjarni B", "Carl C", "Dóra D"]);
  });

  it("before any retest says when the window is, and names who is due", () => {
    const r = goalOutcomeReport([
      row("Anna A", "max_strength", "no_retest", { due: true }),
      row("Bjarni B", "explosive", "no_retest", { end: "2027-02-14" }),
    ], noise, { today: "2027-01-30" });
    expect(r.verdict.en).toBe("No retest yet: 2 goals are running, each read when its retest comes.");
    expect(r.tone).toBe("neutral");
    expect(r.retestWindow).toEqual({ from: "2027-02-01", to: "2027-02-14" });
    expect(r.facts[0].en).toBe("Due a retest now (week 6 or later): Anna.");
  });

  it("without names: no player table and no names in the text", () => {
    const r = goalOutcomeReport([row("Anna Jónsdóttir", "max_strength", "no_retest", { due: true })], noise, { today: "2027-01-30", anonymous: true });
    expect(r.players).toEqual([]);
    expect(JSON.stringify([r.verdict, r.facts, r.confidence])).not.toContain("Anna");
    expect(r.facts[0].en).toBe("1 goal is due a retest now (week 6 or later).");
  });

  it("says which tests' noise is measured and which provisional, only for tests the goals used", () => {
    const r = goalOutcomeReport([row("Anna A", "max_strength", "achieved", { band: "real_better", guard: "within_noise" })], [...noise,
      { metric: "sprint_30m", label: bi("30 m sprint"), tePct: 2, source: "provisional", pairs: 3 }], { today: "2027-02-10" });
    expect(r.noise.map((n) => n.metric)).toEqual(["cmj_jump_height", "imtp_peak_force_rel"]);
    expect(r.facts.some((f) => f.en === "Noise measured from the squad's own repeat tests: jump height. Provisional until two tests a few days apart exist (10 pairs): max strength (IMTP, per kg).")).toBe(true);
    expect(r.confidence.en).toBe("1 of 1 goals have a retest · noise measured for 1 of 2 tests");
  });

  it("flags a guard test that dropped, and leaves fixed-mark goals out", () => {
    const fixed = row("Eva E", "braking", null);
    const r = goalOutcomeReport([row("Anna A", "max_strength", "achieved", { band: "real_better", guard: "real_worse" }), fixed], noise, { today: "2027-02-10" });
    expect(r.leftOut).toBe(1);
    expect(r.totals.goals).toBe(1);
    expect(r.facts.some((f) => f.en.startsWith("Watch: a test the goal must not lower dropped for 1 player"))).toBe(true);
  });

  it("amber when under half improved; the change line reads the goal's own tests only", () => {
    const r = goalOutcomeReport([
      row("A", "max_strength", "partly", { band: "likely_better" }),
      row("B", "max_strength", "worse", { band: "real_worse" }),
    ], noise, { today: "2027-02-10" });
    expect(r.tone).toBe("amber");
    expect(changeLine([
      { metric: "imtp_peak_force_rel", primary: true, band: "real_better", changePct: 6.1, tePct: 5, teSource: "provisional" },
      { metric: "cmj_jump_height", primary: false, band: "within_noise", changePct: -1, tePct: 3.7, teSource: "repeat_pairs" },
    ])).toEqual({ en: "max strength (IMTP, per kg) +6.1% · real gain", is: "hámarksstyrkur (IMTP, á kg) +6,1% · raunveruleg framför" });
  });

  it("no goals read: says so plainly", () => {
    expect(goalOutcomeReport([], noise, { today: "2027-02-10" }).verdict.en).toBe("No goal in the last 90 days is read against the tests yet.");
  });
});
