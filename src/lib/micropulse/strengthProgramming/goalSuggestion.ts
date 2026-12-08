/**
 * DSI suggests an 8-week gym goal (2026-11-17; pointed at the 8-week goals on 2026-11-18, goals step 3). Pure — no DB.
 *
 * The coach's rule: the force-plate tests SUGGEST a goal; the player chooses; the coach sees both. Rules, not AI.
 *
 * Dynamic Strength Index (DSI) = jump (CMJ) peak force ÷ mid-thigh pull (IMTP) peak force (Suchomel et al. 2016).
 * It is read against the player's own team (lower / upper third, the same squad read the coach's DSI chip and the
 * 8-week goal plans use), never against the textbook 0.6 / 0.8 cut: the stored CMJ peak sits above that band, so an
 * absolute cut would call nearly everyone "max strength". Splitting the team into thirds is our rule, not a study's.
 *
 *   lower third → "Explosive power"   (strong for how explosive they are: fast force is the next gain)
 *   upper third → "Maximal strength"  (already uses their strength fast: more strength is the next gain)
 *   middle      → no suggestion       (both qualities are in balance — the player picks freely)
 *
 * The strength test first (brief §4a, 2026-11-23): a mid-thigh pull per kg of body weight in the lower third of the team
 * suggests "Maximal strength" whatever the DSI says, as Suchomel 2020 advises reading the ratio with the strength test
 * (a low ratio often means a strong pull, not a weak jump — a weak pull is the gap). It needs only the pull (within 12
 * months) and 4 or more tested team-mates. The thirds are our rule, not a study's.
 *
 * Goal check 2026-12-07 (Helgi: "lagaðu allt saman", after the per-player check of the 7 Dec tests):
 *  1. Fast early force: lower-third DSI but early force (RFD 0–100 ms) in the team's upper third — the same exception the
 *     heavy-lift rule has — means a very strong pull, not a slow player. Jump or RSI in the team's lower third → still
 *     "Explosive power" (the gap is the jump, not the pull); otherwise → "Acceleration" (already explosive; speed next).
 *  2. Middle third no longer means "nothing" when the profile is clear: strong (pull per kg above the team median) but
 *     slow (share of peak force reached in 0.1 s below the median) → Explosive power; below-median pull but fast →
 *     Maximal strength; RSI-mod in the team's lower third → Explosive power (reactive), even with a strong, fast pull. Else strong and fast → nothing.
 *  3. Jump height / RSI-mod are read (above) and named in the reason.
 *  4. `borderline`: within 0.02 of a DSI cut, 1 N/kg of the strength-first line or (profile) 1 N/kg / 2 points of the
 *     team median — one more test can flip it. Judged on what decided the suggestion.
 * Medians, thirds and the 0.02 / 1 N/kg margins are MicroPulse's rule, not a study's.
 *
 * Until 2026-11-18 this pointed at the old "+1 set" goals (More explosive / Stronger legs), now retired. The 8-week
 * plan itself also reads DSI to pick where it starts (gymGoals.ts); this is only the suggestion of WHICH goal. No
 * suggestion when the team read is missing (fewer than 4 tested), when either test is missing, or when either test is
 * older than 12 months.
 */

import { deriveDsiForPlayer, type DsiCoverageInput, type SquadDsiThresholds } from "./deriveDsi";
import type { GoalQuality } from "@/lib/micropulse/goalPlan/types";

/** A test older than this does not suggest anything (the player may have changed since). */
export const SUGGESTION_MAX_TEST_AGE_DAYS = 365;

export const DSI_SUGGESTION_SOURCE =
  "Dynamic Strength Index: jump (CMJ) peak force ÷ mid-thigh pull (IMTP) peak force (Suchomel et al. 2016), compared within the team (thirds — our rule, not from a study).";

export const IMTP_SUGGESTION_SOURCE =
  "Mid-thigh pull (IMTP) peak force per kg of body weight, compared within the team (lower third — our rule, not from a study). The strength test is read first, as Suchomel 2020 advises.";

/** The team's IMTP N/kg read: the lower-third cut, from 4 or more tested players. */
export type SquadImtpThreshold = { lower: number; n: number };

/** The lower third of the team's IMTP N/kg (null with fewer than 4 tested). */
export function squadImtpThreshold(values: Array<number | null | undefined>): SquadImtpThreshold | null {
  const vals = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (vals.length < 4) return null;
  const i = (vals.length - 1) / 3;
  const lo = Math.floor(i), hi = Math.ceil(i);
  return { lower: lo === hi ? vals[lo] : vals[lo] + (vals[hi] - vals[lo]) * (i - lo), n: vals.length };
}

