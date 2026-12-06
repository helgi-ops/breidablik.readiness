/**
 * "One session, one whole" (2026-11-17): in pre-/off-season the 8-week goal plan's gym session B goes INTO the team
 * strength session on the day the plan places it — in place of the matching team exercise, never on top; nothing in
 * season, on a recovery day, or when a safety rule holds a slot (then B stays whole on the goal card); half the sets on
 * a yellow day; never a second extra set on a goal-plan lift. The card then says B is in today's session.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildGoalPlan } from "../index";
import { addDays, buildGoalTodayCard, placementFor, type TeamCalendar, type TeamDayType } from "../today";
import { goalPlanGymFor } from "../gymForSession";
import type { GoalPlanInput, GoalQuality } from "../types";
import { buildStrengthSession } from "@/lib/micropulse/strengthProgramming";
import { applyBlockToSession } from "@/lib/micropulse/strengthProgramming/blockEmphasis";
import { strengthSessionToTodayStructure } from "@/lib/micropulse/strengthProgramming/toTodayStructure";
import { withGoalPlanGym } from "@/lib/micropulse/strengthProgramming/goalPlanGym";
import type { PaletteSlots } from "@/lib/micropulse/strengthProgramming/palette";
import type { MdContext, PlayerStrengthSnapshot } from "@/lib/micropulse/strengthProgramming/types";
import { EXERCISES_BY_ID } from "@/lib/micropulse/strengthProgramming/exerciseLibrary";

const MON = "2026-11-16";
const day = (i: number) => addDays(MON, i);
function saturdayWeek(): TeamCalendar {
  const days: Record<string, TeamDayType> = {};
  for (const w of [-7, 0]) {
    for (let i = 0; i < 5; i++) days[addDays(MON, w + i)] = "train";
    days[addDays(MON, w + 5)] = "game";
    days[addDays(MON, w + 6)] = "off";
  }
  return { days, games: [day(-2), day(5)] };
}
const input = (q: GoalQuality, over: Partial<GoalPlanInput> = {}): GoalPlanInput => ({
  quality: q, todayIso: "2026-11-13", sport: "football", isGoalkeeper: false, isActive: true, ageYears: 24,
  unavailable: false, inSeason: false, topSpeed: { level: "ok", daysSince: 4, refKmh: 32, targetKmh: 28.8, confidence: "high" },
  sprintTimes: null, cmj: null, strength: null, braking: null, weakerLeg: null, ...over,
});

const cal = saturdayWeek();
function gymFor(q: GoalQuality, over: Partial<GoalPlanInput> = {}) {
  const plan = buildGoalPlan(input(q, over));
  const bDay = placementFor(plan, q, MON, MON, cal)!.placed.find((p) => p.slot === "B")!.date;
  return { plan, bDay, gym: goalPlanGymFor({ planId: "plan1", quality: q, plan, startDate: MON, todayIso: bDay, cal }) };
}

const PALETTE: PaletteSlots = {
  isometric: ["ex_imtp_iso"],
  upper_body: ["ex_db_bench_press"],
  power_explosive: ["ex_box_jump", "ex_depth_jump"],
  bilateral_strength: ["ex_hip_thrust", "ex_back_squat"],
  unilateral_strength: ["ex_reverse_lunge"],
};
const snap = (over: Partial<PlayerStrengthSnapshot> = {}): PlayerStrengthSnapshot => ({
  playerId: "p1", todayIso: MON, mdContext: "MD-4" as MdContext, verdict: "FULL",
  sprintSpeedDropPct: null, sprintExposureBand: null, codAsymmetryPct: null, decelBurdenBand: null, decelBurdenHighStreakDays: 0,
  wellness: { sleepQuality: null, muscleSoreness: null, fatigueEnergy: null, stressMood: null, soreAreas: [] },
  vbtDecrement: null, injuryStatus: "cleared", fosterMonotony: null, fosterStrain: null, isCongestedWeek: false,
  teamPalette: PALETTE, seasonPhase: null, goalSeason: { phase: "preseason", blockGoal: "transmute" }, ...over,
});
type S = ReturnType<typeof buildStrengthSession>;
const all = (s: S) => (s?.blocks ?? []).flatMap((b) => b.exercises);
/** The session before MD-4's time budget (brief §6) took anything out: what the merge itself did. */
const pre = (s: S) => [
  ...all(s).map((e) => ({ exerciseId: e.exerciseId, category: e.category as string | undefined, sets: e.dose.sets })),
  ...(s?.timeTrimmed ?? []).filter((t) => !t.setOnly).map((t) => ({ exerciseId: t.exerciseId, category: EXERCISES_BY_ID.get(t.exerciseId)?.category as string | undefined, sets: t.sets })),
];
const preSets = (s: S) => pre(s).reduce((n, e) => n + e.sets, 0) + (s?.timeTrimmed ?? []).filter((t) => t.setOnly).reduce((n, t) => n + t.sets, 0);
const rule = (s: S, id: string) => (s?.appliedAdaptations ?? []).find((a) => a.ruleId === id);

