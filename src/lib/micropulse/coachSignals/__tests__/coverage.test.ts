import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import {
  deriveFitnessTrendSignal, deriveBodyCompSignal, deriveSpeedZonesSignal,
  derivePositionFitnessSignal, deriveStrength1rmSignal, deriveStrengthPhaseSignal,
  deriveCccGateTeamSignal, derivePlayerCccGateSignals,
  deriveLoadSpikeTeamSignal, derivePlayerLoadSpikeSignals,
  deriveSprintDropTeamSignal, derivePlayerSprintDropSignals,
  deriveStrideFatigueTeamSignal, derivePlayerStrideFatigueSignals,
  deriveLongRunLoadTeamSignal, derivePlayerLongRunLoadSignals,
  deriveNearMaxTeamSignal, derivePlayerNearMaxSignals, dropDueWhereSprintSuppressed,
  type FitnessTrendLite, type BodyCompLite, type SpeedZonesLite,
  type PositionFitnessLite, type CccGateReadLite, type LoadSpikeLite, type LoadSpikeTeamRead, type SprintDropLite,
  type StrideFatigueLite, type LongRunLoadLite, type NearMaxLite,
} from "../index";

const fit = (over: Partial<FitnessTrendLite> = {}): FitnessTrendLite =>
  ({ playerId: "p1", name: "Jón", dir: "stable", metricEn: "VAMEVAL (MAS)", metricIs: "VAMEVAL (MAS)", seasonDeltaPct: 0, swcPct: 3, ...over });

describe("deriveFitnessTrendSignal", () => {
  it("no down trend → steady (no chip)", () => {
    expect(deriveFitnessTrendSignal([fit({ dir: "stable" }), fit({ dir: "up" })]).level).toBe("steady");
  });
  it("a down trend → watch/elevated with label, href, counterfactual", () => {
    const one = deriveFitnessTrendSignal([fit({ dir: "down", seasonDeltaPct: -3.7 })]);
    expect(one.level).toBe("watch");
    expect(one.engine).toBe("fitness_trend");
    expect(one.href).toBe("/coach/conditioning");
    expect(one.counterfactual?.en).toMatch(/retest/i);
    expect(one.why.en[0]).toMatch(/drop beyond test error/i);
    const two = deriveFitnessTrendSignal([fit({ dir: "down" }), fit({ dir: "down", playerId: "p2", name: "Ari" })]);
    expect(two.level).toBe("elevated");
  });
});

const bc = (over: Partial<BodyCompLite> = {}): BodyCompLite => ({ playerId: "p1", name: "Jón", deltaPct: 0, bandPct: 4, ...over });

describe("deriveBodyCompSignal", () => {
  it("within the error band → steady", () => {
    expect(deriveBodyCompSignal([bc({ deltaPct: 2 }), bc({ deltaPct: -3 })]).level).toBe("steady");
  });
  it("beyond the band → watch, and the wording is NEUTRAL (no target/eval)", () => {
    const s = deriveBodyCompSignal([bc({ deltaPct: -6 })]);
    expect(s.level).toBe("watch");
    expect(s.engine).toBe("body_comp");
    const text = `${s.label.en} ${s.why.en.join(" ")} ${s.counterfactual?.en ?? ""}`.toLowerCase();
    for (const banned of ["target", "ideal", "too high", "too fat", "overweight", "goal", "rank"]) {
      expect(text.includes(banned)).toBe(false);
    }
    expect(text).toMatch(/no ideal|no target|trend/);
  });
});

const sz = (over: Partial<SpeedZonesLite> = {}): SpeedZonesLite => ({ playerId: "p1", name: "Jón", hasMas: true, hasZones: true, ...over });

