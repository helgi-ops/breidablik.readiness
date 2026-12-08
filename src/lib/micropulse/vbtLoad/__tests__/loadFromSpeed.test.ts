import { describe, expect, it } from "vitest";
import {
  aimSpeed, buildLoadSpeedModel, dayZoneForLift, lastLifted, zoneForItem, liftIdForSourceName, liftIdInText, resolveLiftZone, loadChangeFromNewestDay, squadSlope, suggestLoad, type SpeedSet,
} from "../loadFromSpeed";

// v = 1.30 − 0.005·kg (a clean line): 100 kg → 0.80, 120 → 0.70, 140 → 0.60.
const line = (pid: string, date: string, kgs: number[], off = 0): SpeedSet[] => kgs.map((kg) => ({ playerId: pid, date, loadKg: kg, meanV: 1.3 - 0.005 * kg + off }));

describe("loadFromSpeed", () => {
  it("maps GymAware names and the day's zone", () => {
    expect(liftIdForSourceName("Deadlift (Trap Bar)")).toBe("ex_trap_bar_dl");
    expect(liftIdForSourceName("Squat (Bulgarian Split)")).toBe("ex_bulgarian_ss");
    expect(liftIdForSourceName("Bench")).toBeNull();
    expect(dayZoneForLift("MD-4", "ex_trap_bar_dl")).toEqual({ min: 0.55, max: 0.8 });
    expect(dayZoneForLift("MD+3", "ex_trap_bar_dl")).toEqual({ min: 0.55, max: 0.8 });
    expect(dayZoneForLift("MD-3", "ex_trap_bar_dl")).toEqual({ min: 0.8, max: null });
    expect(dayZoneForLift("MD-4", "ex_bulgarian_ss")).toEqual({ min: 0.41, max: 0.5 });
    expect(dayZoneForLift("MD-3", "ex_bulgarian_ss")).toBeNull();
    // The session item's own zone wins.
    expect(dayZoneForLift("MD-4", "ex_bulgarian_ss", { min: 1, max: 1.3 })).toEqual({ min: 1, max: 1.3 });
    expect(aimSpeed({ min: 0.55, max: 0.8 })).toBeCloseTo(0.675);
    expect(aimSpeed({ min: 0.8, max: null })).toBeCloseTo(0.86);
  });

  it("reads his own line when he has 3+ weights, and rounds to 2.5 kg", () => {
    const m = buildLoadSpeedModel(line("a", "2026-04-07", [100, 120, 140]), null);
    expect(m?.method).toBe("own_line");
    const s = suggestLoad(m, { min: 0.55, max: 0.8 }, "2026-04-10")!;
    // aim 0.675 → (1.3 − 0.675)/0.005 = 125 kg
    expect(s.kg).toBe(125);
    expect(s.stale).toBe(false);
    expect(s.headline.en).toBe("Suggested weight today: 125 kg");
    expect(s.facts[1].en).toContain("own load–speed line: 3 sets at 3 weights");
  });

  it("falls back to his last set moved by the squad slope, and caps at 10% above his heaviest", () => {
    const squad = [...line("a", "2026-04-01", [100, 140]), ...line("b", "2026-04-01", [80, 120]), ...line("c", "2026-04-01", [90, 110])];
    const k = squadSlope(squad)!;
    expect(k).toBeCloseTo(-0.005);
    // One weight only: 100 kg at 0.90 m/s (faster than the squad line) → aim 0.675 is 0.225 slower → +45 kg → 145, capped to 110.
    const m = buildLoadSpeedModel([{ playerId: "d", date: "2026-04-07", loadKg: 100, meanV: 0.9 }], k);
    expect(m?.method).toBe("last_set");
    const s = suggestLoad(m, { min: 0.55, max: 0.8 }, "2026-12-06")!;
    expect(s.kg).toBe(110);
    expect(s.capped).toBe("high");
    expect(s.stale).toBe(true);
    expect(s.headline.en).toBe("Start weight today: about 110 kg");
    expect(s.facts.at(-1)!.en).toContain("Measured 8 months ago — a start weight");
  });

  it("gives no number without a model (one weight, no squad slope)", () => {
    expect(buildLoadSpeedModel([{ playerId: "d", date: "2026-04-07", loadKg: 100, meanV: 0.9 }], null)).toBeNull();
    expect(squadSlope(line("a", "2026-04-01", [100, 140]))).toBeNull();
    expect(suggestLoad(null, { min: 0.55, max: 0.8 }, "2026-12-06")).toBeNull();
  });

  it("names the goal when the zone is the goal plan's", () => {
    const m = buildLoadSpeedModel(line("a", "2026-12-03", [100, 120, 140]), null);
    const it1 = zoneForItem("MD-4", "ex_trap_bar_dl", { min: 0.8, max: 0.9 }, "explosive");
    expect(it1).toEqual({ zone: { min: 0.8, max: 0.9 }, goal: "explosive" });
    expect(suggestLoad(m, it1.zone, "2026-12-07", it1.goal)!.facts[0].is).toBe("Miðaðu við um 0,85 m/s — svæði markmiðsins þíns (Sprengikraftur) 0,80–0,90 m/s.");
    // No item zone → the day rule's, never labelled as the goal's.
    expect(zoneForItem("MD-4", "ex_trap_bar_dl", undefined, "explosive")).toEqual({ zone: { min: 0.55, max: 0.8 }, goal: null });
    expect(suggestLoad(m, { min: 0.55, max: 0.8 }, "2026-12-07")!.facts[0].en).toBe("Aim about 0.68 m/s — today's zone 0.55–0.80 m/s.");
  });

  it("last time = heaviest weight on his newest day before today", () => {
    const sets = [
      { date: "2026-04-01", loadKg: 130 },
      { date: "2026-04-07", loadKg: 100 }, { date: "2026-04-07", loadKg: 120 },
      { date: "2026-12-06", loadKg: 140 }, // today — not 'last time'
    ];
    expect(lastLifted(sets, "2026-12-06")).toEqual({ date: "2026-04-07", kg: 120 });
    expect(lastLifted([{ date: "2026-12-06", loadKg: 140 }], "2026-12-06")).toBeNull();
    expect(lastLifted([], "2026-12-06")).toBeNull();
  });

  it("moves the weight up when the same weight moves faster, and says why", () => {
    const sets = [...line("a", "2026-03-20", [100, 120, 140]), ...line("a", "2026-04-07", [100, 120, 140], 0.05)];
    const ch = loadChangeFromNewestDay(sets, null, { min: 0.55, max: 0.8 }, "2026-04-08")!;
    expect(ch.nowKg).toBeGreaterThan(ch.prevKg);
    expect(ch.prevKg).toBe(125);
    expect(ch.reason.en).toBe("140 kg moved 0.65 m/s on 2026-04-07 (was 0.60 on 2026-03-20).");
  });
});

