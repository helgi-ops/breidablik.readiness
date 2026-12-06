import { describe, expect, it } from "vitest";
import { buildCmjFatigueRead } from "../cmjFatigueRead";

const cmj = (over: Record<string, unknown> = {}) => ({
  baseline: 50.2,
  latest: 46.1,
  delta_percent: -8.2,
  rsi_mod: { latest: 0.48, delta_percent: -9.1 },
  phase: {
    available: true,
    worst_real: { metric: "timeToTakeoff", label: { en: "spent longer getting off the ground than usual", is: "x" } },
    metrics: [
      { metric: "peakForce", status: "noise", delta_percent: -1.2, threshold_percent: 7.5 },
      { metric: "timeToTakeoff", status: "real", delta_percent: 14.3, threshold_percent: 11.6 },
    ],
  },
  ...over,
});

describe("buildCmjFatigueRead", () => {
  it("says no test when there is none", () => {
    expect(buildCmjFatigueRead(null, "2026-12-06").tone).toBe("none");
  });

  it("reads an old jump the snapshot no longer sees as too old", () => {
    const r = buildCmjFatigueRead({ neuromuscularFlag: null, latestCmjAt: null, cmj: null }, "2026-12-06", "2025-05-16");
    expect(r.tone).toBe("stale");
    expect(r.facts[0]).toBe("Last CMJ 2025-05-16 (19 months ago); the check needs one within 7 days.");
  });

  it("reads an old jump as too old, whatever the snapshot said", () => {
    const r = buildCmjFatigueRead({ neuromuscularFlag: "red", latestCmjAt: "2025-05-16T10:00:00Z", cmj: cmj() }, "2026-12-06");
    expect(r.tone).toBe("stale");
    expect(r.facts[0]).toContain("2025-05-16");
  });

  it("names contraction time and RSI first on a fresh yellow jump", () => {
    const r = buildCmjFatigueRead({ neuromuscularFlag: "yellow", latestCmjAt: "2026-12-05T09:00:00Z", cmj: cmj() }, "2026-12-06");
    expect(r.tone).toBe("watch");
    expect(r.verdict).toContain("-8.2%");
    expect(r.facts[0]).toBe("Jump height 46.1 cm vs his usual 50.2 cm (-8.2%) · 2026-12-05");
    expect(r.facts[1]).toBe("contraction time +14.3% (real change) · RSI-modified 0.48 (-9.1%) vs his usual");
    expect(r.facts[2]).toContain("spent longer getting off the ground");
    expect(r.metrics.map((m) => m.key)).toEqual(["timeToTakeoff", "peakForce"]);
  });

  it("with no usual yet, shows the jump's own values and the rule that sets the usual", () => {
    const r = buildCmjFatigueRead({ neuromuscularFlag: null, latestCmjAt: "2026-12-06T09:00:00Z", cmj: { latest: 44, delta_percent: null, phase: { available: false } } }, "2026-12-06");
    expect(r.tone).toBe("no_baseline");
    expect(r.verdict).toBe("Too few jumps yet to set his usual — no fatigue read yet");
    expect(r.facts[0]).toBe("Jump height 44.0 cm · 2026-12-06");
    expect(r.facts[1]).toContain("3 earlier jumps within 90 days");
  });

  it("says when the timing metrics are missing from a compared jump", () => {
    const r = buildCmjFatigueRead({ neuromuscularFlag: "green", latestCmjAt: "2026-12-06T09:00:00Z", cmj: { baseline: 44, latest: 44, delta_percent: 0, phase: { available: false } } }, "2026-12-06");
    expect(r.tone).toBe("ok");
    expect(r.facts).toContain("Contraction time and RSI-modified are not in this jump's export");
  });
});