describe("deriveSpeedZonesSignal", () => {
  it("no team member uses zones → steady (don't nudge a team not using them)", () => {
    expect(deriveSpeedZonesSignal([sz({ hasMas: true, hasZones: false })]).level).toBe("steady");
  });
  it("team uses zones + a member has MAS but no zones → watch setup nudge", () => {
    const s = deriveSpeedZonesSignal([sz({ hasZones: true }), sz({ playerId: "p2", name: "Ari", hasMas: true, hasZones: false })]);
    expect(s.level).toBe("watch");
    expect(s.engine).toBe("speed_zones");
    expect(s.href).toBe("/coach/conditioning");
    expect(s.counterfactual?.en).toMatch(/max-sprint|GPS top speed|MSS/i);
  });
});

const pf = (over: Partial<PositionFitnessLite> = {}): PositionFitnessLite =>
  ({ playerId: "p1", name: "Jón", belowTop: false, weakestEn: "Aerobic endurance", weakestIs: "Loftháð þol", roleEn: "full-back", roleIs: "bakvörður", ...over });

describe("derivePositionFitnessSignal", () => {
  it("nobody below their top requirement → steady", () => {
    expect(derivePositionFitnessSignal([pf({ belowTop: false })]).level).toBe("steady");
  });
  it("a player below → watch/elevated, physical-only counterfactual, role-demand-fit href", () => {
    const one = derivePositionFitnessSignal([pf({ belowTop: true })]);
    expect(one.level).toBe("watch");
    expect(one.engine).toBe("position_fitness");
    expect(one.href).toBe("/coach/power-curve-intelligence#pc-role");
    expect(one.counterfactual?.en).toMatch(/necessary, not sufficient/i);
    const three = derivePositionFitnessSignal([pf({ belowTop: true }), pf({ playerId: "p2", belowTop: true }), pf({ playerId: "p3", belowTop: true })]);
    expect(three.level).toBe("elevated");
  });
});

describe("deriveStrength1rmSignal", () => {
  it("no lift needs a 1RM → steady", () => {
    expect(deriveStrength1rmSignal([{ playerId: "p1", name: "Jón", liftsNeedingOneRm: [] }]).level).toBe("steady");
  });
  it("a lift needs a 1RM → watch setup nudge, strength href", () => {
    const s = deriveStrength1rmSignal([{ playerId: "p1", name: "Jón", liftsNeedingOneRm: ["back squat"] }]);
    expect(s.level).toBe("watch");
    expect(s.engine).toBe("strength_1rm");
    expect(s.href).toBe("/coach/strength");
    expect(s.counterfactual?.en).toMatch(/near-max|tested 1RM|%1RM/i);
  });
});

describe("deriveStrengthPhaseSignal", () => {
  it("silent outside pre-season (steady)", () => {
    expect(deriveStrengthPhaseSignal({ phase: "competitive", needBodyComp: 5, total: 20, weeksToOpener: null }).level).toBe("steady");
    expect(deriveStrengthPhaseSignal({ phase: null, needBodyComp: 0, total: 0, weeksToOpener: null }).level).toBe("steady");
  });
  it("pre-season → a task chip naming the body-comp gap + weeks to opener", () => {
    const s = deriveStrengthPhaseSignal({ phase: "preseason", needBodyComp: 3, total: 22, weeksToOpener: 4 });
    expect(s.level).toBe("task");
    expect(s.engine).toBe("strength_phase");
    expect(s.href).toContain("/coach/periodization-hub");
    expect(s.why.en[0]).toMatch(/3 of 22/);
    expect(s.why.en[0]).toMatch(/4 weeks/);
  });
});

const ccc = (over: Partial<CccGateReadLite> = {}): CccGateReadLite =>
  ({ playerId: "p1", name: "Andri Rafn", phase: { en: "Moderate control", is: "Miðlungs stjórn" }, nextPhase: { en: "Moderate chaos", is: "Miðlungs óreiða" }, allMet: true, evaluable: true, ...over });