/** The team's spread for the profile read (2026-12-07): fresh tests only, each value needs 4+ players. */
export type TeamProfile = {
  /** Upper-third cut of RFD 0–100 ms (N/s) — the heavy-lift rule's fast-early-force line. */
  rfdUpper?: number;
  /** Median pull per kg and median share of peak force reached in 0.1 s (%). */
  relMedian?: number;
  earlyMedian?: number;
  /** Lower-third cuts of jump height (cm) and RSI-mod. */
  jumpLower?: number;
  rsiLower?: number;
};

const quantile = (vals: number[], p: number): number | undefined => {
  const v = vals.filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b);
  if (v.length < 4) return undefined;
  const i = (v.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return lo === hi ? v[lo] : v[lo] + (v[hi] - v[lo]) * (i - lo);
};

/** Share of the pull's peak force reached in the first 0.1 s (%), from RFD 0–100 ms; null without both. */
export function earlyForcePct(inp: Pick<DsiSuggestionInput, "imtpRfd100Ns" | "imtpPeakForceN">): number | null {
  const r = inp.imtpRfd100Ns, pf = inp.imtpPeakForceN;
  return typeof r === "number" && typeof pf === "number" && r > 0 && pf > 0 ? (r * 0.1 / pf) * 100 : null;
}

export function teamProfileFrom(team: Iterable<DsiSuggestionInput>, todayIso: string): TeamProfile {
  const rfd: number[] = [], rel: number[] = [], early: number[] = [], jump: number[] = [], rsi: number[] = [];
  for (const v of team) {
    const imtpOk = !!v.imtpTestDate && fresh(day(v.imtpTestDate)!, todayIso);
    const cmjOk = !!v.cmjTestDate && fresh(day(v.cmjTestDate)!, todayIso);
    if (imtpOk) {
      if (typeof v.imtpRfd100Ns === "number") rfd.push(v.imtpRfd100Ns);
      if (typeof v.imtpRelNkg === "number") rel.push(v.imtpRelNkg);
      const e = earlyForcePct(v); if (e != null) early.push(e);
    }
    if (cmjOk) {
      if (typeof v.cmjJumpHeightCm === "number") jump.push(v.cmjJumpHeightCm);
      if (typeof v.cmjRsiMod === "number") rsi.push(v.cmjRsiMod);
    }
  }
  return { rfdUpper: quantile(rfd, 2 / 3), relMedian: quantile(rel, 0.5), earlyMedian: quantile(early, 0.5), jumpLower: quantile(jump, 1 / 3), rsiLower: quantile(rsi, 1 / 3) };
}

/** Margins for "borderline" (MicroPulse's rule): about the test-to-test change of each read. */
export const DSI_BORDERLINE = 0.02;
export const REL_BORDERLINE_NKG = 1;
/** Share of peak force in 0.1 s: within 2 percentage points of the team median is borderline. */
export const EARLY_BORDERLINE_PCT = 2;

export type GoalSuggestion = {
  /** The 8-week goal the tests point to ("acceleration" only for an already-explosive player, 2026-12-07). */
  goal: Extract<GoalQuality, "explosive" | "max_strength" | "acceleration">;
  reasonEN: string;
  reasonIS: string;
  /** Dates of the tests the suggestion rests on (YYYY-MM-DD). `cmjDate` is null when the pull alone decided. */
  cmjDate: string | null;
  imtpDate: string;
  /** What decided: the pull per kg (lower third), the DSI, or the strength × speed profile (middle third / fast early force). */
  basis?: "imtp" | "dsi" | "profile";
  /** Within 0.02 of a DSI cut or 1 N/kg of the strength-first line: one more test can flip it (2026-12-07). */
  borderline?: boolean;
  /** Players on the team with both tests (the team read). */
  tested: number;
  /** "high" = at least 3 good tries in both tests; otherwise "moderate". */
  confidence: "high" | "moderate";
  source: string;
};

export type DsiSuggestionInput = DsiCoverageInput & { cmjTestDate?: string | null; imtpTestDate?: string | null; imtpRelNkg?: number | null };

const day = (iso: string | null | undefined) => (iso ? String(iso).slice(0, 10) : null);

