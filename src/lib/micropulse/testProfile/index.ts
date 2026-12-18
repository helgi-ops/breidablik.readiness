/**
 * Test profile engine (Helgi, 2026-12-18: "Gerðu 1, 2 og 3"):
 *   1. goalOutcome   — did the goal work? The goal's own test metrics, before vs after, read against noise.
 *   2. realChange    — is a change between two tests real, or inside the test's normal noise?
 *   3. cmjStrategy   — HOW a player jumps (fast / slow, high / low), not only how high → where the limit is.
 *
 * Tests are the right yardstick for a player's capacity and for whether training works (Bok et al. 2026 — not match
 * running). Rules, not AI. Descriptive: never the readiness colour. Pure; loaders read.
 *
 * Noise. A score is the mean of the two best trials (as MicroPulse does with VALD). Day-to-day typical error (TE, as a
 * CV%) is what decides "real": from the player's/team's own repeat tests when there are enough pairs (≥ 10 pairs ≤ 14
 * days apart), else a provisional value = max(1.5 × the within-session trial CV, a floor). Breiðablik within-session
 * trial CVs (CMJ, 111–326 tests, 2026-12-18): jump height 2.6 %, RSImod 5.8 %, time to take-off 4.6 %, eccentric
 * duration 6.0 %, concentric impulse 1.1 %, peak velocity 0.8 %, peak power/kg 1.9 %.
 *   |change| ≥ 2 TE → "real"; TE ≤ |change| < 2 TE → "likely"; < TE → "within noise" (Hopkins 2000; Weir 2005 style
 *   bands, simplified). A change is "worthwhile" when also ≥ SWC = 0.2 × the squad's between-player SD (Hopkins 2004).
 * The floors and the 1.5 factor are MicroPulse's, provisional until repeat-test pairs exist.
 */

export type Bi = { en: string; is: string };

// ─── 2. Real change ────────────────────────────────────────────────────────────────────────────────────────────────

export type MetricKey =
  | "cmj_jump_height" | "cmj_rsi_mod" | "cmj_time_to_takeoff" | "cmj_eccentric_duration" | "cmj_concentric_impulse"
  | "cmj_peak_velocity" | "cmj_peak_power_rel" | "imtp_peak_force_rel" | "imtp_rfd_100" | "dsi"
  | "sprint_10m" | "sprint_30m" | "nordbord_mean" | "forceframe_add_mean";

export type MetricDef = { label: Bi; unit: string; higherIsBetter: boolean; trialCvPct: number | null; floorPct: number };

export const METRICS: Record<MetricKey, MetricDef> = {
  cmj_jump_height: { label: { en: "jump height", is: "stökkhæð" }, unit: "cm", higherIsBetter: true, trialCvPct: 2.6, floorPct: 3.5 },
  cmj_rsi_mod: { label: { en: "RSImod (height ÷ time)", is: "RSImod (hæð ÷ tími)" }, unit: "", higherIsBetter: true, trialCvPct: 5.8, floorPct: 6 },
  cmj_time_to_takeoff: { label: { en: "time to take-off", is: "tími að flugtaki" }, unit: "ms", higherIsBetter: false, trialCvPct: 4.6, floorPct: 5 },
  cmj_eccentric_duration: { label: { en: "braking phase time", is: "tími í bremsufasa" }, unit: "ms", higherIsBetter: false, trialCvPct: 6.0, floorPct: 7 },
  cmj_concentric_impulse: { label: { en: "push-off impulse", is: "upphrindi-impúls" }, unit: "N·s", higherIsBetter: true, trialCvPct: 1.1, floorPct: 3 },
  cmj_peak_velocity: { label: { en: "take-off speed", is: "hraði í flugtaki" }, unit: "m/s", higherIsBetter: true, trialCvPct: 0.8, floorPct: 2 },
  cmj_peak_power_rel: { label: { en: "peak power per kg", is: "hámarksafl á kg" }, unit: "W/kg", higherIsBetter: true, trialCvPct: 1.9, floorPct: 3 },
  imtp_peak_force_rel: { label: { en: "max strength (IMTP, per kg)", is: "hámarksstyrkur (IMTP, á kg)" }, unit: "N/kg", higherIsBetter: true, trialCvPct: null, floorPct: 5 },
  imtp_rfd_100: { label: { en: "early force (RFD 0–100 ms)", is: "snemmkraftur (RFD 0–100 ms)" }, unit: "N/s", higherIsBetter: true, trialCvPct: null, floorPct: 12 },
  dsi: { label: { en: "DSI (jump force ÷ max force)", is: "DSI (stökkkraftur ÷ hámarkskraftur)" }, unit: "", higherIsBetter: true, trialCvPct: null, floorPct: 6 },
  sprint_10m: { label: { en: "10 m sprint", is: "10 m sprettur" }, unit: "s", higherIsBetter: false, trialCvPct: null, floorPct: 2 },
  sprint_30m: { label: { en: "30 m sprint", is: "30 m sprettur" }, unit: "s", higherIsBetter: false, trialCvPct: null, floorPct: 1.5 },
  nordbord_mean: { label: { en: "hamstring strength", is: "aftanlærisstyrkur" }, unit: "N", higherIsBetter: true, trialCvPct: null, floorPct: 6 },
  forceframe_add_mean: { label: { en: "groin strength", is: "nárastyrkur" }, unit: "N", higherIsBetter: true, trialCvPct: null, floorPct: 6 },
};

