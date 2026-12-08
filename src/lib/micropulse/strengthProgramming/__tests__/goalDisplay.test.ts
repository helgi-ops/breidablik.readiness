/**
 * The gym TV by goal (2026-12-08): groups (running plan → suggestion → team session), one session per group from the
 * same engine as the phone, primer first, MD days of a typical Saturday-match week, and a one-line "why" per group.
 */
import { describe, expect, it } from "vitest";
import { buildGoalPlan } from "@/lib/micropulse/goalPlan";
import { mdLabel } from "@/lib/micropulse/goalPlan/today";
import type { GoalPlanInput, GoalQuality } from "@/lib/micropulse/goalPlan/types";
import { TYPICAL_MDS, buildGoalDisplay, parseDisplayMd, shortNames, typicalWeek, type GoalDisplayInput, type TypicalMd } from "../goalDisplay";
import { YURI_ID } from "../yuriPrimer";
import type { PaletteSlots } from "../palette";
import type { PlayerStrengthSnapshot } from "../types";

const TODAY = "2026-12-08"; // Tuesday; plans started Monday 30 Nov → week 2
const START = "2026-11-30";
const PALETTE: PaletteSlots = {
  isometric: ["ex_imtp_iso"],
  upper_body: ["ex_db_bench_press"],
  power_explosive: [YURI_ID, "ex_box_jump", "ex_depth_jump"],
  bilateral_strength: ["ex_hip_thrust", "ex_back_squat", "ex_trap_bar_dl"],
  unilateral_strength: ["ex_bulgarian_ss"],
};
const planInput = (q: GoalQuality): GoalPlanInput => ({
  quality: q, todayIso: "2026-11-27", sport: "football", isGoalkeeper: false, isActive: true, ageYears: 24,
  unavailable: false, inSeason: false, topSpeed: null, sprintTimes: null, cmj: null, strength: null, braking: null, weakerLeg: null,
});
const base = (md: TypicalMd, over: Partial<PlayerStrengthSnapshot> = {}): PlayerStrengthSnapshot => ({
  playerId: "team", todayIso: typicalWeek(TODAY, md).date, mdContext: md, verdict: "FULL",
  sprintSpeedDropPct: null, sprintExposureBand: null, codAsymmetryPct: null, decelBurdenBand: null, decelBurdenHighStreakDays: 0,
  wellness: { sleepQuality: null, muscleSoreness: null, fatigueEnergy: null, stressMood: null, soreAreas: [] },
  vbtDecrement: null, injuryStatus: "cleared", fosterMonotony: null, fosterStrain: null, isCongestedWeek: false,
  sport: "football", seasonPhase: "preseason", teamPalette: PALETTE, ...over,
});
const PLAYERS = [
  { id: "a", name: "Anna" }, { id: "b", name: "Bjarki" }, { id: "c", name: "Cecilía" }, { id: "d", name: "Davíð" }, { id: "e", name: "Eiður" },
];
const input = (md: TypicalMd, over: Partial<GoalDisplayInput> = {}): GoalDisplayInput => {
  const w = typicalWeek(TODAY, md);
  return {
    lang: "EN", date: w.date, base: base(md), cal: w.cal, mode: "individualised_goals", block: null,
    players: PLAYERS,
    plans: [
      { playerId: "a", planId: "pa", quality: "max_strength", plan: buildGoalPlan(planInput("max_strength")), startDate: START },
      { playerId: "b", planId: "pb", quality: "max_strength", plan: buildGoalPlan(planInput("max_strength")), startDate: START },
    ],
    // Bjarki also has a suggestion: the running plan wins. Cecilía: suggestion only. Davíð, Eiður: nothing.
    suggestions: new Map([["b", { goal: "explosive" as GoalQuality }], ["c", { goal: "explosive" as GoalQuality }]]),
    ...over,
  };
};

describe("typical week (match on Saturday)", () => {
  it("each MD day falls on its weekday of this week", () => {
    for (const md of TYPICAL_MDS) {
      const { date, cal } = typicalWeek(TODAY, md);
      expect(mdLabel(date, cal.games), md).toBe(md);
      expect(date >= "2026-12-07" && date <= "2026-12-13", md).toBe(true);
    }
  });
  it("reads the md parameter; anything else is today", () => {
    expect(parseDisplayMd("md-4")).toBe("MD-4");
    expect(parseDisplayMd("MD+2")).toBe("MD+2");
    expect(parseDisplayMd("MD+1")).toBe("today");
    expect(parseDisplayMd(null)).toBe("today");
  });
});

