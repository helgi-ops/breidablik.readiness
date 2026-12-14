/**
 * Athlete profile — the physical axis of Total Player Analysis.
 *
 * Pure, IO-free. Given each squad player's summarised per-quality signal (already
 * reduced from the source tables by the API loader), it ranks the target player
 * into a POSITION-GROUP percentile (falling back to the whole squad when the
 * position pool is too small) and assigns a transparent verdict
 * (strength / neutral / weakness) plus a confidence and a development trend.
 *
 * "Rules decide, AI explains" (manifesto): every number here is rule-based and
 * carries its source + date; the AI layer only phrases them. This is a
 * PERFORMANCE read — it never touches the readiness colour, the load decision, or
 * the medical/injury view. Asymmetry is surfaced as a robustness quality, NOT an
 * injury prediction (the medical read stays in RTP/readiness).
 *
 * The engine takes ALREADY-SUMMARISED values (one headline number per quality per
 * player) so the GPS/VALD/VBT reduction rules stay in their own modules; here we
 * only distribute, rank, and label. Keeps it deterministic and unit-testable.
 */

import { positionGroup } from "@/lib/micropulse/positionStyle";

// ── Quality catalogue ──────────────────────────────────────────────────────
// One headline metric per quality → one radar axis. `higherIsBetter=false` means
// a lower raw value is the better athlete outcome (asymmetry), so its percentile
// and trend are inverted to always read "higher percentile = better".

export type QualityId =
  | "speed"
  | "acceleration"
  | "deceleration"
  | "reactive_power"
  | "max_strength"
  | "vbt_power"
  | "change_of_direction"
  | "work_capacity"
  | "mechanical_power"
  | "peak_demands"
  | "aerobic_endurance"
  | "anaerobic_reserve"
  | "robustness"
  // Analysis-only qualities (2026-11-30): shown on Total Player Analysis, never steer a training plan.
  | "hamstring_strength"
  | "adductor_strength"
  | "match_durability"
  | "sprint_10m"
  | "cod_505"
  | "cod_deficit";

/** Qualities that only appear in the analysis (radar, table, PDF). They are left out of
 *  `strengths` / `weaknesses`, so plans, build-up, Game-Plan Fit and goal plans read exactly
 *  what they read before (user's choice 2026-11-30: "Bara í greiningunni"). */
export type ProfileOnlyQualityId = "hamstring_strength" | "adductor_strength" | "match_durability" | "sprint_10m" | "cod_505" | "cod_deficit";
/** The qualities that steer plans (the original 13). */
export type PlanQualityId = Exclude<QualityId, ProfileOnlyQualityId>;

export type QualityDef = {
  id: QualityId;
  en: string;
  is: string;
  higherIsBetter: boolean;
  /** short plain-language note (behind a tooltip in the UI) */
  noteEn: string;
  noteIs: string;
  /** shown in the analysis only — never a plan weakness/strength */
  profileOnly?: true;
};