export const PROVISIONAL_TE_FACTOR = 1.5;
export const MIN_REPEAT_PAIRS = 10;
export const REPEAT_PAIR_MAX_DAYS = 14;

/** Day-to-day typical error as CV% from repeat pairs (score1, score2 of the same player ≤ 14 d apart):
 *  TE = SD(differences in %) / √2 (Hopkins 2000). Null under MIN_REPEAT_PAIRS. */
export function teFromPairs(pairs: Array<[number, number]>): number | null {
  const d = pairs.filter(([a, b]) => a > 0 && b > 0).map(([a, b]) => ((b - a) / ((a + b) / 2)) * 100);
  if (d.length < MIN_REPEAT_PAIRS) return null;
  const m = d.reduce((s, x) => s + x, 0) / d.length;
  const sd = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (d.length - 1));
  return sd / Math.SQRT2;
}

/** The TE used: measured from pairs when available, else provisional. */
export function typicalErrorPct(metric: MetricKey, pairs?: Array<[number, number]>): { te: number; source: "repeat_pairs" | "provisional" } {
  const fromPairs = pairs ? teFromPairs(pairs) : null;
  if (fromPairs != null) return { te: fromPairs, source: "repeat_pairs" };
  const def = METRICS[metric];
  return { te: Math.max((def.trialCvPct ?? 0) * PROVISIONAL_TE_FACTOR, def.floorPct), source: "provisional" };
}

export type ChangeBand = "real_better" | "likely_better" | "within_noise" | "likely_worse" | "real_worse";
export type RealChange = {
  metric: MetricKey;
  before: number; after: number;
  changePct: number;
  tePct: number; teSource: "repeat_pairs" | "provisional";
  band: ChangeBand;
  worthwhile: boolean | null;
  /** What the next test must show for the change to read "real" (in the metric's unit). */
  realAt: number;
  text: Bi;
};

const r1 = (x: number) => Math.round(x * 10) / 10;
const fmtV = (x: number, unit: string) => (unit === "s" ? x.toFixed(2) : unit === "" ? x.toFixed(2) : x >= 100 ? String(Math.round(x)) : x.toFixed(1));
const isNum = (x: number) => String(x).replace(".", ",");