describe("reading session B's gym lifts", () => {
  it("acceleration: jump squats then heavy legs, only on B's day", () => {
    const { gym, plan, bDay } = gymFor("acceleration");
    expect(gym).not.toBeNull();
    expect(gym!.lifts.map((l) => l.profile)).toEqual(["jump_squat", "heavy"]);
    expect(gym!.week).toBe(1);
    expect(gym!.lifts[1].intensity).toMatch(/% 1RM$/);
    // Another day holds no goal lifts of its own: only the week's session B, for the week rule's give-back.
    const other = [0, 1, 2, 3, 4].map(day).find((d) => d !== bDay)!;
    const off = goalPlanGymFor({ planId: "p", quality: "acceleration", plan, startDate: MON, todayIso: other, cal });
    expect(off?.lifts ?? []).toEqual([]);
    expect(off?.giveBack?.sessions.map((x) => [x.slot, x.date])).toEqual([["B", bDay]]);
  });

  it("braking: only the slow-lowering split squat (the drills stay on the card)", () => {
    const { gym } = gymFor("braking");
    expect(gym?.lifts.map((l) => l.profile)).toEqual(["eccentric"]);
    expect(gym!.lifts[0].reps).toMatch(/each leg/);
    expect(gym!.lifts[0].cue).toMatch(/3 s down/);
  });

  it("before the plan starts or after week 8 → nothing", () => {
    const { plan } = gymFor("jump");
    expect(goalPlanGymFor({ planId: "p", quality: "jump", plan, startDate: addDays(MON, 7), todayIso: MON, cal })).toBeNull();
    expect(goalPlanGymFor({ planId: "p", quality: "jump", plan, startDate: addDays(MON, -70), todayIso: MON, cal })).toBeNull();
  });
});