describe("groups", () => {
  const d = buildGoalDisplay(input("MD-4"));
  const g = (k: string) => d.groups.find((x) => x.key === k)!;

  it("running plan first, then the suggestion, else the team session; each player once", () => {
    expect(d.groups.map((x) => x.key)).toEqual(["max_strength", "explosive", "team"]);
    expect(g("max_strength").members.map((m) => m.name)).toEqual(["Anna", "Bjarki"]);
    expect(g("max_strength").members.every((m) => m.source === "plan" && m.week === 2)).toBe(true);
    expect(g("explosive").members).toEqual([{ name: "Cecilía", source: "suggestion", week: null }]);
    expect(g("team").members.map((m) => [m.name, m.source])).toEqual([["Davíð", "none"], ["Eiður", "none"]]);
    expect(d.groups.flatMap((x) => x.members).length).toBe(PLAYERS.length);
  });

  it("a group with a plan running and a suggestion-only player says the latter does the team session", () => {
    const s = buildGoalDisplay(input("MD-4", { suggestions: new Map([["c", { goal: "max_strength" as GoalQuality }]]) }));
    const ms = s.groups.find((x) => x.key === "max_strength")!;
    expect(ms.members.map((m) => [m.name, m.source])).toEqual([["Anna", "plan"], ["Bjarki", "plan"], ["Cecilía", "suggestion"]]);
    expect(ms.suggestedNote).toBe("Suggested, not started (1): the team session until their 8-week plan starts.");
    expect(g("max_strength").suggestedNote).toBeNull();
  });

  it("a suggestion with no plan running gets the team session, and says so", () => {
    expect(g("explosive").blocks).toEqual(g("team").blocks);
    expect(g("explosive").why).toBe("Suggested, not started: the team session.");
  });

  it("pre-season MD-4: the goal's lifts are in the group session and the line names them", () => {
    const goal = g("max_strength").blocks.flatMap((b) => b.items).filter((i) => i.goal);
    expect(goal.length).toBeGreaterThan(0);
    expect(g("max_strength").why).toMatch(/8-week goal, week 2/);
    expect(g("team").blocks.flatMap((b) => b.items).some((i) => i.goal)).toBe(false);
  });

  it("the primer comes first after the warm-up, in every group, on every gym day", () => {
    for (const md of TYPICAL_MDS) {
      const groups = buildGoalDisplay(input(md)).groups;
      // A day with no team session (MD+2 here) is not offered on the screen (the route drops it from the buttons).
      if (groups.every((x) => !x.blocks.length)) { expect(md).toBe("MD+2"); continue; }
      for (const grp of groups) {
        const work = grp.blocks.filter((b) => !/warm|prep|mobil|upphit/i.test(b.title));
        expect(work[0]?.primer, `${md} ${grp.key}: ${work.map((b) => b.title).join(" / ")}`).toBe(true);
      }
    }
  });

  it("in season every group does the team session, and the line says so", () => {
    const s = buildGoalDisplay(input("MD-4", { base: base("MD-4", { seasonPhase: "inseason" }) }));
    const team = s.groups.find((x) => x.key === "team")!.blocks;
    for (const grp of s.groups) expect(grp.blocks, grp.key).toEqual(team);
    expect(s.groups[0].why).toBe("In season: the same as the team session.");
  });

  it("standard send mode: no goal lifts, the line says why", () => {
    const s = buildGoalDisplay(input("MD-4", { mode: "standard" }));
    expect(s.groups.flatMap((x) => x.blocks).flatMap((b) => b.items).some((i) => i.goal)).toBe(false);
    expect(s.groups[0].why).toBe("Standard send: everyone gets the team session.");
  });

  it("different plan weeks: the week most are on, and a note", () => {
    const s = buildGoalDisplay(input("MD-4", {
      plans: [
        { playerId: "a", planId: "pa", quality: "max_strength", plan: buildGoalPlan(planInput("max_strength")), startDate: START },
        { playerId: "b", planId: "pb", quality: "max_strength", plan: buildGoalPlan(planInput("max_strength")), startDate: START },
        { playerId: "c", planId: "pc", quality: "max_strength", plan: buildGoalPlan(planInput("max_strength")), startDate: "2026-11-23" },
      ],
    }));
    expect(s.groups[0].weekNote).toBe("The session for week 2 (2 players); the others see their own in the phone.");
  });

  it("Icelandic labels, exercise names stay English", () => {
    const s = buildGoalDisplay(input("MD-4", { lang: "IS" }));
    expect(s.groups.map((x) => x.label)).toEqual(["Hámarksstyrkur", "Sprengikraftur", "Liðslota"]);
    expect(s.orderLine).toBe("Primer → power → styrkur · reglur, ekki AI");
    expect(s.groups[0].blocks.flatMap((b) => b.items).find((i) => i.primer)?.name).toMatch(/Yuri/i);
  });
});