export function realChange(metric: MetricKey, before: number, after: number, opts?: { pairs?: Array<[number, number]>; squadSdPct?: number | null }): RealChange {
  const def = METRICS[metric];
  const { te, source } = typicalErrorPct(metric, opts?.pairs);
  const raw = ((after - before) / before) * 100;
  const better = def.higherIsBetter ? raw : -raw; // + = better
  const abs = Math.abs(raw);
  let band: ChangeBand = "within_noise";
  if (abs >= 2 * te) band = better > 0 ? "real_better" : "real_worse";
  else if (abs >= te) band = better > 0 ? "likely_better" : "likely_worse";
  const swc = opts?.squadSdPct != null ? 0.2 * opts.squadSdPct : null;
  const worthwhile = swc == null ? null : abs >= swc && band !== "within_noise";
  const realAt = def.higherIsBetter ? before * (1 + (2 * te) / 100) : before * (1 - (2 * te) / 100);
  const ch = `${raw >= 0 ? "+" : ""}${r1(raw)}%`;
  const word: Record<ChangeBand, Bi> = {
    real_better: { en: "a real improvement", is: "raunveruleg framför" },
    likely_better: { en: "likely better", is: "líklega betra" },
    within_noise: { en: "within the test's normal noise", is: "innan eðlilegrar sveiflu prófsins" },
    likely_worse: { en: "likely worse", is: "líklega lakara" },
    real_worse: { en: "a real drop", is: "raunveruleg lækkun" },
  };
  const text: Bi = {
    en: `${def.label.en}: ${fmtV(before, def.unit)} → ${fmtV(after, def.unit)}${def.unit ? " " + def.unit : ""} (${ch}) — ${word[band].en} (noise ±${r1(te)}%).`,
    is: `${def.label.is}: ${isNum(Number(fmtV(before, def.unit)))} → ${isNum(Number(fmtV(after, def.unit)))}${def.unit ? " " + def.unit : ""} (${ch.replace(".", ",")}) — ${word[band].is} (sveifla ±${String(r1(te)).replace(".", ",")}%).`,
  };
  return { metric, before, after, changePct: r1(raw), tePct: r1(te), teSource: source, band, worthwhile, realAt, text };
}

// ─── 1. Goal outcome ───────────────────────────────────────────────────────────────────────────────────────────────

export type GoalQuality = "max_strength" | "explosive" | "acceleration" | "top_speed" | "robustness";

/** The metrics a goal is meant to move (primary) and the ones it must not drop (guard). */
export const GOAL_METRICS: Record<GoalQuality, { primary: MetricKey[]; guard: MetricKey[]; label: Bi }> = {
  max_strength: { primary: ["imtp_peak_force_rel"], guard: ["cmj_jump_height"], label: { en: "max strength", is: "hámarksstyrkur" } },
  explosive: { primary: ["cmj_rsi_mod", "dsi", "imtp_rfd_100"], guard: ["cmj_jump_height"], label: { en: "explosive", is: "sprengikraftur" } },
  acceleration: { primary: ["sprint_10m", "cmj_peak_power_rel"], guard: ["cmj_jump_height"], label: { en: "acceleration", is: "hröðun" } },
  top_speed: { primary: ["sprint_30m"], guard: ["cmj_rsi_mod"], label: { en: "top speed", is: "hámarkshraði" } },
  robustness: { primary: ["nordbord_mean", "forceframe_add_mean"], guard: ["cmj_jump_height"], label: { en: "robustness", is: "álagsþol" } },
};

/** Weeks into the goal before a retest is read as an outcome (earlier = "too early"). */
export const MIN_WEEKS_FOR_OUTCOME = 4;

export type GoalTestPoint = { metric: MetricKey; date: string; value: number };
export type GoalOutcome = {
  quality: GoalQuality;
  status: "achieved" | "partly" | "no_change" | "worse" | "too_early" | "no_retest" | "no_baseline";
  primary: RealChange[];
  guard: RealChange[];
  weeks: number | null;
  verdict: Bi;
  facts: Bi[];
  nextStep: Bi;
};

const DAY = 86_400_000;
const weeksBetween = (a: string, b: string) => Math.floor((Date.parse(b) - Date.parse(a)) / (7 * DAY));