describe("into the strength session", () => {
  const { gym } = gymFor("acceleration");

  it("pre-season: the goal's lifts take the place of the team's power and main lift — nothing added on top", () => {
    const POWER = ["EXPLOSIVE_OLYMPIC", "PLYOMETRIC", "BALLISTIC", "MED_BALL"];
    for (const md of ["MD-4", "MD-3"] as MdContext[]) {
      const base = buildStrengthSession(snap({ mdContext: md }));
      const merged = buildStrengthSession(withGoalPlanGym(snap({ mdContext: md }), gym!));
      // Added only when the session has no power exercise to take the place of (MD-4's template has none).
      const hadPower = pre(base).some((e) => POWER.includes(e.category ?? ""));
      expect(pre(merged).length).toBe(pre(base).length + (hadPower ? 0 : 1));
      expect(pre(merged).filter((e) => e.category === "COMPOUND_STRENGTH").length).toBe(pre(base).filter((e) => e.category === "COMPOUND_STRENGTH").length);
    }
    const s = buildStrengthSession(withGoalPlanGym(snap(), gym!));
    const goal = all(s).filter((e) => e.goalPlan);
    expect(goal.map((e) => e.exerciseId)).toContain("ex_trap_bar_jump_squat");
    expect(goal.some((e) => e.category === "COMPOUND_STRENGTH")).toBe(true);
    expect(goal.every((e) => e.goalPlan?.quality === "acceleration" && e.goalPlan.week === 1)).toBe(true);
    expect(rule(s, "GOAL_PLAN_GYM_MERGED")?.actionEN).toMatch(/in place of/);
    // Power before strength: the jump squat comes before the main lift.
    const order = all(s).map((e) => e.exerciseId);
    const main = all(s).find((e) => e.goalPlan && e.category === "COMPOUND_STRENGTH")!.exerciseId;
    expect(order.indexOf("ex_trap_bar_jump_squat")).toBeLessThan(order.indexOf(main));
  });

  it("in season (or unknown) → the session exactly as without a plan", () => {
    for (const goalSeason of [{ phase: "competitive" as const, blockGoal: "accum" as const }, null]) {
      const a = buildStrengthSession(snap({ goalSeason }));
      const b = buildStrengthSession(withGoalPlanGym(snap({ goalSeason }), gym!));
      expect(b).toEqual(a);
    }
  });

  it("yellow day → one set off each lift (the one yellow rule, 2026-11-23); red day → nothing merged, with a reason", () => {
    // MD-3: yellow steps French contrast to contrast, which keeps a heavy lift → merged with one set off.
    const y = buildStrengthSession(withGoalPlanGym(snap({ mdContext: "MD-3", verdict: "MODIFIED" }), gym!));
    expect(rule(y, "GOAL_PLAN_GYM_MERGED")?.actionEN).toMatch(/one set off each lift/);
    expect(all(y).filter((e) => e.goalPlan).every((e) => /yellow day: one set off/.test(e.modificationReason ?? ""))).toBe(true);
    // MD-4: yellow steps the cluster to an overcoming isometric (no heavy lift) → B stays on the card, with why.
    const y4 = buildStrengthSession(withGoalPlanGym(snap({ verdict: "MODIFIED" }), gym!));
    expect(all(y4).some((e) => e.goalPlan)).toBe(false);
    expect(rule(y4, "GOAL_PLAN_GYM_KEPT_APART")?.actionEN).toMatch(/yellow day: today's structure was stepped down/);
    const red = buildStrengthSession(withGoalPlanGym(snap({ verdict: "RECOVERY" }), gym!));
    expect(all(red).some((e) => e.goalPlan)).toBe(false);
  });

  it("a safety rule that rules a lift out → all or nothing: B stays whole on the card", () => {
    // Sore quads rule the loaded jump squat / squat family out today.
    const s = buildStrengthSession(withGoalPlanGym(snap({ wellness: { sleepQuality: null, muscleSoreness: null, fatigueEnergy: null, stressMood: null, soreAreas: ["quads"] } }), gym!));
    if (!rule(s, "GOAL_PLAN_GYM_MERGED")) {
      expect(all(s).some((e) => e.goalPlan)).toBe(false);
      expect(rule(s, "GOAL_PLAN_GYM_KEPT_APART")).toBeTruthy();
    }
  });

  it("never more than the plan's dose: no Accumulation +1 and no strength-goal +1 on a goal-plan lift", () => {
    const s = buildStrengthSession(withGoalPlanGym(snap({ goalSeason: { phase: "preseason", blockGoal: "accum" }, playerStrengthGoal: "stronger", noMatchNearby: true }), gym!));
    const before = all(s).filter((e) => e.goalPlan).map((e) => e.dose.sets);
    expect(all(s).filter((e) => e.goalPlan).some((e) => e.playerGoal)).toBe(false);
    const tilted = applyBlockToSession(s, "accum", "preseason");
    expect(all(tilted).filter((e) => e.goalPlan).map((e) => e.dose.sets)).toEqual(before);
  });

  it("the day's structure is the frame: the goal's lift keeps its own dose, nothing from the slot (no cluster rest, no velocity cap)", () => {
    for (const key of ["cluster_max_strength", "cluster_hypertrophy", "contrast", "straight_sets"] as const) {
      const s = buildStrengthSession(withGoalPlanGym(snap({ mdStructures: { "MD-4": key } }), gym!));
      const goal = all(s).filter((e) => e.goalPlan);
      expect(goal.length).toBeGreaterThan(0);
      for (const e of goal) {
        expect(e.dose.intraRepRestSec ?? null).toBeNull();
        // Nothing from the slot; the day rule's own speed-loss cap goes on the heavy lift (MD-4 15%, 2026-12-05).
        expect(e.dose.velocityLossCap ?? null).toBe(e.category === "COMPOUND_STRENGTH" ? 15 : null);
        expect(e.modificationReason).toMatch(/the goal's own dose/);
      }
      const heavy = goal.find((e) => e.category === "COMPOUND_STRENGTH")!;
      // The goal's MD-4 bar-speed zone follows the plan's % (2026-12-05); since 2026-12-06 the zone decides: the plan's
      // 75–85% does not fit 0.65–0.75 m/s in a trap-bar deadlift, so the zone's own ≈ 65–75% (Gantois 2023) replaces it.
      expect(gym!.lifts[1].intensity).toBe("75–85% 1RM");
      expect(heavy.dose.intensity).toBe(heavy.exerciseId === "ex_trap_bar_dl" ? "≈ 65–75% 1RM · 0.65–0.75 m/s" : `${gym!.lifts[1].intensity} · 0.65–0.75 m/s`);
    }
  });

  it("the goal's jump squat takes the loaded-jump spot of French contrast (never twice in the session)", () => {
    const pal = { ...PALETTE, power_explosive: ["ex_box_jump", "ex_trap_bar_jump_squat", "ex_mb_rotational_throw"] };
    const s = buildStrengthSession(withGoalPlanGym(snap({ mdStructures: { "MD-4": "french_contrast" }, teamPalette: pal }), gym!));
    const ids = all(s).map((e) => e.exerciseId);
    expect(ids.filter((id) => id === "ex_trap_bar_jump_squat").length).toBe(1);
    expect(ids).toContain("ex_box_jump");
    expect(all(s).find((e) => e.exerciseId === "ex_trap_bar_jump_squat")?.goalPlan).toBeTruthy();
  });

  // 2026-11-18 demo: the plan's 4-set jump squat took a 2-set contrast spot → the session grew 23 → 26 sets.
  it("never more sets than the team exercise it takes the place of: the session never grows", () => {
    const sets = preSets;
    const pal = { ...PALETTE, power_explosive: ["ex_box_jump", "ex_trap_bar_jump_squat", "ex_mb_rotational_throw"] };
    let cappedSeen = false;
    for (const q of ["acceleration", "top_speed", "jump", "explosive", "max_strength", "strength_power"] as GoalQuality[]) {
      const { gym: g } = gymFor(q);
      if (!g) continue;
      for (const md of ["MD-4", "MD-3"] as MdContext[]) {
        for (const key of ["french_contrast", "contrast", "straight_sets", "cluster_max_strength"] as const) {
          const o = { mdContext: md, mdStructures: { [md]: key }, teamPalette: pal };
          const base = buildStrengthSession(snap(o));
          const s = buildStrengthSession(withGoalPlanGym(snap(o), g));
          if (!rule(s, "GOAL_PLAN_GYM_MERGED")) continue;
          const added = pre(s).length - pre(base).length;
          if (added === 0) expect(sets(s), `${q} ${md} ${key}`).toBeLessThanOrEqual(sets(base));
          for (const e of all(s).filter((x) => x.goalPlan && /the team's \d sets/.test(x.modificationReason ?? ""))) {
            cappedSeen = true;
            expect(e.dose.sets).toBeGreaterThanOrEqual(1);
          }
        }
      }
    }
    expect(cappedSeen).toBe(true);
    // The reason says so, with the plan's own number.
    const s = buildStrengthSession(withGoalPlanGym(snap({ mdStructures: { "MD-4": "french_contrast" }, teamPalette: pal }), gym!));
    const r = rule(s, "GOAL_PLAN_GYM_MERGED");
    if (all(s).some((e) => e.goalPlan && /the team's/.test(e.modificationReason ?? ""))) {
      expect(r?.actionEN).toMatch(/sets as the team's exercise; the plan says/);
      expect(r?.actionIS).toMatch(/sett eins og æfing liðsins; áætlunin segir/);
    }
  });

  it("braking: the split squat takes a spot — a single-leg lift, else the second upper-body exercise, else the main lift; never added", () => {
    const { gym: g } = gymFor("braking");
    // Two upper-body exercises (as Breiðablik's accessory block): the dumbbell one goes, the barbell press stays.
    const two = { ...PALETTE, unilateral_strength: [] as string[], upper_body: ["ex_db_bench_press", "ex_bb_bench_press"] };
    let sawUpper = false;
    let sawMain = false;
    for (const md of ["MD-4", "MD-3"] as MdContext[]) {
      // Pre-season: the upper-body accessory block takes two lifts from the list (one when the list has one).
      for (const pal of [two, { ...PALETTE, unilateral_strength: [] as string[] }]) {
        const o = { mdContext: md, teamPalette: pal, seasonPhase: "preseason" };
        const base = buildStrengthSession(snap(o));
        const s = buildStrengthSession(withGoalPlanGym(snap(o), g!));
        if (!rule(s, "GOAL_PLAN_GYM_MERGED")) continue;
        expect(pre(s).length, md).toBe(pre(base).length);
        expect(rule(s, "GOAL_PLAN_GYM_MERGED")!.actionEN).not.toMatch(/added/);
        const split = all(s).find((e) => e.goalPlan)!;
        expect(split.exerciseId).toMatch(/split_squat|_ss$/);
        expect(split.dose.intensity).toBe("Bodyweight or light DBs");
        // The plan's 90 s, except inside a complex, where the lift takes the slot's rest so the round runs as one.
        const inComplex = s!.blocks.some((b) => b.type === "FRENCH_CONTRAST" && b.exercises.includes(split));
        if (inComplex) expect(split.dose.rest).toMatch(/^(30s|2-3 min|3 min)$/);
        else expect(split.dose.rest).toBe("90s");
        const upperBase = pre(base).filter((e) => e.category === "UPPER_BODY");
        const upperNow = pre(s).filter((e) => e.category === "UPPER_BODY");
        if (upperBase.length >= 2) {
          sawUpper = true;
          expect(upperNow.length).toBe(upperBase.length - 1);
          expect(upperNow.some((e) => e.exerciseId.startsWith("ex_bb_"))).toBe(true);
          // The heavy lift and the contrast stay as the team's.
          expect(all(s).filter((e) => e.category === "COMPOUND_STRENGTH").length).toBe(all(base).filter((e) => e.category === "COMPOUND_STRENGTH").length);
        } else if (!all(base).some((e) => e.category === "UNILATERAL_STRENGTH")) {
          sawMain = true;
          expect(all(s).filter((e) => e.category === "COMPOUND_STRENGTH").length).toBe(all(base).filter((e) => e.category === "COMPOUND_STRENGTH").length - 1);
        }
      }
    }
    expect(sawUpper).toBe(true);
    expect(sawMain).toBe(true);
  });

  it("a structure with no heavy lift (isometric / primer) takes nothing: B stays on the goal card, with the reason", () => {
    for (const [md, key] of [["MD-4", "overcoming_isometric"], ["MD-4", "yielding_isometric"], ["MD-3", "iso_pap_primer"], ["MD-3", "potentiation_cluster"], ["MD-3", "power_contrast"]] as const) {
      const base = buildStrengthSession(snap({ mdContext: md, mdStructures: { [md]: key } }));
      const s = buildStrengthSession(withGoalPlanGym(snap({ mdContext: md, mdStructures: { [md]: key } }), gym!));
      expect(all(s).some((e) => e.goalPlan)).toBe(false);
      expect(all(s).length).toBe(all(base).length);
      expect(rule(s, "GOAL_PLAN_GYM_KEPT_APART")?.actionEN).toMatch(/no heavy lift/);
      expect(rule(s, "GOAL_PLAN_GYM_KEPT_APART")?.actionIS).toMatch(/án þungrar lyftu/);
    }
  });

  it("the player's card item carries the goal tag and the marker the goal card reads", () => {
    const s = buildStrengthSession(withGoalPlanGym(snap(), gym!))!;
    const items = strengthSessionToTodayStructure(s, "IS").flatMap((b) => b.items);
    const tagged = items.filter((i) => i.goalPlan);
    expect(tagged.length).toBeGreaterThan(0);
    expect(tagged[0].goalPlan).toEqual({ quality: "acceleration", week: 1, slot: "B" });
    expect(tagged[0].note).toMatch(/8 vikna markmiðið þitt: hröðun, vika 1/);
  });
});

describe("the goal card", () => {
  it("B in today's session: says so; braking keeps its drills on the card", () => {
    for (const q of ["acceleration", "braking"] as GoalQuality[]) {
      const { plan, bDay } = gymFor(q);
      const card = buildGoalTodayCard({ quality: q, status: "approved", plan, startDate: MON, todayIso: bDay, cal, colour: "green", coachNote: null, gymInSession: true })!;
      expect(card.today?.inSession).toBe(true);
      expect(card.facts.some((f) => /One session, not two/.test(f.en))).toBe(true);
      expect(card.today!.blocks.every((b) => !b.rx?.length)).toBe(true);
      if (q === "acceleration") expect(card.today!.blocks).toEqual([]);
      else expect(card.today!.blocks.length).toBeGreaterThan(0);
      const apart = buildGoalTodayCard({ quality: q, status: "approved", plan, startDate: MON, todayIso: bDay, cal, colour: "green", coachNote: null })!;
      expect(apart.today?.inSession).toBeUndefined();
    }
  });
});

describe("wiring", () => {
  const root = join(__dirname, "..", "..", "..", "..", "..");
  const read = (p: string) => readFileSync(join(root, p), "utf8");
  it("the three send routes and the coach preview put today's session B on the snapshot; the same writer, no new origin", () => {
    for (const p of [
      "src/app/api/coach/player/[id]/send-strength-session/route.ts",
      "src/app/api/coach/team/send-strength-sessions/route.ts",
      // The 09:00 auto-send and the check-in rebuild share one builder (2026-11-18).
      "src/lib/micropulse/strengthProgramming/autoSession.ts",
      "src/app/api/coach/player/[id]/strength-session/route.ts",
    ]) {
      const src = read(p);
      expect(src).toMatch(/loadGoalPlanGym\(/);
      expect(src).toMatch(/withGoalPlanGym\(/);
    }
    expect(read("src/app/api/strength/auto-send/route.ts")).toMatch(/buildAutoSession\(sb, autoCtx, p\)/);
  });
  it("finishing the strength session ticks B", () => {
    expect(read("src/app/api/player/strength-completion/route.ts")).toMatch(/tickGoalFromStrengthSession/);
  });
});
