import { describe, expect, it } from "vitest";
import type { DsiCoverageInput } from "../deriveDsi";
import { buildPowerTable, powerPair, sortPower } from "../relPower";
import { powerFacts, powerPairLine, powerPlayerLine, powerRead } from "../relPowerText";

const TODAY = "2026-12-17";
const p = (pullN: number, kg: number, wkg: number, o: Partial<DsiCoverageInput> = {}): DsiCoverageInput => ({
  cmjPeakForceN: 1800, imtpPeakForceN: pullN, imtpRelNkg: Math.round((pullN / kg) * 10) / 10, cmjPeakPowerW: Math.round(wkg * kg), cmjRelPowerWkg: wkg,
  cmjJumpHeightCm: 40, cmjTestDate: "2026-12-02", imtpTestDate: "2026-12-04", ...o,
});
const roster = (ids: string[]) => ids.map((id) => ({ id, full_name: `${id} Test` }));
const team = new Map<string, DsiCoverageInput>([
  ["Ari", p(3060, 82, 59)], // 37.3 N/kg: strong, powerful
  ["Ben", p(2270, 73, 59)], // 31.1
  ["Cal", p(3120, 83, 47)], // 37.6: strong, power behind
  ["Dan", p(2240, 83, 55)], // 27.0
  ["Eli", p(2400, 77, 54)], // 31.2
]);

describe("strength and power, in total and per kg", () => {
  it("reads each per-kg value against the team's middle, with a margin", () => {
    const t = buildPowerTable(team, roster([...team.keys()]), TODAY);
    expect(t.team).toMatchObject({ n: 5, pullNkg: 31.2, jumpWkg: 55 });
    const by = Object.fromEntries(t.rows.map((r) => [r.name.split(" ")[0], r]));
    expect(by.Ari).toMatchObject({ strength: "above", power: "above", bodyKg: 82 });
    expect(by.Ben).toMatchObject({ strength: "middle", power: "above" });
    expect(by.Cal).toMatchObject({ strength: "above", power: "below" });
    expect(by.Dan).toMatchObject({ strength: "below", power: "middle" });
    expect(powerRead(by.Cal, "EN")).toBe("Strength above · power below");
    expect(powerFacts(t, "EN").join(" ")).toContain("Strong per kg, but power below the team's middle: Cal.");
  });

  it("the example: same power per kg, different newtons, and whether the gap is only body weight", () => {
    const t = buildPowerTable(team, roster([...team.keys()]), TODAY);
    expect(powerPair(t.rows)!.map((r) => r.playerId)).toEqual(["Ari", "Ben"]);
    expect(powerPairLine(t, "EN")).toBe("Ari and Ben have about the same jump power per kg (59.0 and 59.0 W/kg), but Ari pulls 790 N more. Ari weighs 9 kg more and is stronger per kg too (37.3 against 31.1 N/kg).");
    expect(powerPairLine(t, "EN", "Cal")).toBe("");
    const heavy = buildPowerTable(new Map([["Ari", p(3100, 100, 55)], ["Ben", p(2170, 70, 55)]]), roster(["Ari", "Ben"]), TODAY);
    expect(powerPairLine(heavy, "EN")).toContain("Ari weighs 30 kg more; per kg they are about equally strong (31.0 and 31.0 N/kg).");
  });

  it("tests older than 12 months are not shown, and under 4 players there is no team read", () => {
    const t = buildPowerTable(new Map([["Ari", p(3060, 82, 59, { cmjTestDate: "2025-05-16" })], ["Ben", p(2270, 73, 59, { cmjTestDate: "2025-05-16", imtpTestDate: "2024-12-04" })]]), roster(["Ari", "Ben", "Cal"]), TODAY);
    expect(t.team).toBeNull();
    expect(t.untested).toBe(2);
    expect(t.rows).toHaveLength(1);
    expect(t.rows[0]).toMatchObject({ pullN: 3060, jumpW: null, jumpWkg: null, strength: null, power: null });
    expect(powerRead(t.rows[0], "EN")).toBe("");
    expect(powerPlayerLine(t.rows[0], t.team, "IS")).toBe("Á kg: tog 37,3 N/kg.");
  });

  it("sorts highest first with missing values last", () => {
    const t = buildPowerTable(new Map([...team, ["Fin", p(2500, 80, 50, { cmjRelPowerWkg: null })]]), roster([...team.keys(), "Fin"]), TODAY);
    expect(sortPower(t.rows, "jumpWkg").at(-1)!.playerId).toBe("Fin");
    expect(sortPower(t.rows, "pullN")[0].playerId).toBe("Cal");
  });
});