export const QUALITIES: QualityDef[] = [
  { id: "speed", en: "Speed", is: "Hraði", higherIsBetter: true,
    noteEn: "Top running speed reached in games.", noteIs: "Hámarkshraði í leikjum." },
  { id: "acceleration", en: "Accelerations in games", is: "Hraðanir í leikjum", higherIsBetter: true,
    noteEn: "How often he accelerates hard in games (GPS, per 90). The 10 m sprint test is his acceleration capacity.", noteIs: "Hversu oft hann hraðar sér kröftuglega í leikjum (GPS, á 90 mín). 10 m sprettprófið er hröðunargetan." },
  { id: "deceleration", en: "Deceleration", is: "Hemlun", higherIsBetter: true,
    noteEn: "Braking — a high-cost, protective quality.", noteIs: "Hemlun — kostnaðarsöm, verndandi geta." },
  { id: "reactive_power", en: "Reactive power", is: "Viðbragðskraftur", higherIsBetter: true,
    noteEn: "Jump / stretch-shortening power (force plates).", noteIs: "Stökk-/teygju-kraftur (kraftplötur)." },
  { id: "max_strength", en: "Max strength", is: "Hámarkskraftur", higherIsBetter: true,
    noteEn: "Peak force he can produce, per kg of body mass (IMTP, VALD's own N/kg).", noteIs: "Hámarkskraftur á hvert kíló líkamsþyngdar (IMTP, N/kg frá VALD)." },
  { id: "vbt_power", en: "Power output", is: "Aflframleiðsla", higherIsBetter: true,
    noteEn: "Bar power / velocity in the gym (VBT).", noteIs: "Stangar-afl/hraði í ræktinni (VBT)." },
  { id: "change_of_direction", en: "Changes of direction in games", is: "Stefnubreytingar í leikjum", higherIsBetter: true,
    noteEn: "Cutting / turning volume in games (GPS, per 90). The 505 test is his change-of-direction capacity.", noteIs: "Stefnubreytingar og snúningar í leikjum (GPS, á 90 mín). 505-prófið er stefnubreytingagetan." },
  { id: "work_capacity", en: "Running output in games", is: "Hlaupaafköst í leikjum", higherIsBetter: true,
    noteEn: "High-speed running he does in games (GPS). Role, tactics and score drive this, so it is not a fitness test — fitness is judged by MAS / sprint tests (Bok et al. 2026).", noteIs: "Háhraðahlaup hans í leikjum (GPS). Hlutverk, leikskipulag og staða leiksins ráða þessu, svo þetta er ekki þolpróf — formið er metið með MAS- og sprettprófum (Bok o.fl. 2026)." },
  { id: "mechanical_power", en: "Mechanical power", is: "Vélrænt afl", higherIsBetter: true,
    noteEn: "Density of high-cost actions — cuts, hard accelerations and decelerations per minute (IMA). The mechanical cost of the game, beyond distance and speed.", noteIs: "Þéttleiki hákostnaðar-aðgerða — skurðir, snörp hröðun og hemlun á mínútu (IMA). Vélrænn kostnaður leiksins, umfram vegalengd og hraða." },
  { id: "peak_demands", en: "Peak demands", is: "Hámarkskrafa", higherIsBetter: true,
    noteEn: "How intense his most demanding sessions are (PlayerLoad/min, peak metabolic power, high-speed rate). A peak-intensity fingerprint, not a true rolling peak period.", noteIs: "Hversu ákafar hans krefjandi lotur eru (PlayerLoad/mín, hámarks efnaskiptaafl, háhraðahlaup). Hámarks-ákefðar fingrafar, ekki raunverulegt rúllandi hámarkstímabil." },
  { id: "aerobic_endurance", en: "Aerobic endurance", is: "Loftháð þol", higherIsBetter: true,
    noteEn: "Critical Speed from his GPS power curve — the sustainable distance-rate, the asymptote of the mean-maximal 1/3/5-min windows. A squad-comparable conditioning read; the track-test CS (higher precision) is on the Conditioning page.", noteIs: "Critical Speed úr GPS power-ferlinum — sjálfbæri vegalengdar-hraðinn, hornréttan á mean-maximal 1/3/5-mín gluggum. Samanburðarhæfur þol-lestur; nákvæmara hlaupapróf-CS er á Þrek-síðunni." },
  { id: "anaerobic_reserve", en: "Anaerobic reserve (D′)", is: "Loftfælinn forði (D′)", higherIsBetter: true,
    noteEn: "D′ from the GPS power curve — the finite distance he covers ABOVE Critical Speed before he must slow. His sprint 'tank': it empties in efforts and refills below CS.", noteIs: "D′ úr GPS power-ferlinum — endanleg vegalengd YFIR Critical Speed áður en hann verður að hægja. Sprett-„tankurinn“: tæmist í átökum, fyllist undir CS." },
  { id: "robustness", en: "Robustness (symmetry)", is: "Samhverfa", higherIsBetter: false,
    noteEn: "Left-right balance on force plates — a performance/robustness read, not an injury flag.", noteIs: "Vinstri-hægri jafnvægi á kraftplötum — frammistöðu-/styrkleikamerki, ekki meiðslamerki." },
  { id: "hamstring_strength", en: "Hamstring strength", is: "Aftanlærisstyrkur", higherIsBetter: true, profileOnly: true,
    noteEn: "Eccentric hamstring force on the NordBord — mean of left and right on his latest test day.", noteIs: "Eccentrískur aftanlæriskraftur á NordBord — meðaltal vinstri og hægri á nýjasta prófdegi." },
  { id: "adductor_strength", en: "Groin strength", is: "Nárastyrkur", higherIsBetter: true, profileOnly: true,
    noteEn: "Hip adduction squeeze on the ForceFrame (inner pads) — mean of left and right on his latest test day.", noteIs: "Aðfærsla í mjöðm á ForceFrame (innri púðar) — meðaltal vinstri og hægri á nýjasta prófdegi." },
  { id: "match_durability", en: "Second-half intensity", is: "Ákefð í seinni hálfleik", higherIsBetter: true, profileOnly: true,
    noteEn: "Change in high-intensity actions per minute, second half vs first half, averaged over his matches (needs 3). Closer to zero = steadier. Score, subs and tactics shape the second half, so this is context, not a fitness verdict (Bok et al. 2026).", noteIs: "Breyting á háákefðaraðgerðum á mínútu, seinni hálfleikur á móti fyrri, meðaltal yfir leikina hans (þarf 3). Nær núlli = jafnari. Staða leiksins, skiptingar og leikskipulag móta seinni hálfleikinn, svo þetta er samhengi, ekki dómur um form (Bok o.fl. 2026)." },
  { id: "sprint_10m", en: "10 m sprint", is: "10 m sprettur", higherIsBetter: false, profileOnly: true,
    noteEn: "10 m sprint time from a standing start (team test day or assessment upload, newest wins). Lower = faster.", noteIs: "10 m spretttími úr kyrrstöðu (prófdagur liðsins eða innsent mat, nýjasta gildir). Lægra = hraðari." },
  { id: "cod_505", en: "505 change of direction", is: "Stefnubreytingapróf (505)", higherIsBetter: false, profileOnly: true,
    noteEn: "505 time, mean of the left and right turn on his newest test day with both. Lower = quicker to turn.", noteIs: "505-tími, meðaltal vinstri og hægri snúnings á nýjasta prófdegi með báðum. Lægra = snarari í snúningi." },
  { id: "cod_deficit", en: "Time lost turning", is: "Tími sem tapast í snúningi", higherIsBetter: false, profileOnly: true,
    noteEn: "COD deficit (Nimphius 2016): 505 time (mean of both sides) minus his 10 m sprint time, both from the same test day. The turn on its own, without his straight-line speed. Lower = turns better.", noteIs: "COD deficit (Nimphius 2016): 505-tími (meðaltal beggja hliða) mínus 10 m spretttími, báðir af sama prófdegi. Snúningurinn einn og sér, án beina hraðans. Lægra = snýr betur." },
];