describe("deriveCccGateTeamSignal (return-to-running phase gate)", () => {
  it("nobody cleared → steady (no chip)", () => {
    expect(deriveCccGateTeamSignal([ccc({ allMet: false })]).level).toBe("steady");
    expect(deriveCccGateTeamSignal([]).level).toBe("steady");
  });
  it("gate met but not evaluable (no force-plate) → steady — never fires on unevaluated criteria", () => {
    expect(deriveCccGateTeamSignal([ccc({ allMet: true, evaluable: false })]).level).toBe("steady");
  });
  it("at the final phase (no next) → steady — nothing to progress to", () => {
    expect(deriveCccGateTeamSignal([ccc({ nextPhase: null })]).level).toBe("steady");
  });
  it("a cleared player → a task naming him, RTT href, beside the colour", () => {
    const s = deriveCccGateTeamSignal([ccc()]);
    expect(s.level).toBe("task");
    expect(s.engine).toBe("ccc_gate");
    expect(s.href).toBe("/coach/return-to-training");
    expect(s.why.en[0]).toMatch(/Andri/);
    expect(s.counterfactual?.en.toLowerCase()).toMatch(/never the readiness colour/);
  });
});

describe("derivePlayerCccGateSignals (attention-row enrichment)", () => {
  it("one task chip per cleared player, deep-linked, phase→phase in the why", () => {
    const rows = derivePlayerCccGateSignals([ccc(), ccc({ playerId: "p2", allMet: false })]);
    expect(rows).toHaveLength(1);
    expect(rows[0].playerId).toBe("p1");
    expect(rows[0].signal.level).toBe("task");
    expect(rows[0].signal.href).toBe("/coach/return-to-training/p1");
    expect(rows[0].signal.why.en[0]).toMatch(/Moderate control.*Moderate chaos/);
  });
});

const sp = (over: Partial<LoadSpikeLite> = {}): LoadSpikeLite =>
  ({ playerId: "p1", name: "Jón Þór", band: "spike", headline: { en: "Load spike: high-speed running jumped beyond his normal range this week — high-speed running 2.1× his usual.", is: "Álagsspike" }, counterfactual: { en: "If his high-speed running this week had been ≤ 1500 (it was 2400), it would read in line.", is: "Ef …" }, confidence: "high", estimatedShare: 0, ...over });
const read = (players: LoadSpikeLite[], squadReturn: LoadSpikeTeamRead["squadReturn"] = null): LoadSpikeTeamRead =>
  ({ players, squadReturn, headline: { en: squadReturn ? `The squad is back after ${squadReturn.daysOff} days off — the next 3–4 weeks are a build-up.` : "", is: "" } });

describe("deriveLoadSpikeTeamSignal (the one spike engine)", () => {
  it("nobody flagged → steady", () => expect(deriveLoadSpikeTeamSignal(read([])).level).toBe("steady"));
  it("a lone rising player stays steady at team level (over-flagging guard)", () => {
    expect(deriveLoadSpikeTeamSignal(read([sp({ band: "rising" })])).level).toBe("steady");
  });
  it("a trusted spike → elevated, cited, decel href, beside the colour", () => {
    const s = deriveLoadSpikeTeamSignal(read([sp()]));
    expect(s.level).toBe("elevated");
    expect(s.engine).toBe("load_acwr");
    expect(s.href).toBe("/coach/decel-intelligence");
    expect(s.why.en[0]).toMatch(/1 with a load spike beyond their own usual swing: Jón/);
    expect(s.counterfactual?.en).toMatch(/Gabbett 2016/);
    expect(s.counterfactual?.en.toLowerCase()).toMatch(/never the readiness colour/);
  });
  it("a spike resting on estimated / away days, or a thin base, never escalates past watch", () => {
    expect(deriveLoadSpikeTeamSignal(read([sp({ estimatedShare: 0.6 })])).level).toBe("watch");
    expect(deriveLoadSpikeTeamSignal(read([sp({ confidence: "low" })])).level).toBe("watch");
  });
  it("squad back after a break → ONE squad line at watch, nobody listed", () => {
    const s = deriveLoadSpikeTeamSignal(read([], { daysOff: 37, players: 14 }));
    expect(s.level).toBe("watch");
    expect(s.why.en).toEqual(["The squad is back after 37 days off — the next 3–4 weeks are a build-up."]);
  });
});