describe("resolveLiftZone — one place for the speed target (2026-12-08)", () => {
  it("order: the item's zone, the day's zone, the written %, then none", () => {
    expect(resolveLiftZone("MD-4", "ex_trap_bar_dl", { min: 0.3, max: 0.5 }, "max_strength", "60% 1RM")).toEqual({ zone: { min: 0.3, max: 0.5 }, basis: { kind: "item", goal: "max_strength" } });
    expect(resolveLiftZone("MD-4", "ex_trap_bar_dl", undefined, undefined, "60% 1RM")).toEqual({ zone: { min: 0.55, max: 0.8 }, basis: { kind: "day" } });
    const pct = resolveLiftZone("MD-2", "ex_trap_bar_dl", undefined, undefined, "80% 1RM");
    expect(pct.basis).toEqual({ kind: "pct", pctText: "80%", ref: "Gantois 2023" });
    expect(pct.zone!.min).toBeLessThan(0.565);
    expect(pct.zone!.max!).toBeGreaterThan(0.565);
    expect(resolveLiftZone("MD-2", "ex_trap_bar_dl", undefined, undefined, "RPE 7")).toEqual({ zone: null, basis: null });
    expect(resolveLiftZone(null, "ex_bb_bench_press", undefined, undefined, "80% 1RM")).toEqual({ zone: null, basis: null });
  });

  it("a % day reads the weight off his own line and says where the speed comes from", () => {
    const own = [60, 80, 100, 120].map((kg, i) => ({ playerId: "p", date: "2026-11-20", loadKg: kg, meanV: 1.1 - i * 0.2 }));
    const model = buildLoadSpeedModel(own, null);
    const { zone, basis } = resolveLiftZone("MD-2", "ex_trap_bar_dl", undefined, undefined, "80% 1RM");
    const s = suggestLoad(model, zone, "2026-12-08", null, basis)!;
    // line: v = 1.7 − 0.01·kg → 0.565 m/s at 113.5 kg → 112.5
    expect(s.kg).toBe(112.5);
    expect(s.facts[0].en).toBe("Aim about 0.56 m/s — the speed 80% of max moves at in this lift (Gantois 2023).");
    expect(s.facts[0].is).toContain("80% af hámarki");
  });

  it("old numbers are used until new ones come: an 8-month-old measurement still gives a start weight", () => {
    const own = [60, 80, 100].map((kg, i) => ({ playerId: "p", date: "2026-04-07", loadKg: kg, meanV: 1.0 - i * 0.15 }));
    const s = suggestLoad(buildLoadSpeedModel(own, null), { min: 0.55, max: 0.8 }, "2026-12-08")!;
    expect(s.stale).toBe(true);
    expect(s.kg).toBeGreaterThan(0);
    expect(s.headline.en).toMatch(/^Start weight today: about \d/);
  });

  it("the bench press is read (GymAware's name) but has no day zone", () => {
    expect(liftIdForSourceName("Bench Press")).toBe("ex_bb_bench_press");
    expect(resolveLiftZone("MD-4", "ex_bb_bench_press").zone).toBeNull();
  });
});

describe("liftIdInText — hand-written TV lines", () => {
  it("names the lift, loose on spelling, strict on the lift", () => {
    expect(liftIdInText("Trap Bar Deadlift 3x5 @ 0.55–0.80 m/s")).toBe("ex_trap_bar_dl");
    expect(liftIdInText("Hex-bar DL · 3×3")).toBe("ex_trap_bar_dl");
    expect(liftIdInText("Bulgarian split squat 3x8")).toBe("ex_bulgarian_ss");
    expect(liftIdInText("Bench press 3x5")).toBe("ex_bb_bench_press");
    expect(liftIdInText("DB bench press 3x8")).toBeNull();
    expect(liftIdInText("Romanian deadlift 3x6")).toBeNull();
    expect(liftIdInText("")).toBeNull();
  });
});
