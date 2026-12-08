/**
 * DSI suggests an 8-week gym goal (2026-11-17; pointed at the 8-week goals on 2026-11-18, goals step 3): lower third
 * of the team → "Explosive power", upper third → "Maximal strength", middle → nothing; never a pitch goal and never the
 * retired "+1 set" goals; nothing without a team read, a missing test, or a test over 12 months.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { squadDsiThresholds } from "../deriveDsi";
import { IMTP_SUGGESTION_SOURCE, squadImtpThreshold, suggestGoalFromDsi, teamProfileFrom, type DsiSuggestionInput } from "../goalSuggestion";

// Team ratios 0.70 … 0.95 → lower third ≈ 0.78, upper third ≈ 0.87.
const squad = squadDsiThresholds([0.7, 0.75, 0.8, 0.82, 0.85, 0.9, 0.95])!;
const today = "2026-11-17";
const player = (ratio: number, over: Partial<DsiSuggestionInput> = {}): DsiSuggestionInput => ({
  cmjPeakForceN: 3000 * ratio,
  imtpPeakForceN: 3000,
  cmjTrialCount: 3,
  imtpTrialCount: 3,
  cmjTestDate: "2026-10-01",
  imtpTestDate: "2026-09-20",
  ...over,
});

describe("what DSI suggests", () => {
  it("lower third → Explosive power; upper third → Maximal strength; middle → nothing", () => {
    expect(suggestGoalFromDsi(player(0.72), squad, today)?.goal).toBe("explosive");
    expect(suggestGoalFromDsi(player(0.93), squad, today)?.goal).toBe("max_strength");
    expect(suggestGoalFromDsi(player(0.83), squad, today)).toBeNull();
  });

  it("from the DSI alone, only one of the two 8-week gym goals (never a retired +1-set goal; Acceleration only via the fast-early-force profile, 2026-12-07)", () => {
    for (let r = 0.5; r <= 1.2; r += 0.01) {
      const g = suggestGoalFromDsi(player(r), squad, today)?.goal;
      if (g) expect(["explosive", "max_strength"]).toContain(g);
    }
  });

  it("carries the plain reason, the test dates, the team size and how sure it is", () => {
    const s = suggestGoalFromDsi(player(0.72), squad, today)!;
    expect(s.reasonEN).toMatch(/lower third of your team/);
    expect(s.reasonIS).toMatch(/neðsti þriðjungur liðsins/);
    expect(s).toMatchObject({ cmjDate: "2026-10-01", imtpDate: "2026-09-20", tested: 7, confidence: "high" });
    expect(s.source).toMatch(/Suchomel/);
    expect(suggestGoalFromDsi(player(0.72, { cmjTrialCount: 2 }), squad, today)?.confidence).toBe("moderate");
  });
});

describe("when DSI says nothing", () => {
  it("no team read (fewer than 4 tested)", () => {
    expect(suggestGoalFromDsi(player(0.72), squadDsiThresholds([0.7, 0.8, 0.9]), today)).toBeNull();
    expect(suggestGoalFromDsi(player(0.72), null, today)).toBeNull();
  });

  it("a test missing (force or date)", () => {
    expect(suggestGoalFromDsi(player(0.72, { imtpPeakForceN: null }), squad, today)).toBeNull();
    expect(suggestGoalFromDsi(player(0.72, { cmjPeakForceN: null }), squad, today)).toBeNull();
    expect(suggestGoalFromDsi(player(0.72, { imtpTestDate: null }), squad, today)).toBeNull();
    expect(suggestGoalFromDsi(null, squad, today)).toBeNull();
  });

  it("a test older than 12 months", () => {
    expect(suggestGoalFromDsi(player(0.72, { imtpTestDate: "2025-11-01" }), squad, today)).toBeNull();
    expect(suggestGoalFromDsi(player(0.72, { cmjTestDate: "2025-11-17" }), squad, today)?.goal).toBe("explosive"); // exactly 365 days
  });
});

describe("the strength test first: mid-thigh pull per kg in the team's lower third (brief §4a)", () => {
  // Team N/kg 28 … 40 → lower third = 32.
  const imtpSquad = squadImtpThreshold([28, 30, 32, 34, 36, 38, 40])!;

  it("the cut is the team's lower third, from 4 or more tested", () => {
    expect(imtpSquad).toEqual({ lower: 32, n: 7 });
    expect(squadImtpThreshold([30, 32, 34])).toBeNull();
    expect(squadImtpThreshold([30, null, 32, undefined, 34, 0])).toBeNull();
  });

  it("a weak pull → Maximal strength, even when the DSI points to Explosive power", () => {
    const s = suggestGoalFromDsi(player(0.72, { imtpRelNkg: 29.4 }), squad, today, imtpSquad)!;
    expect(s).toMatchObject({ goal: "max_strength", basis: "imtp", imtpDate: "2026-09-20", cmjDate: "2026-10-01", tested: 7, confidence: "high" });
    expect(s.reasonEN).toBe("Your mid-thigh pull is 29.4 N per kg of body weight, in the lower third of your team. More strength is the next step.");
    expect(s.reasonIS).toContain("29,4 N á hvert kg");
    expect(s.source).toBe(IMTP_SUGGESTION_SOURCE);
  });

  it("needs only the pull: no jump test, no DSI team read", () => {
    const s = suggestGoalFromDsi(player(0.72, { cmjPeakForceN: null, cmjTestDate: null, imtpRelNkg: 30 }), null, today, imtpSquad)!;
    expect(s).toMatchObject({ goal: "max_strength", cmjDate: null });
  });

  it("a pull in the middle or above → the DSI decides as before; an old pull → nothing", () => {
    expect(suggestGoalFromDsi(player(0.72, { imtpRelNkg: 35 }), squad, today, imtpSquad)).toMatchObject({ goal: "explosive", basis: "dsi" });
    expect(suggestGoalFromDsi(player(0.72, { imtpRelNkg: 29, imtpTestDate: "2025-11-01" }), squad, today, imtpSquad)).toBeNull();
    expect(suggestGoalFromDsi(player(0.72, { imtpRelNkg: 29 }), squad, today, null)?.goal).toBe("explosive");
  });
});

describe("wiring", () => {
  const root = join(__dirname, "..", "..", "..", "..", "..");
  const read = (p: string) => readFileSync(join(root, p), "utf8");

  it("My goal gets the suggestion, only for a player who can start a goal now and only for a goal they can pick", () => {
    const route = read("src/app/api/player/goal-plan/route.ts");
    expect(route).toMatch(/loadDsiGoalSuggestions/);
    expect(route).toMatch(/const sug = autoStart && !open \? dsi\.get\(playerId\) \?\? null : null;/);
    expect(route).toMatch(/e\.quality === sug\.goal && !e\.blocked/);
    // The request still takes the goal from the body only: the suggestion never decides.
    expect(route).not.toMatch(/quality: (sug|dsi)/);
  });

  it("the coach's picks panel still shows the suggestion; the picks routes no longer store it with the hamstring goal", () => {
    const coach = read("src/app/api/coach/team/player-strength-picks/route.ts");
    expect(coach).toMatch(/suggestion: suggestions\.get\(p\.id\) \?\? null/);
    expect(coach).not.toMatch(/dsiSuggested/);
    const player = read("src/app/api/player/strength-picks/route.ts");
    expect(player).not.toMatch(/loadDsiGoalSuggestions|dsiSuggested/);
    const store = read("src/lib/micropulse/strengthProgramming/playerPicksStore.ts");
    expect(store).toMatch(/after: \{ goal: args\.goal \}/);
  });
});

// Goal check 2026-12-07: Breiðablik's 7 Dec tests (pull per kg, RFD 0–100 ms, jump, RSI) — the cases from the per-player report.
describe("goal check: fast early force, middle-third profile, jump gap, borderline", () => {
  const T = "2026-12-07";
  const mk = (c: number, i: number, k: number, r: number, h: number, s: number): DsiSuggestionInput => ({
    cmjPeakForceN: c, imtpPeakForceN: i, imtpRelNkg: k, imtpRfd100Ns: r, cmjJumpHeightCm: h, cmjRsiMod: s,
    cmjTrialCount: 3, imtpTrialCount: 3, cmjTestDate: "2026-12-02", imtpTestDate: "2026-12-04",
  });
  const team: Record<string, DsiSuggestionInput> = {
    viktor: mk(1740, 2663, 36.8, 2557, 41.2, 0.52), ivar: mk(2067, 3124, 37.6, 3367, 38.4, 0.46), oli: mk(1737, 2518, 36.3, 1970, 37.9, 0.53),
    jonatan: mk(2240, 3063, 37.6, 8007, 54.5, 0.72), thorleifur: mk(2055, 2741, 32.9, 5417, 36.6, 0.49), antonAri: mk(2138, 2806, 33.2, 4597, 43.7, 0.56),
    kristinn: mk(1964, 2539, 33.5, 2403, 41.4, 0.53), orri: mk(2013, 2583, 32.5, 3570, 37.6, 0.43), stefan: mk(2447, 3139, 32.3, 7157, 42.2, 0.55),
    valgeir: mk(1788, 2275, 31.6, 5807, 48.3, 0.57), david: mk(2127, 2657, 34.8, 4710, 39.9, 0.5), danijel: mk(1869, 2299, 30.8, 2760, 41.4, 0.5),
    antonLogi: mk(1933, 2335, 30.6, 6887, 42.9, 0.49), asgeir: mk(1942, 2249, 26.8, 2327, 39.4, 0.48), dagur: mk(1691, 1963, 26.9, 2710, 44.4, 0.5),
    hlynur: mk(2166, 2528, 29.2, 4110, 40.4, 0.58), gabriel: mk(2190, 2330, 29.5, 2600, 38.6, 0.53),
  };
  const all = Object.values(team);
  const sq = squadDsiThresholds(all.map((x) => x.cmjPeakForceN! / x.imtpPeakForceN!))!;
  const im = squadImtpThreshold(all.map((x) => x.imtpRelNkg));
  const prof = teamProfileFrom(all, T);
  const s = (k: string) => suggestGoalFromDsi(team[k], sq, T, im, prof);

  it("fast early force: already explosive → Acceleration; low jump → still Explosive", () => {
    expect(s("jonatan")).toMatchObject({ goal: "acceleration", basis: "profile" });
    expect(s("thorleifur")).toMatchObject({ goal: "explosive", basis: "profile" });
    expect(s("thorleifur")?.reasonEN).toMatch(/jump/);
  });
  it("a slow low-DSI player keeps Explosive from the DSI", () => {
    expect(s("viktor")).toMatchObject({ goal: "explosive", basis: "dsi" });
  });
  it("middle third: strong but slow → Explosive; fast but not strong → Max strength; low RSI → Explosive; strong and fast → none", () => {
    expect(s("kristinn")).toMatchObject({ goal: "explosive", basis: "profile" });
    expect(s("stefan")).toMatchObject({ goal: "max_strength", basis: "profile" });
    expect(s("valgeir")).toMatchObject({ goal: "max_strength", basis: "profile" });
    expect(s("orri")).toMatchObject({ goal: "explosive", basis: "profile" });
    expect(s("david")).toBeNull();
  });
  it("borderline is flagged near the deciding line, not elsewhere", () => {
    expect(s("antonAri")?.borderline).toBe(true); // DSI 0.76 vs cut 0.77
    expect(s("danijel")?.borderline).toBe(true); // 30.8 vs 31.07 N/kg
    expect(s("asgeir")?.borderline).toBeUndefined();
    expect(s("viktor")?.borderline).toBeUndefined();
  });
  it("without a team profile the old behaviour holds (middle third → nothing)", () => {
    expect(suggestGoalFromDsi(team.kristinn, sq, T, im)).toBeNull();
    expect(suggestGoalFromDsi(team.jonatan, sq, T, im)).toMatchObject({ goal: "explosive", basis: "dsi" });
  });
});