describe("main lift options carry the group's bar-speed target (2026-12-08)", () => {
  const plans: GoalDisplayInput["plans"] = [
    { playerId: "a", planId: "pa", quality: "max_strength", plan: buildGoalPlan(planInput("max_strength")), startDate: START },
    { playerId: "c", planId: "pc", quality: "explosive", plan: buildGoalPlan(planInput("explosive")), startDate: START },
  ];
  const d = buildGoalDisplay(input("MD-4", { plans, suggestions: new Map() }));
  const mainOf = (k: string) => d.groups.find((x) => x.key === k)!.blocks.flatMap((b) => b.items).find((i) => i.main)!;
  const targetOf = (k: string, name: string) => mainOf(k).alternatives.find((a) => a.name === name)?.target;

  it("the same option reads each goal's own zone, and the % from the option's own load–velocity line", () => {
    const ms = mainOf("max_strength");
    expect(ms.load).toMatch(/0\.55–0\.65 m\/s/);
    // Back squat at 0.55–0.65 m/s: −12.87v² − 46.31v + 116.3 → 80–85% (Sánchez-Medina 2017), not the trap bar's %.
    expect(targetOf("max_strength", "Back squat")).toBe("0.55–0.65 m/s (≈ 80–85% 1RM)");
    // Explosive power on MD-4: 0.80–0.90 m/s, so the same back squat is lighter.
    expect(targetOf("explosive", "Back squat")).toBe("0.8–0.9 m/s (≈ 65–70% 1RM)");
  });

  it("another kind of lift gets no target (a hip thrust has no bar-speed zone)", () => {
    expect(targetOf("max_strength", "Hip thrust (barbell)") ?? null).toBeNull();
  });

  it("the team session's main lift (no goal zone) lists the options without a target", () => {
    const team = d.groups.find((x) => x.key === "team")!.blocks.flatMap((b) => b.items).find((i) => i.main);
    expect(team?.alternatives.every((a) => a.target === null) ?? true).toBe(true);
  });
});

describe("weights from bar speed on the gym screen (2026-12-08)", () => {
  // Trap bar sets: Davíð a full own line (fresh), Eiður one old day (needs the squad slope), Cecilía + two more give
  // the squad its slope. Anna / Bjarki: none.
  const line = (playerId: string, date: string, k = 0) => [60, 80, 100, 120].map((kg, i) => ({ playerId, date, loadKg: kg, meanV: 1.1 - i * 0.2 + k }));
  const speedSets = new Map([["ex_trap_bar_dl", [
    ...line("d", "2026-12-01"), ...line("c", "2026-12-01", 0.02), ...line("x", "2026-12-01", -0.02),
    { playerId: "e", date: "2026-04-07", loadKg: 100, meanV: 0.7 },
  ]]]);
  // A team whose heavy two-leg lift is the trap bar.
  const trapBase = (md: TypicalMd) => base(md, { teamPalette: { ...PALETTE, bilateral_strength: ["ex_trap_bar_dl"] } });
  const items = (d: ReturnType<typeof buildGoalDisplay>, key: string) => d.groups.find((g) => g.key === key)!.blocks.flatMap((b) => b.items);

  it("no sets passed → no weights anywhere (the screen as before)", () => {
    const all = buildGoalDisplay(input("MD-4")).groups.flatMap((g) => g.blocks.flatMap((b) => b.items));
    expect(all.every((i) => i.loads.length === 0 && i.loadsNoNumber === 0)).toBe(true);
  });

  it("each player's weight under the lift in HIS session; old measurement = start weight; no sets = counted, not named", () => {
    const d = buildGoalDisplay(input("MD-4", { speedSets, base: trapBase("MD-4") }));
    const trap = items(d, "team").find((i) => i.name === "Trap-bar deadlift");
    expect(trap, "the team session has the trap bar on MD-4").toBeTruthy();
    // Davíð: own line v = 1.7 − 0.01·kg, MD-4 zone 0.55–0.80 → aim 0.675 → 102.5 kg (fresh → suggested).
    expect(trap!.loads.find((w) => w.name === "Davíð")).toEqual({ name: "Davíð", kg: 102.5, kind: "suggested" });
    // Eiður: one set 8 months old → start weight from his last set and the squad's slope.
    const e = trap!.loads.find((w) => w.name === "Eiður")!;
    expect(e.kind).toBe("start");
    expect(e.kg).toBeGreaterThan(90);
    // Only lifts bar speed covers carry weights.
    expect(d.groups.flatMap((g) => g.blocks.flatMap((b) => b.items)).filter((i) => i.loads.length || i.loadsNoNumber).every((i) => ["Trap-bar deadlift", "Bulgarian split squat", "Bench press"].includes(i.name))).toBe(true);
  });

  it("a player with no measured set is counted under the lift he has today", () => {
    const d = buildGoalDisplay(input("MD-4", { speedSets, base: trapBase("MD-4"), plans: [], suggestions: new Map() }));
    const trap = items(d, "team").find((i) => i.name === "Trap-bar deadlift")!;
    // Anna, Bjarki: no sets. Cecilía, Davíð, Eiður: a number.
    expect(trap.loads.map((w) => w.name)).toEqual(["Cecilía", "Davíð", "Eiður"]);
    expect(trap.loadsNoNumber).toBe(2);
  });

  it("short names: first name, with the last name's initial when two share it", () => {
    expect([...shortNames([{ id: "1", name: "Anton Logi Lúðvíksson" }, { id: "2", name: "Anton Ari Einarsson" }, { id: "3", name: "Kári Jónsson" }]).values()]).toEqual(["Anton L.", "Anton E.", "Kári"]);
  });
});
