import { describe, it, expect } from "vitest";
import { imtpDeficitsFromMetrics, IMTP_THRESHOLDS, type ImtpMetrics } from "../imtpSignals";
import { reconcile } from "../reconcile";

const base = (p: Partial<ImtpMetrics>): ImtpMetrics => ({ relForcePeak: null, peakForce: null, rfd100: null, cmjConcentricPeakForce: null, date: "2026-09-09", ...p });

describe("IMTP writer — VALD max-strength driver", () => {
  it("high DSI (> 0.8) → force_deficit (max-strength), confirmed, source vald", () => {
    // CMJ concentric peak 2600 N ÷ IMTP peak 3000 N = 0.867 > 0.8
    const [d] = imtpDeficitsFromMetrics(base({ peakForce: 3000, cmjConcentricPeakForce: 2600 }));
    expect(d.quality).toBe("force_deficit");
    expect(d.source).toBe("vald");
    expect(d.status).toBe("confirmed");
  });

  it("low DSI (< 0.6) → velocity_deficit (ballistic / speed-strength)", () => {
    const [d] = imtpDeficitsFromMetrics(base({ peakForce: 3000, cmjConcentricPeakForce: 1500 })); // 0.5
    expect(d.quality).toBe("velocity_deficit");
  });

  it("balanced DSI (0.6–0.8) → no F-V deficit from DSI", () => {
    const rows = imtpDeficitsFromMetrics(base({ peakForce: 3000, cmjConcentricPeakForce: 2100 })); // 0.7
    expect(rows.some((r) => r.quality === "force_deficit" || r.quality === "velocity_deficit")).toBe(false);
  });

  it("pull per kg in the team's lowest third → force_deficit when DSI is unavailable", () => {
    const [d] = imtpDeficitsFromMetrics(base({ relForcePeak: 24.5, relTeam: { lower: 26.04, n: 16 } }));
    expect(d.quality).toBe("force_deficit");
    expect(d.provenance.en).toContain("lowest third of the team (under 26.0 N/kg, 16 tested");
  });

  it("pull per kg at/above the team's cut-off, or no cut-off → no N/kg row (the old 28 N/kg floor is gone)", () => {
    expect(imtpDeficitsFromMetrics(base({ relForcePeak: 26.1, relTeam: { lower: 26.04, n: 16 } }))).toEqual([]);
    expect(imtpDeficitsFromMetrics(base({ relForcePeak: 20, relTeam: null }))).toEqual([]);
    expect(imtpDeficitsFromMetrics(base({ relForcePeak: 20 }))).toEqual([]);
  });

  it("DSI already fired force → no second N/kg force row", () => {
    const rows = imtpDeficitsFromMetrics(base({ peakForce: 3000, cmjConcentricPeakForce: 2600, relForcePeak: 20, relTeam: { lower: 26, n: 16 } }));
    expect(rows.filter((r) => r.quality === "force_deficit")).toHaveLength(1);
  });

  it("no IMTP metrics → no rows (honest; VBT still covers force/velocity)", () => {
    expect(imtpDeficitsFromMetrics(base({}))).toEqual([]);
  });

  it("DSI thresholds are configurable", () => {
    expect(IMTP_THRESHOLDS.dsiHigh).toBe(0.8);
    // A stricter DSI ceiling fires where the default would not (0.75).
    const [d] = imtpDeficitsFromMetrics(base({ peakForce: 3000, cmjConcentricPeakForce: 2250 }), { ...IMTP_THRESHOLDS, dsiHigh: 0.7 });
    expect(d.quality).toBe("force_deficit");
  });

  it("IMTP + VBT agreeing on force_deficit reconcile to ONE higher-confidence deficit", () => {
    const imtp = imtpDeficitsFromMetrics(base({ peakForce: 3000, cmjConcentricPeakForce: 2600 })); // force_deficit
    const out = reconcile([
      ...imtp,
      { quality: "force_deficit", source: "vbt", status: "confirmed", confidence: 0.8, provenance: { en: "VBT", is: "VBT" } },
    ]);
    const d = out.find((x) => x.quality === "force_deficit")!;
    expect(d.sources.map((s) => s.source).sort()).toEqual(["vald", "vbt"]);
    expect(d.confidence).toBeGreaterThan(0.85); // agreement bonus
  });

  it("RFD 0–100 ms in the team's lowest third → reactive_strength (team-relative, not a fixed number)", () => {
    const rows = imtpDeficitsFromMetrics(base({ rfd100: 3900, rfdTeam: { lower: 4200, n: 16 } }));
    const r = rows.find((x) => x.quality === "reactive_strength")!;
    expect(r.value).toBe(3900);
    expect(r.provenance.en).toContain("lowest third of the team");
    expect(r.provenance.en).toContain("under 4200 N/s, 16 tested");
  });

  it("RFD at or above the team's cut-off → no reactive row, however low the number", () => {
    expect(imtpDeficitsFromMetrics(base({ rfd100: 4200, rfdTeam: { lower: 4200, n: 16 } })).some((x) => x.quality === "reactive_strength")).toBe(false);
    expect(imtpDeficitsFromMetrics(base({ rfd100: 2000, rfdTeam: { lower: 1800, n: 6 } })).some((x) => x.quality === "reactive_strength")).toBe(false);
  });

  it("no team cut-off (too few tested) → no reactive row (the old 3,500 N/s rule is gone)", () => {
    expect(imtpDeficitsFromMetrics(base({ rfd100: 1000, rfdTeam: null })).some((x) => x.quality === "reactive_strength")).toBe(false);
    expect(imtpDeficitsFromMetrics(base({ rfd100: 1000 })).some((x) => x.quality === "reactive_strength")).toBe(false);
  });
});
