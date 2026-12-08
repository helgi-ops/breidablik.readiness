import { describe, expect, it } from "vitest";
import { buildRtpReportDocument } from "../rtpReportDocument";
import { buildSmartSpeedRead, type SmartSpeedRow } from "@/lib/integrations/vald/smartspeedRead";
import type { RtpAssessment } from "../types";

// The smallest assessment the report builder reads (everything else empty).
const a = {
  mode: "PERFORMANCE", assessmentDate: "2026-12-08", generatedAt: "2026-12-08T12:00:00Z", decision: "Cleared",
  player: { id: "p1", fullName: "Test Player", position: null, ageYears: null, bodyMassKg: null, teamId: "t1" },
  injury: null, domains: [], cmj: null, imtp: null, battery: [], limbStrength: [], cod: null, valgus: null,
  criteria: [], criteriaMet: 0, criteriaTotal: 0, recommendations: [], benchmarkPop: "male_football",
  coverage: { present: [], pending: [] },
} as unknown as RtpAssessment;

const row = (test_date: string, test_type: string, result_value: number, split_10m_s: number | null = null): SmartSpeedRow =>
  ({ test_date, test_type, result_value, source: "vald_smartspeed", notes: null, split_10m_s });

describe("VALD Assessment PDF: sprint section (2026-12-08)", () => {
  it("no SmartSpeed read → no sprint section", () => {
    expect(buildRtpReportDocument(a, null, null, null).sections.some((s) => s.id === "sprint-gates")).toBe(false);
  });

  it("the card's read: latest vs own best, the 10–30 m of the same run, the cited reference, the set-up caveat", () => {
    const read = buildSmartSpeedRead([
      row("2026-10-01", "sprint_30m", 4.25),
      row("2026-12-08", "sprint_10m", 1.72),
      row("2026-12-08", "sprint_30m", 4.2, 1.78),
    ], "male_football");
    const s = buildRtpReportDocument(a, null, null, read).sections.find((x) => x.id === "sprint-gates")!;
    expect(s.title).toBe("Sprint (timing gates)");
    const rows = s.data as { metric: string; value: string }[];
    const by = (m: string) => rows.find((r) => r.metric === m)?.value;
    expect(by("10 m (2026-12-08)")).toBe("1.72 s · first test");
    expect(by("30 m (2026-12-08)")).toBe("4.20 s · own best · 2 test days");
    expect(by("10–30 m (same run)")).toBe("2.42 s · 29.8 km/h average · 10 m split 1.78 s");
    expect(by("Reference 30 m")).toMatch(/slower than the reference \(≈4\.17 s\) — 87 Polish first-league professionals \(Oleksy 2024\)$/);
    expect(by("Set-up")).toMatch(/Bezuglov 2025/);
  });
});