/** Baseline = the latest test on or before the goal start (≤ 60 days before); retest = the latest test after it. */
export function goalOutcome(args: {
  quality: GoalQuality;
  startDate: string;
  today: string;
  tests: GoalTestPoint[];
  pairs?: Partial<Record<MetricKey, Array<[number, number]>>>;
  squadSdPct?: Partial<Record<MetricKey, number>>;
}): GoalOutcome {
  const g = GOAL_METRICS[args.quality];
  const pick = (m: MetricKey) => {
    const xs = args.tests.filter((t) => t.metric === m).sort((a, b) => a.date.localeCompare(b.date));
    const base = [...xs].reverse().find((t) => t.date <= args.startDate && Date.parse(args.startDate) - Date.parse(t.date) <= 60 * DAY);
    const post = [...xs].reverse().find((t) => t.date > args.startDate);
    return { base, post };
  };
  const read = (ms: MetricKey[]) => ms.map((m) => ({ m, ...pick(m) }));
  const prim = read(g.primary), guard = read(g.guard);
  const withBase = prim.filter((p) => p.base);
  const both = withBase.filter((p) => p.post);
  const lastRetest = both.map((p) => p.post!.date).sort().pop() ?? null;
  const weeks = lastRetest ? weeksBetween(args.startDate, lastRetest) : null;

  const mk = (status: GoalOutcome["status"], verdict: Bi, primary: RealChange[] = [], guardRc: RealChange[] = [], facts: Bi[] = [], nextStep?: Bi): GoalOutcome => ({
    quality: args.quality, status, primary, guard: guardRc, weeks, verdict, facts,
    nextStep: nextStep ?? { en: "Retest after 6–8 weeks of the goal.", is: "Endurprófa eftir 6–8 vikur af markmiðinu." },
  });

  if (!withBase.length) return mk("no_baseline", { en: `No baseline test for ${g.label.en} near the goal start — test now so the goal can be judged later.`, is: `Ekkert grunnpróf fyrir ${g.label.is} nálægt upphafi markmiðs — prófaðu núna svo hægt sé að meta það seinna.` });
  if (!both.length) {
    const wk = weeksBetween(args.startDate, args.today);
    return mk("no_retest", { en: `Goal running (week ${Math.max(0, wk)}); no retest yet.`, is: `Markmið í gangi (vika ${Math.max(0, wk)}); ekkert endurpróf ennþá.` }, [], [], [],
      wk >= 6 ? { en: "Due a retest now.", is: "Kominn tími á endurpróf." } : undefined);
  }
  const prc = both.map((p) => realChange(p.m, p.base!.value, p.post!.value, { pairs: args.pairs?.[p.m], squadSdPct: args.squadSdPct?.[p.m] }));
  const grc = guard.filter((p) => p.base && p.post).map((p) => realChange(p.m, p.base!.value, p.post!.value, { pairs: args.pairs?.[p.m], squadSdPct: args.squadSdPct?.[p.m] }));
  const facts = [...prc, ...grc].map((r) => r.text);
  if (weeks != null && weeks < MIN_WEEKS_FOR_OUTCOME) {
    return mk("too_early", { en: `Too early to judge (${weeks} weeks) — adaptations take 4–8 weeks.`, is: `Of snemmt að meta (${weeks} vikur) — aðlögun tekur 4–8 vikur.` }, prc, grc, facts);
  }
  const up = prc.filter((r) => r.band === "real_better" || r.band === "likely_better").length;
  const real = prc.filter((r) => r.band === "real_better").length;
  const down = prc.filter((r) => r.band === "real_worse").length;
  const guardDrop = grc.filter((r) => r.band === "real_worse");
  let status: GoalOutcome["status"];
  let verdict: Bi;
  if (down > 0 && up === 0) { status = "worse"; verdict = { en: `The goal's tests went down — check load, sleep and whether the plan was followed.`, is: `Próf markmiðsins lækkuðu — skoðaðu álag, svefn og hvort planinu var fylgt.` }; }
  else if (real >= Math.ceil(prc.length / 2)) { status = "achieved"; verdict = { en: `Goal worked: ${g.label.en} improved beyond the test's noise.`, is: `Markmiðið virkaði: ${g.label.is} batnaði umfram sveiflu prófsins.` }; }
  else if (up > 0) { status = "partly"; verdict = { en: `Partly: some of the goal's tests moved, not all beyond noise yet.`, is: `Að hluta: sum próf markmiðsins hreyfðust, ekki öll umfram sveiflu ennþá.` }; }
  else { status = "no_change"; verdict = { en: `No real change in ${g.label.en} yet.`, is: `Engin raunveruleg breyting í ${g.label.is} ennþá.` }; }
  if (guardDrop.length) facts.push({ en: `Watch: ${guardDrop.map((r) => METRICS[r.metric].label.en).join(", ")} dropped while on this goal.`, is: `Athugið: ${guardDrop.map((r) => METRICS[r.metric].label.is).join(", ")} lækkaði á meðan á markmiðinu stóð.` });
  const nextStep: Bi = status === "achieved"
    ? { en: "Keep the gain: move to maintenance (1–2 sessions/week) or pick the next weakest quality.", is: "Halda árangrinum: viðhald (1–2 æfingar/viku) eða velja næsta veikasta eiginleika." }
    : status === "partly"
      ? { en: "Continue 4 more weeks, then retest.", is: "Halda áfram í 4 vikur í viðbót og endurprófa." }
      : { en: "Review the plan with the player (adherence, load, the exercise choice) before continuing.", is: "Fara yfir planið með leikmanninum (eftirfylgni, álag, æfingaval) áður en haldið er áfram." };
  return mk(status, verdict, prc, grc, facts, nextStep);
}

