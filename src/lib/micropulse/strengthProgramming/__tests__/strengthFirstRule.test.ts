import { describe, it, expect } from "vitest";
import { applyStrengthEmphasis, strengthFirstPlan, STRENGTH_FIRST_RULE } from "../strengthFirstRule";
import { DSI_SESSION_RULE, type DsiSessionRead } from "../dsiRule";
import type { SessionBlock } from "../types";

const heavy = (reps = "3", intensity = "80–85% 1RM"): SessionBlock[] => [{
  type: "STRENGTH", titleEN: "Strength", titleIS: "Styrkur",
  exercises: [{ exerciseId: "ex_back_squat", nameEN: "Back squat", nameIS: "Bak-hnébeygja", category: "COMPOUND_STRENGTH", dose: { sets: 4, reps, intensity } }],
} as unknown as SessionBlock];
const dose = (b: SessionBlock[]) => b[0].exercises[0].dose;

const weak = { nkg: 27.3, lower: 30.8, n: 16, testDate: "2026-12-01" };
const ballistic: DsiSessionRead = { tier: "ballistic", ratio: 0.5, squadN: 12, testDate: "2026-12-01" };
const concurrent: DsiSessionRead = { tier: "concurrent", ratio: 0.65, squadN: 12, testDate: "2026-12-01" };
const maxStr: DsiSessionRead = { tier: "max_strength", ratio: 0.85, squadN: 12, testDate: "2026-12-01" };

describe("strengthFirstPlan", () => {
  it("reads the pull per kg before DSI", () => {
    expect(strengthFirstPlan(ballistic, null)).toBe("dsi");
    expect(strengthFirstPlan(ballistic, weak)).toBe("strength_first");
    expect(strengthFirstPlan(concurrent, weak)).toBe("strength_first");
    expect(strengthFirstPlan(null, weak)).toBe("strength_first");
    expect(strengthFirstPlan(maxStr, weak)).toBe("dsi_already_heavier");
  });
});

describe("applyStrengthEmphasis", () => {
  it("not in the lowest third: the DSI rule as before", () => {
    const b = heavy();
    const said = applyStrengthEmphasis(b, ballistic, null);
    expect(dose(b).intensity).toBe("75–80% 1RM");
    expect(said[0].ruleId).toBe(DSI_SESSION_RULE);
  });
  it("weak pull + low DSI: never lighter — 3 points heavier instead, same sets and reps", () => {
    const b = heavy();
    const said = applyStrengthEmphasis(b, ballistic, weak);
    expect(dose(b).intensity).toBe("83–88% 1RM");
    expect([dose(b).sets, dose(b).reps]).toEqual([4, "3"]);
    expect(said).toHaveLength(1);
    expect(said[0].ruleId).toBe(STRENGTH_FIRST_RULE);
    expect(said[0].triggerEN).toContain("27.3 N/kg");
    expect(said[0].triggerEN).toContain("under 30.8 N/kg, 16 tested");
    expect(said[0].actionEN).toContain("made it lighter");
    expect(said[0].triggerIS).toContain("27,3");
  });
  it("weak pull + middle DSI or no DSI read: 3 points heavier", () => {
    const b = heavy(); applyStrengthEmphasis(b, concurrent, weak);
    expect(dose(b).intensity).toBe("83–88% 1RM");
    const c = heavy(); const said = applyStrengthEmphasis(c, null, weak);
    expect(dose(c).intensity).toBe("83–88% 1RM");
    expect(said[0].actionEN).not.toContain("ratio");
  });
  it("weak pull + high DSI: the DSI shift once, not twice", () => {
    const b = heavy("3", "85–88% 1RM");
    const said = applyStrengthEmphasis(b, maxStr, weak);
    expect(dose(b).intensity).toBe("88–90% 1RM");
    expect(said.map((a) => a.ruleId)).toEqual([DSI_SESSION_RULE]);
    expect(said[0].triggerEN).toContain("mid-thigh pull 27.3 N/kg");
  });
  it("same guards as the DSI rule: sets of 5+, light methods and goal-plan lifts are left alone", () => {
    expect(applyStrengthEmphasis(heavy("5"), ballistic, weak)).toEqual([]);
    const five = heavy("5"); applyStrengthEmphasis(five, ballistic, weak);
    expect(dose(five).intensity).toBe("80–85% 1RM"); // not made lighter either
    expect(applyStrengthEmphasis(heavy("3", "70% 1RM"), null, weak)).toEqual([]);
    const g = heavy();
    (g[0].exercises[0] as unknown as { goalPlan: unknown }).goalPlan = { quality: "max_strength", week: 2 };
    expect(applyStrengthEmphasis(g, ballistic, weak)).toEqual([]);
    expect(dose(g).intensity).toBe("80–85% 1RM");
  });
});