export const isPlanQuality = (id: QualityId): id is PlanQualityId => !QUALITIES.find((q) => q.id === id)?.profileOnly;

export const QUALITY_BY_ID: Record<QualityId, QualityDef> =
  Object.fromEntries(QUALITIES.map((q) => [q.id, q])) as Record<QualityId, QualityDef>;

// ── Thresholds (transparent constants) ─────────────────────────────────────
export const STRENGTH_PCTL = 70;   // ≥ this position-percentile → strength
export const WEAKNESS_PCTL = 30;   // ≤ this → weakness
export const MIN_POSITION_POOL = 4; // fewer same-position peers → rank vs the whole squad
export const TREND_DEADBAND = 0.05; // ±5% relative change before a trend is called
export const MIN_TREND_POINTS = 3;

// ── Inputs ─────────────────────────────────────────────────────────────────
export type MetricSample = {
  value: number | null;
  unit: string;
  /** provenance label shown to the coach, e.g. "GPS", "ForceDecks", "IMTP", "GymAware". */
  source: string;
  /** ISO date of the value (latest contributing session/test), or null. */
  date: string | null;
  /** how many sessions/trials the value was reduced from (drives confidence). */
  sampleSize?: number;
  /** optional dated series (oldest→newest) for the development trend. */
  series?: Array<{ date: string; value: number }>;
};