describe("derivePlayerLoadSpikeSignals (attention-row enrichment)", () => {
  it("one chip per spike; rising is skipped; the engine's headline + counterfactual ride along", () => {
    const rows = derivePlayerLoadSpikeSignals(read([sp(), sp({ playerId: "p2", band: "rising" })]));
    expect(rows).toHaveLength(1);
    expect(rows[0].signal.level).toBe("elevated");
    expect(rows[0].signal.why.en[0]).toMatch(/^Load spike: high-speed running/);
    expect(rows[0].signal.counterfactual?.en).toMatch(/would read in line/);
  });
  it("an untrusted spike drops to watch + low confidence with a provenance note", () => {
    const rows = derivePlayerLoadSpikeSignals(read([sp({ estimatedShare: 0.5 })]));
    expect(rows[0].signal.level).toBe("watch");
    expect(rows[0].signal.confidence).toBe("low");
    expect(rows[0].signal.why.en.join(" ")).toMatch(/50% of his last 28 days are estimated/);
  });
});

const sd = (over: Partial<SprintDropLite> = {}): SprintDropLite =>
  ({ playerId: "p1", name: "Jón Þór", sustainedDropPct: 13.5, recentMeanMs: 28.8, referenceMs: 33.3, severity: "high", refSessionCount: 6, ...over });

describe("deriveSprintDropTeamSignal (sustained max-velocity suppression)", () => {
  it("no flagged player → steady (loader hands over sustained ≥7% only, so [] = quiet)", () => {
    expect(deriveSprintDropTeamSignal([]).level).toBe("steady");
  });
  it("a lone milder sustained drop (7–12%) stays steady at team level (over-flagging guard)", () => {
    expect(deriveSprintDropTeamSignal([sd({ severity: "watch", sustainedDropPct: 9 })]).level).toBe("steady");
  });
  it("two milder sustained drops → watch cluster", () => {
    const s = deriveSprintDropTeamSignal([sd({ severity: "watch", sustainedDropPct: 8 }), sd({ playerId: "p2", name: "Ari", severity: "watch", sustainedDropPct: 10 })]);
    expect(s.level).toBe("watch");
  });
  it("a HIGH sustained drop → elevated, cited, decel href, beside the colour", () => {
    const s = deriveSprintDropTeamSignal([sd()]);
    expect(s.level).toBe("elevated");
    expect(s.engine).toBe("sprint_speed_drop");
    expect(s.href).toBe("/coach/decel-intelligence");
    expect(s.why.en[0]).toMatch(/sustained sprint-speed drop vs personal peak/i);
    expect(s.counterfactual?.en).toMatch(/Edouard 2018/);
    expect(s.counterfactual?.en).not.toMatch(/3–4×/);
    expect(s.counterfactual?.en.toLowerCase()).toMatch(/never the readiness colour/);
  });
});

describe("derivePlayerSprintDropSignals (attention-row enrichment)", () => {
  it("one chip per HIGH sustained drop; a milder sustained drop is skipped", () => {
    const rows = derivePlayerSprintDropSignals([sd(), sd({ playerId: "p2", severity: "watch", sustainedDropPct: 9 })]);
    expect(rows).toHaveLength(1);
    expect(rows[0].playerId).toBe("p1");
    expect(rows[0].signal.level).toBe("elevated");
    expect(rows[0].signal.why.en[0]).toMatch(/Sprint −13\.5% sustained vs peak \(28\.8 vs 33\.3 km\/h, last ~3 sessions\)/);
    expect(rows[0].signal.counterfactual?.en).toMatch(/avoiding maximal sprint/i);
    expect(rows[0].signal.counterfactual?.en).toMatch(/Edouard 2018/);
    expect(rows[0].signal.counterfactual?.en).not.toMatch(/injury-risk band/);
  });
});

