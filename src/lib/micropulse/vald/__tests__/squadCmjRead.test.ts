import { describe, expect, it } from "vitest";
import { buildSquadCmjRead } from "../squadCmjRead";

const snap = (flag: string | null, at: string | null, drop: number | null, ct?: { s: string; d: number }) => ({
  neuromuscularFlag: flag,
  latestCmjAt: at,
  cmj: {
    baseline: 50, latest: 50 * (1 + (drop ?? 0) / 100), delta_percent: drop,
    rsi_mod: { latest: 0.5, delta_percent: drop },
    phase: { available: true, metrics: ct ? [{ metric: "timeToTakeoff", status: ct.s, delta_percent: ct.d, threshold_percent: 11 }] : [] },
  },
});

describe("buildSquadCmjRead", () => {
  it("says so when nobody jumped inside the window", () => {
    const r = buildSquadCmjRead([{ id: "a", name: "Arnór", snap: snap(null, null, null) }], "2026-12-06", "2025-06-08");
    expect(r.tone).toBe("none");
    expect(r.verdict).toBe("No jump test in the last 7 days — no fatigue read for the squad");
    expect(r.facts[0]).toBe("Last squad jump test: 2025-06-08.");
    expect(r.untested).toEqual(["Arnór"]);
  });

  it("leads with the players well below, sorts rows worst first and names slower contraction times", () => {
    const r = buildSquadCmjRead([
      { id: "1", name: "Bjarni", snap: snap("green", "2026-12-05T09:00:00Z", -1, { s: "noise", d: 2 }) },
      { id: "2", name: "Aron", snap: snap("red", "2026-12-05T09:00:00Z", -12, { s: "real", d: 15 }) },
      { id: "3", name: "Davíð", snap: snap("yellow", "2026-12-04T09:00:00Z", -6) },
      { id: "4", name: "Old", snap: snap("red", "2026-10-01T09:00:00Z", -20) },
    ], "2026-12-06");
    expect(r.tone).toBe("down");
    expect(r.verdict).toBe("1 player well below their usual jump: Aron");
    expect(r.rows.map((x) => x.name)).toEqual(["Aron", "Davíð", "Bjarni"]);
    expect(r.facts[0]).toBe("3 of 4 jumped in the last 7 days: 1 in range, 1 a little below, 1 well below.");
    expect(r.facts[1]).toBe("Slower off the ground (contraction time, beyond noise): Aron.");
    expect(r.facts[2]).toBe("No jump in the last 7 days: 1 player.");
    expect(r.untested).toEqual(["Old"]);
  });

  it("reads an all-green squad plainly", () => {
    const r = buildSquadCmjRead([{ id: "1", name: "B", snap: snap("green", "2026-12-06T09:00:00Z", 1, { s: "noise", d: 1 }) }], "2026-12-06");
    expect(r.verdict).toBe("Every tested player is in his usual range — no sign of neuromuscular fatigue");
    expect(r.facts[1]).toBe("Contraction time, RSI and the other jump phases: no change beyond measurement noise.");
  });

  it("does not call first jumps 'in range' — says there is no usual yet and shows the jump's own values", () => {
    const first = (at: string) => ({
      neuromuscularFlag: null,
      latestCmjAt: at,
      cmj: {
        baseline: null, latest: 37.63, delta_percent: null, baseline_status: "no_prior",
        rsi_mod: { latest: 0.433, delta_percent: null },
        phase: { available: false, metrics: [{ metric: "timeToTakeoff", status: "insufficient", latest: 876, delta_percent: null, threshold_percent: 11.55 }] },
      },
    });
    const r = buildSquadCmjRead([
      { id: "1", name: "Orri", snap: first("2026-12-03T14:00:00Z") },
      { id: "2", name: "Birkir", snap: first("2026-12-03T14:00:00Z") },
      { id: "3", name: "Old", snap: snap(null, null, null) },
    ], "2026-12-06");
    expect(r.tone).toBe("none");
    expect(r.verdict).toBe("2 players jumped in the last 7 days — all first jumps, so no fatigue read yet");
    expect(r.facts[0]).toContain("That usual is set from 3 earlier jumps within 90 days");
    expect(r.facts[2]).toBe("No jump in the last 7 days: 1 player.");
    expect(r.rows[0].read.values).toEqual({ jumpCm: 37.63, ctMs: 876, rsiMod: 0.433 });
    expect(r.rows[0].read.verdict).toBe("First jump on record — no usual to compare with yet, so no fatigue read");
    expect(r.rows[0].read.facts[0]).toBe("Jump height 37.6 cm · contraction time 876 ms · RSI-modified 0.43 · 2026-12-03");
  });

  it("with some comparable and some new players, the phase claim covers only the comparable ones", () => {
    const r = buildSquadCmjRead([
      { id: "1", name: "B", snap: snap("green", "2026-12-06T09:00:00Z", 1) },
      { id: "2", name: "New", snap: { neuromuscularFlag: null, latestCmjAt: "2026-12-05T09:00:00Z", cmj: { latest: 40, delta_percent: null, baseline_status: "too_few", phase: { metrics: [] } } } },
    ], "2026-12-06");
    expect(r.verdict).toBe("Every comparable player is in his usual range — no sign of neuromuscular fatigue");
    expect(r.facts[1]).toBe("New: too few jumps yet for a usual — not counted.");
    expect(r.rows.find((x) => x.name === "New")!.read.verdict).toBe("Too few jumps yet to set his usual — no fatigue read yet");
  });
});