export type AthleteSignalSet = Partial<Record<QualityId, MetricSample>>;

export type SquadAthletePlayer = {
  playerId: string;
  name?: string;
  position: string | null;
  signals: AthleteSignalSet;
};

export type SquadAthleteInput = {
  players: SquadAthletePlayer[];
  sport?: string | null;
};

// ── Outputs ────────────────────────────────────────────────────────────────
export type QualityVerdict = "strength" | "neutral" | "weakness" | "no_data";
export type Confidence = "high" | "moderate" | "low";
export type Trend = "rising" | "stable" | "falling" | null;

export type QualityRead = {
  id: QualityId;
  value: number | null;
  unit: string;
  source: string | null;
  date: string | null;
  sampleSize: number | null;
  positionPercentile: number | null; // primary percentile (position pool, or squad on fallback)
  squadPercentile: number | null;
  benchmark: "position" | "squad" | null; // which pool the primary percentile used
  poolSize: number;
  verdict: QualityVerdict;
  confidence: Confidence;
  trend: Trend;
};

export type PlanQualityRead = QualityRead & { id: PlanQualityId };

export type AthleteProfile = {
  playerId: string;
  position: string | null;
  positionGroup: string | null;
  qualities: QualityRead[];
  /** plan qualities only: verdict==strength, best-percentile first (what plans/fit read) */
  strengths: PlanQualityRead[];
  /** plan qualities only: verdict==weakness, worst-percentile first (what plans/fit read) */
  weaknesses: PlanQualityRead[];
  /** every quality incl. analysis-only ones — the Total Player Analysis read. Always set by
   *  buildAthleteProfile; optional so a hand-built profile falls back to strengths/weaknesses. */
  allStrengths?: QualityRead[];
  allWeaknesses?: QualityRead[];
  coverage: {
    sources: string[];          // distinct provenance labels this player has
    qualitiesWithData: number;  // plan qualities with a non-null value
    totalQualities: number;     // plan qualities
    ratio: number;              // qualitiesWithData / totalQualities
    /** every quality incl. analysis-only ones (what the analysis page counts) */
    all?: { withData: number; total: number };
  };
};

// ── Helpers ────────────────────────────────────────────────────────────────
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * Percentile of `target` within `pool` (both already oriented so higher raw is
 * better; caller inverts for lowerIsBetter). Ties share the midpoint. 0–100.
 */
function percentile(target: number, pool: number[]): number | null {
  const vals = pool.filter(isNum);
  if (vals.length <= 1) return null; // no distribution to rank against
  let below = 0, equal = 0;
  for (const v of vals) {
    if (v < target) below += 1;
    else if (v === target) equal += 1;
  }
  const rank = below + 0.5 * Math.max(0, equal - 1); // exclude self from the ties
  return Math.round((rank / (vals.length - 1)) * 100);
}

function trendOf(series: Array<{ date: string; value: number }> | undefined, higherIsBetter: boolean): Trend {
  if (!series || series.length < MIN_TREND_POINTS) return null;
  const pts = series.filter((p) => isNum(p.value)).slice().sort((a, b) => a.date.localeCompare(b.date));
  if (pts.length < MIN_TREND_POINTS) return null;
  const half = Math.floor(pts.length / 2);
  const early = pts.slice(0, half);
  const late = pts.slice(pts.length - half);
  const mean = (a: Array<{ value: number }>) => a.reduce((s, p) => s + p.value, 0) / a.length;
  const e = mean(early), l = mean(late);
  if (e === 0) return null;
  const rel = (l - e) / Math.abs(e);
  let dir: Trend = Math.abs(rel) < TREND_DEADBAND ? "stable" : rel > 0 ? "rising" : "falling";
  if (!higherIsBetter && dir !== "stable") dir = dir === "rising" ? "falling" : "rising"; // orient to improvement
  return dir;
}

function confidenceOf(sampleSize: number | undefined, poolSize: number, benchmark: "position" | "squad"): Confidence {
  const n = sampleSize ?? 0;
  if (n < 2 || poolSize < MIN_POSITION_POOL) return "low";
  if (n >= 5 && poolSize >= 8 && benchmark === "position") return "high";
  return "moderate";
}