// ─── 3. CMJ strategy ───────────────────────────────────────────────────────────────────────────────────────────────

export type CmjScore = {
  jumpHeightCm: number | null;
  timeToTakeoffMs: number | null;
  eccentricMs: number | null;
  concentricMs: number | null;
  concentricImpulseNs: number | null;
  peakVelocity: number | null;
  rsiMod: number | null;
};
export type Third = "low" | "mid" | "high";
export type CmjStrategy = {
  type: "efficient" | "slow_strategy" | "low_output" | "low_and_slow" | "unknown";
  heightThird: Third | null;
  speedThird: Third | null; // "high" = quick (short time to take-off)
  brakingShare: number | null; // eccentric ÷ (eccentric + concentric)
  longBraking: boolean;
  verdict: Bi;
  facts: Bi[];
  trainingFocus: Bi;
};

const third = (v: number | null, cuts: [number, number] | null, higherIsHigh = true): Third | null => {
  if (v == null || !cuts) return null;
  const t: Third = v < cuts[0] ? "low" : v > cuts[1] ? "high" : "mid";
  return higherIsHigh ? t : t === "low" ? "high" : t === "high" ? "low" : "mid";
};
const tertiles = (xs: number[]): [number, number] | null => {
  const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (s.length < 6) return null;
  const q = (p: number) => s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
  return [q(1 / 3), q(2 / 3)];
};

/** Squad cut-offs (thirds) from the latest score per player. */
export function cmjSquadCuts(squad: CmjScore[]) {
  const share = (c: CmjScore) => (c.eccentricMs != null && c.concentricMs != null && c.eccentricMs + c.concentricMs > 0 ? c.eccentricMs / (c.eccentricMs + c.concentricMs) : null);
  return {
    height: tertiles(squad.map((c) => c.jumpHeightCm ?? NaN)),
    ttt: tertiles(squad.map((c) => c.timeToTakeoffMs ?? NaN)),
    braking: tertiles(squad.map((c) => share(c) ?? NaN)),
  };
}

