import { describe, it, expect } from "vitest";
import { computeTeamDecision, type PlayerSignal } from "../engine";

const squad = (z: number, zPrev: number): PlayerSignal[] =>
  Array.from({ length: 10 }, (_, i) => ({ player_id: `p${i}`, z, z_prev: zPrev }));
const yday = { hsr_m: 400, acc_dec_total: 60, total_distance_m: 6000, max_velocity_pct: 80 };

describe("team drop lowers the team score", () => {
  it("a squad that dropped fast (median Δz −1.0) scores lower than a steady squad at the same z", () => {
    const steady = computeTeamDecision(squad(-0.5, -0.5), yday);
    const dropped = computeTeamDecision(squad(-0.5, 0.5), yday);
    expect(dropped.decision_score).toBeLessThan(steady.decision_score);
    // The drop flag alone takes 12 off; Δz also feeds the fatigue read, so the total gap is larger.
    // Before the 2026-12-22 fix the flag netted +3, and this gap was only 7.
    expect(steady.decision_score - dropped.decision_score).toBeGreaterThanOrEqual(12);
  });
});