function verdictOf(pctl: number | null): QualityVerdict {
  if (pctl == null) return "neutral";
  if (pctl >= STRENGTH_PCTL) return "strength";
  if (pctl <= WEAKNESS_PCTL) return "weakness";
  return "neutral";
}

// ── Engine ─────────────────────────────────────────────────────────────────
/** Build the athlete profile for `playerId` from the squad's summarised signals. */
export function buildAthleteProfile(input: SquadAthleteInput, playerId: string): AthleteProfile | null {
  const target = input.players.find((p) => p.playerId === playerId);
  if (!target) return null;
  const sport = input.sport ?? null;
  const grp = target.position ? positionGroup(target.position, sport) : null;

  const qualities: QualityRead[] = QUALITIES.map((q) => {
    const mine = target.signals[q.id];
    const value = mine && isNum(mine.value) ? mine.value : null;

    // Assemble the two ranking pools (values only, oriented higher=better).
    const orient = (v: number) => (q.higherIsBetter ? v : -v);
    const squadPool: number[] = [];
    const positionPool: number[] = [];
    for (const p of input.players) {
      const s = p.signals[q.id];
      if (!s || !isNum(s.value)) continue;
      squadPool.push(orient(s.value));
      if (grp && p.position && positionGroup(p.position, sport) === grp) positionPool.push(orient(s.value));
    }

    let positionPercentile: number | null = null;
    let squadPercentile: number | null = null;
    let benchmark: "position" | "squad" | null = null;
    let poolSize = 0;

    if (value != null) {
      const ov = orient(value);
      squadPercentile = percentile(ov, squadPool);
      const posPctl = positionPool.length >= MIN_POSITION_POOL ? percentile(ov, positionPool) : null;
      if (posPctl != null) { positionPercentile = posPctl; benchmark = "position"; poolSize = positionPool.length; }
      else if (squadPercentile != null) { positionPercentile = squadPercentile; benchmark = "squad"; poolSize = squadPool.length; }
    }

    const primaryPctl = value == null ? null : positionPercentile;
    return {
      id: q.id,
      value,
      unit: mine?.unit ?? "",
      source: value != null ? (mine?.source ?? null) : null,
      date: value != null ? (mine?.date ?? null) : null,
      sampleSize: value != null ? (mine?.sampleSize ?? null) : null,
      positionPercentile,
      squadPercentile,
      benchmark,
      poolSize,
      verdict: value == null ? "no_data" : verdictOf(primaryPctl),
      confidence: value == null ? "low" : confidenceOf(mine?.sampleSize, poolSize, benchmark ?? "squad"),
      trend: value == null ? null : trendOf(mine?.series, q.higherIsBetter),
    } satisfies QualityRead;
  });

  const withData = qualities.filter((r) => r.value != null);
  const sources = Array.from(new Set(withData.map((r) => r.source).filter((s): s is string => !!s)));
  const allStrengths = withData
    .filter((r) => r.verdict === "strength")
    .sort((a, b) => (b.positionPercentile ?? 0) - (a.positionPercentile ?? 0));
  const allWeaknesses = withData
    .filter((r) => r.verdict === "weakness")
    .sort((a, b) => (a.positionPercentile ?? 100) - (b.positionPercentile ?? 100));
  const planOnly = (rs: QualityRead[]) => rs.filter((r): r is PlanQualityRead => isPlanQuality(r.id));
  const planTotal = QUALITIES.filter((q) => !q.profileOnly).length;
  const planWithData = planOnly(withData).length;

  return {
    playerId,
    position: target.position,
    positionGroup: grp,
    qualities,
    strengths: planOnly(allStrengths),
    weaknesses: planOnly(allWeaknesses),
    allStrengths,
    allWeaknesses,
    coverage: {
      sources,
      qualitiesWithData: planWithData,
      totalQualities: planTotal,
      ratio: planWithData / planTotal,
      all: { withData: withData.length, total: QUALITIES.length },
    },
  };
}