export function cmjStrategy(c: CmjScore, cuts: ReturnType<typeof cmjSquadCuts>): CmjStrategy {
  const heightThird = third(c.jumpHeightCm, cuts.height, true);
  const speedThird = third(c.timeToTakeoffMs, cuts.ttt, false); // short time = quick = "high"
  const brakingShare = c.eccentricMs != null && c.concentricMs != null && c.eccentricMs + c.concentricMs > 0 ? Math.round((c.eccentricMs / (c.eccentricMs + c.concentricMs)) * 100) / 100 : null;
  const longBraking = brakingShare != null && cuts.braking != null && brakingShare > cuts.braking[1];
  const facts: Bi[] = [];
  if (c.jumpHeightCm != null) facts.push({ en: `Jump height ${c.jumpHeightCm.toFixed(1)} cm (${heightThird ?? "?"} third of the squad).`, is: `Stökkhæð ${c.jumpHeightCm.toFixed(1).replace(".", ",")} cm (${heightThird === "high" ? "efsti" : heightThird === "low" ? "neðsti" : "mið"}þriðjungur hópsins).` });
  if (c.timeToTakeoffMs != null) facts.push({ en: `Time to take-off ${Math.round(c.timeToTakeoffMs)} ms (${speedThird === "high" ? "quick" : speedThird === "low" ? "slow" : "average"} for the squad).`, is: `Tími að flugtaki ${Math.round(c.timeToTakeoffMs)} ms (${speedThird === "high" ? "snöggur" : speedThird === "low" ? "hægur" : "meðal"} m.v. hópinn).` });
  if (longBraking && brakingShare != null) facts.push({ en: `Long braking phase: ${Math.round(brakingShare * 100)}% of the jump is spent slowing down.`, is: `Langur bremsufasi: ${Math.round(brakingShare * 100)}% af stökkinu fer í að hægja á sér.` });

  let type: CmjStrategy["type"] = "unknown";
  if (heightThird && speedThird) {
    const low = heightThird === "low", slow = speedThird === "low";
    type = low && slow ? "low_and_slow" : slow ? "slow_strategy" : low ? "low_output" : "efficient";
  }
  const V: Record<CmjStrategy["type"], { v: Bi; f: Bi }> = {
    efficient: { v: { en: "Efficient jumper: gets height without a slow countermovement.", is: "Skilvirkur stökkvari: nær hæð án hægrar niðurhreyfingar." }, f: { en: "Keep: maintain strength and reactive work.", is: "Halda: viðhald á styrk og viðbragðsæfingum." } },
    slow_strategy: { v: { en: "Jumps high but slowly: the height comes from a long countermovement, not from speed.", is: "Stekkur hátt en hægt: hæðin kemur úr langri niðurhreyfingu, ekki hraða." }, f: { en: "Focus: quicker stretch-shortening — drop jumps, pogo, short-contact plyometrics; ballistic lifts light and fast.", is: "Áhersla: snarari teygju-styttingu — fallhopp, pogo, stuttar snertingar; ballistískar lyftur léttar og hraðar." } },
    low_output: { v: { en: "Quick but not high: the movement is fast, the push-off lacks force.", is: "Snöggur en ekki hár: hreyfingin er hröð en uppspyrnuna vantar kraft." }, f: { en: "Focus: more force — heavy strength (squat/trap bar 3–5 reps) and loaded jumps.", is: "Áhersla: meiri kraftur — þung styrktarþjálfun (hnébeygja/trap bar 3–5 endurt.) og stökk með þyngd." } },
    low_and_slow: { v: { en: "Low and slow: both force and speed limit the jump.", is: "Lágt og hægt: bæði kraftur og hraði takmarka stökkið." }, f: { en: "Focus: build strength first (4–6 weeks), then add reactive work.", is: "Áhersla: byggja styrk fyrst (4–6 vikur), bæta svo við viðbragðsæfingum." } },
    unknown: { v: { en: "Not enough phase data from this test to read the jump strategy.", is: "Ekki nóg fasagögn úr þessu prófi til að lesa stökkstílinn." }, f: { en: "Retest with the full CMJ export.", is: "Endurprófa með fullum CMJ-útflutningi." } },
  };
  let focus = V[type].f;
  if (longBraking && (type === "slow_strategy" || type === "low_and_slow")) {
    focus = { en: `${focus.en} Long braking: add eccentric strength (slow-lowering squats, drop landings).`, is: `${focus.is} Langur bremsufasi: bæta við eccentrískum styrk (hægar niðurferðir, fallendingar).` };
  }
  return { type, heightThird, speedThird, brakingShare, longBraking, verdict: V[type].v, facts, trainingFocus: focus };
}