function ageDays(dateIso: string, todayIso: string): number {
  return Math.round((Date.parse(`${todayIso}T00:00:00Z`) - Date.parse(`${dateIso}T00:00:00Z`)) / 86_400_000);
}

const fresh = (d: string, todayIso: string) => {
  const age = ageDays(d, todayIso);
  return Number.isFinite(age) && age <= SUGGESTION_MAX_TEST_AGE_DAYS;
};

export function suggestGoalFromDsi(
  inp: DsiSuggestionInput | null | undefined,
  squad: SquadDsiThresholds | null | undefined,
  todayIso: string,
  imtpSquad?: SquadImtpThreshold | null,
  team?: TeamProfile | null,
): GoalSuggestion | null {
  if (!inp) return null;
  const cmjDate = day(inp.cmjTestDate);
  const imtpDate = day(inp.imtpTestDate);
  if (!imtpDate || !fresh(imtpDate, todayIso)) return null;
  // The strength test first: a pull per kg in the team's lower third → more strength.
  const rel = inp.imtpRelNkg;
  if (imtpSquad && typeof rel === "number" && Number.isFinite(rel) && rel < imtpSquad.lower) {
    return {
      goal: "max_strength",
      basis: "imtp",
      cmjDate: cmjDate && fresh(cmjDate, todayIso) ? cmjDate : null,
      imtpDate,
      tested: imtpSquad.n,
      confidence: (inp.imtpTrialCount ?? 0) >= 3 ? "high" : "moderate",
      ...(imtpSquad.lower - rel <= REL_BORDERLINE_NKG ? { borderline: true } : {}),
      source: IMTP_SUGGESTION_SOURCE,
      reasonEN: `Your mid-thigh pull is ${rel.toFixed(1)} N per kg of body weight, in the lower third of your team. More strength is the next step.`,
      reasonIS: `Togið þitt frá miðju læri er ${rel.toFixed(1).replace(".", ",")} N á hvert kg líkamsþyngdar, í neðsta þriðjungi liðsins. Meiri styrkur er næsta skref.`,
    };
  }
  if (!squad || !cmjDate || !fresh(cmjDate, todayIso)) return null;
  const read = deriveDsiForPlayer(inp, squad);
  if (read.basis !== "squad" || !read.dsi) return null;

  const ratio = read.dsi.ratio;
  const near = Math.min(Math.abs(ratio - squad.lower), Math.abs(ratio - squad.upper)) <= DSI_BORDERLINE;
  const base = {
    basis: "dsi" as const,
    cmjDate,
    imtpDate,
    tested: squad.n,
    confidence: read.confidence === "high" ? "high" as const : "moderate" as const,
    source: DSI_SUGGESTION_SOURCE,
  };
  // Borderline is judged on what decided: the DSI cut for a DSI suggestion, the profile line for a profile one.
  // Just above the strength-first line: one more pull test could switch it to Maximal strength (2026-12-08).
  const nearStrengthLine = !!imtpSquad && typeof rel === "number" && rel - imtpSquad.lower < REL_BORDERLINE_NKG;
  const dsiEdge = near || nearStrengthLine ? { borderline: true } : {};
  const t = team ?? {};
  const jumpLow = (typeof inp.cmjJumpHeightCm === "number" && t.jumpLower != null && inp.cmjJumpHeightCm < t.jumpLower)
    || (typeof inp.cmjRsiMod === "number" && t.rsiLower != null && inp.cmjRsiMod < t.rsiLower);
  const jumpBit = (en: boolean) => {
    const bits: string[] = [];
    if (typeof inp.cmjJumpHeightCm === "number") bits.push(en ? `jump ${inp.cmjJumpHeightCm.toFixed(1)} cm` : `stökk ${inp.cmjJumpHeightCm.toFixed(1).replace(".", ",")} cm`);
    if (typeof inp.cmjRsiMod === "number") bits.push(`RSI ${en ? inp.cmjRsiMod.toFixed(2) : inp.cmjRsiMod.toFixed(2).replace(".", ",")}`);
    return bits.join(", ");
  };

  if (read.dsi.tier === "ballistic") {
    // Fast early force (the heavy-lift rule's exception): the low ratio comes from a very strong pull.
    if (typeof inp.imtpRfd100Ns === "number" && t.rfdUpper != null && inp.imtpRfd100Ns > t.rfdUpper) {
      if (jumpLow) {
        return {
          ...base, basis: "profile", goal: "explosive",
          reasonEN: `Your pull is strong and fast, but your jump is in the lower third of your team (${jumpBit(true)}). Jumps and fast ground contacts are the next step.`,
          reasonIS: `Togið þitt er sterkt og hratt, en stökkið er í neðsta þriðjungi liðsins (${jumpBit(false)}). Stökk og stuttar snertingar eru næsta skref.`,
        };
      }
      return {
        ...base, basis: "profile", goal: "acceleration",
        reasonEN: "Your tests show you are already strong and explosive: early force in the upper third of your team. Turning it into speed (acceleration) is the next step.",
        reasonIS: "Prófin þín sýna að þú ert nú þegar sterkur og sprengikraftsmikill: snemmkraftur í efsta þriðjungi liðsins. Að breyta því í hraða (hröðun) er næsta skref.",
      };
    }
    return {
      ...base,
      ...dsiEdge,
      goal: "explosive",
      reasonEN: "Your force-plate tests show a lot of strength for how explosive you are (lower third of your team). Getting more explosive is the next step.",
      reasonIS: "Kraftplötuprófin þín sýna mikinn styrk miðað við sprengikraft (neðsti þriðjungur liðsins). Meiri sprengikraftur er næsta skref.",
    };
  }
  if (read.dsi.tier === "max_strength") {
    return {
      ...base,
      ...dsiEdge,
      goal: "max_strength",
      reasonEN: "Your force-plate tests show you already use your strength fast (upper third of your team). More strength is the next step.",
      reasonIS: "Kraftplötuprófin þín sýna að þú nýtir styrkinn hratt nú þegar (efsti þriðjungur liðsins). Meiri styrkur er næsta skref.",
    };
  }
  // Middle third: the strength × speed profile decides when it is clear (2026-12-07).
  const early = earlyForcePct(inp);
  const strong = typeof rel === "number" && t.relMedian != null ? rel > t.relMedian : null;
  const fast = early != null && t.earlyMedian != null ? early > t.earlyMedian : null;
  const profileEdge = (typeof rel === "number" && t.relMedian != null && Math.abs(rel - t.relMedian) < REL_BORDERLINE_NKG)
    || (early != null && t.earlyMedian != null && Math.abs(early - t.earlyMedian) < EARLY_BORDERLINE_PCT) || nearStrengthLine ? { borderline: true } : {};
  if (strong === true && fast === false) {
    return {
      ...base, ...profileEdge, basis: "profile", goal: "explosive",
      reasonEN: `Your pull is strong (${rel!.toFixed(1)} N/kg, above your team's middle) but you reach your force slowly (${early!.toFixed(0)}% of it in the first 0.1 s). Getting more explosive is the next step.`,
      reasonIS: `Togið þitt er sterkt (${rel!.toFixed(1).replace(".", ",")} N/kg, yfir miðju liðsins) en þú nærð kraftinum hægt upp (${early!.toFixed(0)}% af honum á fyrstu 0,1 sek). Meiri sprengikraftur er næsta skref.`,
    };
  }
  if (strong === false && fast === true) {
    return {
      ...base, ...profileEdge, basis: "profile", goal: "max_strength",
      reasonEN: `You reach your force fast (${early!.toFixed(0)}% of it in the first 0.1 s), but your pull (${rel!.toFixed(1)} N/kg) is below your team's middle. More strength is the next step.`,
      reasonIS: `Þú nærð kraftinum hratt upp (${early!.toFixed(0)}% af honum á fyrstu 0,1 sek), en togið (${rel!.toFixed(1).replace(".", ",")} N/kg) er undir miðju liðsins. Meiri styrkur er næsta skref.`,
    };
  }
  // A reactive gap shows only in the jump (2026-12-08: Orri, lowest RSI, read strong and fast in the pull).
  {
    if (typeof inp.cmjRsiMod === "number" && t.rsiLower != null && inp.cmjRsiMod < t.rsiLower) {
      return {
        ...base, basis: "profile", goal: "explosive",
        reasonEN: `Your jump is the gap: RSI ${inp.cmjRsiMod.toFixed(2)}, in the lower third of your team. Jumps and fast ground contacts are the next step.`,
        reasonIS: `Stökkið er bilið: RSI ${inp.cmjRsiMod.toFixed(2).replace(".", ",")}, í neðsta þriðjungi liðsins. Stökk og stuttar snertingar eru næsta skref.`,
      };
    }
  }
  return null;
}