const stf = (over: Partial<StrideFatigueLite> = {}): StrideFatigueLite =>
  ({ playerId: "p1", name: "Jón Þór", deltaPct: -7.8, kind: "match", confidence: 0.9, reason: "His strides are 7.8% shorter than his usual match pattern.", reasonIs: "Skrefin hans eru 7,8% styttri en venjulega í leik.", ...over });

describe("deriveStrideFatigueTeamSignal (shortened strides in long runs)", () => {
  it("no flagged player → steady (loader hands over shortened+confident only)", () => {
    expect(deriveStrideFatigueTeamSignal([]).level).toBe("steady");
  });
  it("one shortened → watch; cited, decel href, beside the colour", () => {
    const s = deriveStrideFatigueTeamSignal([stf()]);
    expect(s.level).toBe("watch");
    expect(s.engine).toBe("stride_fatigue");
    expect(s.href).toBe("/coach/decel-intelligence");
    expect(s.why.en[0]).toMatch(/shorter strides in long runs vs their own norm/i);
    expect(s.why.en[0]).not.toMatch(/high-cadence|sprint/i);
    expect(s.counterfactual?.en).toMatch(/long continuous runs/i);
    expect(s.counterfactual?.en).not.toMatch(/high-cadence|IMA band/i);
    // McBurnie 2022 covers braking, not strides: the read is labelled as MicroPulse's own (lot B, 2026-11-24).
    expect(s.counterfactual?.en).toMatch(/MicroPulse's own read, not a tested fatigue marker/);
    expect(s.counterfactual?.en).not.toMatch(/McBurnie 2022/);
    expect(s.counterfactual?.en.toLowerCase()).toMatch(/never the readiness colour/);
  });
  it("two or more shortened → elevated", () => {
    const s = deriveStrideFatigueTeamSignal([stf(), stf({ playerId: "p2", name: "Ari" })]);
    expect(s.level).toBe("elevated");
  });
});

describe("derivePlayerStrideFatigueSignals (attention-row enrichment)", () => {
  it("one watch chip per shortened read, carrying the engine's own plain why", () => {
    const rows = derivePlayerStrideFatigueSignals([stf()]);
    expect(rows).toHaveLength(1);
    expect(rows[0].playerId).toBe("p1");
    expect(rows[0].signal.level).toBe("watch");
    expect(rows[0].signal.why.en[0]).toMatch(/7\.8% shorter/);
    expect(rows[0].signal.confidence).toBe("high"); // 0.9 → high
    expect(rows[0].signal.href).toBe("/coach/decel-intelligence");
  });
});

describe("all new signals — never the readiness colour, always a drill-down href", () => {
  it("carry engine + href, and stay beside the colour", () => {
    const all = [
      deriveFitnessTrendSignal([fit({ dir: "down" })]),
      deriveBodyCompSignal([bc({ deltaPct: -6 })]),
      deriveSpeedZonesSignal([sz({ hasZones: true }), sz({ playerId: "p2", hasMas: true, hasZones: false })]),
      derivePositionFitnessSignal([pf({ belowTop: true })]),
      deriveStrength1rmSignal([{ playerId: "p1", name: "Jón", liftsNeedingOneRm: ["bench press"] }]),
      deriveStrengthPhaseSignal({ phase: "preseason", needBodyComp: 2, total: 20, weeksToOpener: 5 }),
    ];
    for (const s of all) {
      expect(s.href.startsWith("/coach/")).toBe(true);
      expect(s.counterfactual?.en.toLowerCase()).toMatch(/never the readiness colour|descriptive/);
    }
  });
});

describe("boundary — derive functions never import readiness/decision modules", () => {
  it("index.ts + newEngineLoads.ts import no readiness/decision engine", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    for (const file of ["../index.ts", "../newEngineLoads.ts"]) {
      const src = readFileSync(resolve(here, file), "utf8");
      const imports = [...src.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
      for (const forbidden of ["readiness", "resolveFinalState", "stage4", "athlete_decision", "athleteState"]) {
        expect(imports.some((p) => p.toLowerCase().includes(forbidden.toLowerCase()))).toBe(false);
      }
    }
  });
});

// ── long_run_load: time in long continuous runs vs own 4-week base ──────────
const lr = (over: Partial<LongRunLoadLite> = {}): LongRunLoadLite =>
  ({ playerId: "p1", name: "Jón Jónsson", ratio: 1.86, direction: "spike", basis: "matchPace", acuteSecDay: 133, chronicSecDay: 72, chronicDays: 18, presentDays7: 5, acuteGap: false, squadRatio: 1.0, ...over });
const deficit = (over: Partial<LongRunLoadLite> = {}): LongRunLoadLite =>
  lr({ playerId: "d1", name: "Ari Arason", ratio: 0.42, direction: "deficit", acuteSecDay: 45, chronicSecDay: 107, ...over });

describe("deriveLongRunLoadTeamSignal (long-run time spike / deficit)", () => {
  it("no flagged player → steady (the loader only hands over crossed reads, so [] = quiet)", () => {
    expect(deriveLongRunLoadTeamSignal([]).level).toBe("steady");
  });
  it("a lone 1.3–1.5 climb stays steady at team level (over-flagging guard)", () => {
    expect(deriveLongRunLoadTeamSignal([lr({ ratio: 1.4 })]).level).toBe("steady");
  });
  it("one strong spike (≥1.5) → elevated, cited, links to the Long runs card, beside the colour", () => {
    const s = deriveLongRunLoadTeamSignal([lr()]);
    expect(s.level).toBe("elevated");
    expect(s.engine).toBe("long_run_load");
    expect(s.href).toBe("/coach/ima-intelligence");
    expect(s.why.en[0]).toMatch(/sharp jump in long runs at match pace/i);
    expect(s.why.is[0]).toMatch(/á leikhraða/);
    expect(s.why.en[0]).toMatch(/Jón/);
    expect(s.counterfactual?.en).toMatch(/Gabbett 2016/);
    expect(s.counterfactual?.en).toMatch(/Impellizzeri 2020/);
    expect(s.counterfactual?.en.toLowerCase()).toMatch(/never the readiness colour/);
  });
  it("two 1.3–1.5 climbs → watch cluster; three → elevated", () => {
    const two = [lr({ ratio: 1.35 }), lr({ playerId: "p2", name: "Ari", ratio: 1.4 })];
    expect(deriveLongRunLoadTeamSignal(two).level).toBe("watch");
    expect(deriveLongRunLoadTeamSignal([...two, lr({ playerId: "p3", name: "Óli", ratio: 1.31 })]).level).toBe("elevated");
  });
  it("deficits: one → steady at team level, two → watch, three → elevated, named in the why", () => {
    expect(deriveLongRunLoadTeamSignal([deficit()]).level).toBe("steady");
    const two = deriveLongRunLoadTeamSignal([deficit(), deficit({ playerId: "d2", name: "Óli Ólason" })]);
    expect(two.level).toBe("watch");
    expect(two.why.en[0]).toMatch(/half their usual or less in long runs at match pace/i);
    expect(two.why.is[0]).toMatch(/helmingi minna/);
    expect(deriveLongRunLoadTeamSignal([deficit(), deficit({ playerId: "d2" }), deficit({ playerId: "d3" })]).level).toBe("elevated");
  });
  it("a deficit with a data gap or too few present days does not count (loader guard re-checked)", () => {
    expect(deriveLongRunLoadTeamSignal([deficit({ acuteGap: true }), deficit({ playerId: "d2", presentDays7: 1 })]).level).toBe("steady");
  });
  it("squad-wide light week: ≥3 would-be deficits while the squad median is ≤0.6 → one team line at watch, no names", () => {
    const light = [deficit({ squadRatio: 0.45 }), deficit({ playerId: "d2", name: "Óli Ólason", squadRatio: 0.45 }), deficit({ playerId: "d3", name: "Páll Pálsson", squadRatio: 0.45 })];
    const s = deriveLongRunLoadTeamSignal(light);
    expect(s.level).toBe("watch");
    expect(s.why.en[0]).toMatch(/squad as a whole/i);
    expect(s.why.en[0]).not.toMatch(/Ari|Óli|Páll/);
    expect(derivePlayerLongRunLoadSignals(light)).toHaveLength(0);
    // two would-be deficits on a light week → nothing at all
    expect(deriveLongRunLoadTeamSignal(light.slice(0, 2)).level).toBe("steady");
  });
  it("both sides firing → both lines in the why", () => {
    const s = deriveLongRunLoadTeamSignal([lr(), deficit(), deficit({ playerId: "d2" })]);
    expect(s.level).toBe("elevated");
    expect(s.why.en).toHaveLength(2);
  });
  it("wording never calls long runs sprinting or HSR", () => {
    const s = deriveLongRunLoadTeamSignal([lr(), deficit(), deficit({ playerId: "d2" })]);
    const text = `${s.label.en} ${s.why.en.join(" ")} ${s.counterfactual?.en ?? ""}`.toLowerCase();
    expect(text).not.toMatch(/\bsprint\b|\bhsr\b|high-speed running/);
    expect(text).toMatch(/not sprinting/);
  });
});

describe("derivePlayerLongRunLoadSignals (attention-row / Decision Summary enrichment)", () => {
  it("one elevated chip per strong spike, one watch chip per deficit; a 1.3–1.5 climb is skipped", () => {
    const rows = derivePlayerLongRunLoadSignals([lr(), lr({ playerId: "p2", ratio: 1.4 }), deficit()]);
    expect(rows.map((r) => r.playerId)).toEqual(["p1", "d1"]);
    expect(rows[0].signal.level).toBe("elevated");
    expect(rows[0].signal.why.en[0]).toMatch(/×1\.86 — 7 d 2\.2 min\/day vs 28 d 1\.2 min\/day/);
    expect(rows[0].signal.why.is[0]).toMatch(/×1,86 — 7 d 2,2 min\/dag/);
    expect(rows[1].signal.level).toBe("watch");
    expect(rows[1].signal.why.en[0]).toMatch(/well below his usual/i);
    expect(rows[1].signal.why.en[0]).toMatch(/at training 5 of 7 days/);
    expect(rows[1].signal.counterfactual?.en).toMatch(/running at match pace in the next session/i);
    expect(rows[1].signal.counterfactual?.en).toMatch(/planned taper/);
    for (const r of rows) expect(r.signal.href).toBe("/coach/ima-intelligence");
  });
  it("pace unknown (indoors) → the chip says all long runs were counted, never 'match pace'", () => {
    const [row] = derivePlayerLongRunLoadSignals([lr({ basis: "all" })]);
    expect(row.signal.why.en[0]).toMatch(/pace unknown indoors, all counted/);
    expect(row.signal.why.en[0]).not.toMatch(/at match pace/);
    expect(row.signal.why.is[0]).toMatch(/hraði óþekktur innanhúss/);
    const mixed = deriveLongRunLoadTeamSignal([lr(), lr({ playerId: "p2", name: "Ari", basis: "all" })]);
    expect(mixed.why.en[0]).toMatch(/sharp jump in long runs \(/);
  });
  it("a deficit with a data gap in the acute window gets no chip (missing data looks like little running)", () => {
    expect(derivePlayerLongRunLoadSignals([deficit({ acuteGap: true })])).toHaveLength(0);
  });
  it("confidence: ≥18 run days in 28 → high, else moderate", () => {
    expect(derivePlayerLongRunLoadSignals([lr({ chronicDays: 20 })])[0].signal.confidence).toBe("high");
    expect(derivePlayerLongRunLoadSignals([lr({ chronicDays: 15 })])[0].signal.confidence).toBe("moderate");
  });
});

// ── near_max_exposure: days since a run at ≥90% of own top speed ────────────
const nm = (over: Partial<NearMaxLite> = {}): NearMaxLite =>
  ({ playerId: "p1", name: "Jón Þór", level: "due", daysSince: 12, lastKmh: 29.4, refKmh: 31.2, refSource: "gps_third_best", targetKmh: 28.1, confidence: "high", ...over });

describe("deriveNearMaxTeamSignal (no run at 90% of top speed for a while)", () => {
  it("nobody flagged → steady", () => {
    expect(deriveNearMaxTeamSignal([]).level).toBe("steady");
  });
  it("names everyone past 10 days, longest gap first, as a watch", () => {
    const s = deriveNearMaxTeamSignal([nm(), nm({ playerId: "p2", name: "Ari Már", level: "long_gap", daysSince: 23 })]);
    expect(s.engine).toBe("near_max_exposure");
    expect(s.level).toBe("watch");
    expect(s.href).toBe("/coach/hsr-intelligence");
    expect(s.why.en[0]).toBe("2 haven't reached 90% of top speed in 10+ days: Ari (23 d), Jón (12 d)");
    expect(s.why.en[1]).toMatch(/1 of them 21\+ days/);
    expect(s.why.is[0]).toBe("2 hafa ekki náð 90% af hámarkshraða í 10+ daga: Ari (23 d), Jón (12 d)");
    expect(s.counterfactual?.en).toMatch(/Malone 2017; Buchheit 2023; Edouard 2019/);
    expect(s.counterfactual?.en.toLowerCase()).toMatch(/never the readiness colour/);
  });
});

describe("derivePlayerNearMaxSignals / dropDueWhereSprintSuppressed", () => {
  it("a pill for both marks, with the numbers and what resets it", () => {
    const rows = derivePlayerNearMaxSignals([nm(), nm({ playerId: "p2", level: "long_gap", daysSince: 23 })]);
    expect(rows).toHaveLength(2);
    expect(rows[0].signal.level).toBe("watch");
    expect(rows[0].signal.why.en).toEqual(["Last at 90% of top speed: 12 days ago (29.4 km/h that day)"]);
    expect(rows[0].signal.why.is).toEqual(["Síðast á 90% af hámarkshraða: fyrir 12 dögum (29,4 km/klst þann dag)"]);
    expect(rows[0].signal.counterfactual?.en).toMatch(/^A run at 28\.1\+ km\/h resets this: 90% of a 31\.2 km\/h top speed \(3rd-fastest GPS day in 12 months\)\./);
    expect(rows[1].signal.why.en[1]).toMatch(/Long gap\. Build back in steps/);
    expect(rows[0].signal.counterfactual?.en.toLowerCase()).toMatch(/never the readiness colour/);
  });
  it("no gendered wording and no jargon in the copy", () => {
    const all = derivePlayerNearMaxSignals([nm(), nm({ daysSince: null, lastKmh: null, level: "long_gap", refSource: "sprint_test" })])
      .flatMap((r) => [...r.signal.why.en, r.signal.counterfactual?.en ?? ""]).join(" ");
    expect(all).not.toMatch(/\b(his|her|MSS|Vmax)\b/);
    expect(all).toMatch(/sprint test/);
  });
  it("a sustained HIGH sprint-speed drop removes the 'due' prompt but keeps a long gap", () => {
    const drops = [sd({ playerId: "p1", severity: "high" }), sd({ playerId: "p2", severity: "high" }), sd({ playerId: "p3", severity: "watch" })];
    const kept = dropDueWhereSprintSuppressed(
      [nm(), nm({ playerId: "p2", level: "long_gap", daysSince: 30 }), nm({ playerId: "p3" })], drops);
    expect(kept.map((r) => r.playerId)).toEqual(["p2", "p3"]);
  });
});
