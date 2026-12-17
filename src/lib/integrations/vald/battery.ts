/**
 * VALD ForceDecks RTP battery — test-type recognition + generic result extractor.
 *
 * The CMJ pipeline has a dedicated typed table (vald_forcedecks_results). The
 * rest of the battery (IMTP, Drop Jump, Single-Leg Drop Jump, Single-Leg Iso
 * Squat, …) is captured in long form (vald_test_metrics) directly from VALD's
 * own `trials[].results[]` — each result carries `{ value, limb, definition:
 * { result, unit } }`. We store every code VALD sends (verified live: an IMTP
 * returns 46 codes incl. PEAK_VERTICAL_FORCE, FORCE_AT_50/100/150/200MS,
 * RFD_AT_*, ISO_BM_REL_FORCE_*), so nothing is guessed and new codes need no
 * schema change.
 *
 * Pure / serialisable.
 */

/** Canonical battery test-type codes we recognise (CMJ handled separately). */
export type BatteryTestType =
  | "IMTP" | "DJ" | "SLDJ" | "SLISOSQT" | "ISOSQT" | "SJ" | "HJ" | "LAH" | "SLJ" | "CMRJ" | "OTHER";

/** Map VALD's free-text testType to a canonical code. CMJ returns null (its own table). */
export function classifyBatteryTestType(testType: string | null | undefined): BatteryTestType | null {
  const t = String(testType ?? "").trim().toUpperCase();
  if (!t) return null;
  // Countermovement REBOUND jump is a reactive test, not a plain CMJ — check it
  // before the CMJ family so its RSI lands in the battery, not the CMJ table.
  if (/REBOUND|CMRJ/.test(t)) return "CMRJ";
  if (/CMJ|COUNTERMOVEMENT|ABCMJ/.test(t)) return null; // CMJ family → dedicated table
  if (/IMTP|MIDTHIGH|MID_THIGH/.test(t)) return "IMTP";
  if (/SLDJ|SINGLE.?LEG.?DROP/.test(t)) return "SLDJ";
  if (/\bDJ\b|DROPJUMP|DROP_JUMP/.test(t)) return "DJ";
  if (/SLISOSQT|SL.?ISO.?SQ|SINGLE.?LEG.?ISO/.test(t)) return "SLISOSQT";
  if (/ISOSQT|ISO.?SQUAT|ISOSQUAT|\bISOT\b/.test(t)) return "ISOSQT";
  if (/SLJ|SINGLE.?LEG.?JUMP/.test(t)) return "SLJ";
  if (/\bSJ\b|SQUATJUMP|SQUAT_JUMP/.test(t)) return "SJ";
  if (/\bHJ\b|HOP/.test(t)) return "HJ";
  if (/LAH/.test(t)) return "LAH";
  return "OTHER";
}

export type ExtractedMetric = {
  trialNumber: number;
  code: string;
  limb: string; // Trial | Both | Left | Right | Asym
  value: number | null;
  unit: string | null;
};

function asRec(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/**
 * Extract every result (per trial, per limb) from a VALD test payload's
 * `trials[].results[]`. Trial order sets trial_number. Codes come from
 * `definition.result` (falls back to resultId); units from `definition.unit`.
 */
export function extractTestMetrics(payload: unknown): ExtractedMetric[] {
  const root = asRec(payload);
  const trials = Array.isArray(root?.trials) ? (root!.trials as unknown[]) : Array.isArray(payload) ? (payload as unknown[]) : [];
  const out: ExtractedMetric[] = [];
  trials.forEach((tr, idx) => {
    const trial = asRec(tr);
    const results = Array.isArray(trial?.results) ? (trial!.results as unknown[]) : [];
    for (const r of results) {
      const res = asRec(r);
      if (!res) continue;
      const def = asRec(res.definition);
      const code = (typeof def?.result === "string" && def.result.trim())
        ? def.result.trim()
        : res.resultId != null ? String(res.resultId) : null;
      if (!code) continue;
      const limb = typeof res.limb === "string" && res.limb.trim() ? res.limb.trim() : "Trial";
      const value = typeof res.value === "number" && Number.isFinite(res.value) ? res.value : null;
      const unit = typeof def?.unit === "string" ? def.unit : null;
      out.push({ trialNumber: idx, code, limb, value, unit });
    }
  });
  return out;
}

/**
 * Extract metrics from an External NordBord / ForceFrame `/tests/{id}/metrics`
 * response — a FLAT object of camelCase keys, each `{limb}{Metric}{UnitSuffix}`
 * (e.g. `leftMaxForcePerKg`, `rightMaxRFD100msNewtonsPerSecond`,
 * `outerLeftAvgImpulse200msNewtonSeconds`). We split off the limb prefix, infer
 * the unit from the suffix, and snake-upper the remainder as the metric code, so
 * every metric VALD sends is captured without a hard-coded key list. Non-limb
 * keys (athleteId, testId) are skipped. trial_number is 0 — device metrics are
 * per-test summaries, not per-trial. Pure.
 */
const DEVICE_LIMB_PREFIXES: Array<[string, string]> = [
  ["innerLeft", "InnerLeft"], ["innerRight", "InnerRight"],
  ["outerLeft", "OuterLeft"], ["outerRight", "OuterRight"],
  ["left", "Left"], ["right", "Right"],
];

function inferDeviceUnit(rest: string): { code: string; unit: string | null } {
  let body = rest;
  let unit: string | null = null;
  if (body.endsWith("NewtonsPerSecond")) { unit = "N/s"; body = body.slice(0, -"NewtonsPerSecond".length); }
  else if (body.endsWith("NewtonSeconds")) { unit = "N.s"; body = body.slice(0, -"NewtonSeconds".length); }
  else if (body.endsWith("PerKg")) { unit = "per kg"; body = body.slice(0, -"PerKg".length); }
  else if (body.endsWith("Newtons")) { unit = "N"; body = body.slice(0, -"Newtons".length); }
  else if (body.endsWith("Seconds")) { unit = "s"; body = body.slice(0, -"Seconds".length); }
  const code = body
    .replace(/([a-z])([A-Z])/g, "$1_$2")
    .replace(/([A-Za-z])([0-9])/g, "$1_$2")
    .replace(/([0-9])([A-Za-z])/g, "$1_$2")
    .toUpperCase();
  return { code, unit };
}

export function extractDeviceTestMetrics(payload: unknown): ExtractedMetric[] {
  const root = asRec(payload);
  if (!root) return [];
  const out: ExtractedMetric[] = [];
  for (const [key, raw] of Object.entries(root)) {
    if (typeof raw !== "number" || !Number.isFinite(raw)) continue;
    const match = DEVICE_LIMB_PREFIXES.find(([p]) => key.startsWith(p) && key.length > p.length && key[p.length] === key[p.length].toUpperCase());
    if (!match) continue; // athleteId / testId / non-limb keys
    const [prefix, limb] = match;
    const { code, unit } = inferDeviceUnit(key.slice(prefix.length));
    if (!code) continue;
    out.push({ trialNumber: 0, code, limb, value: raw, unit });
  }
  return out;
}

/**
 * Trial-mean of a metric for a limb, trying `codes` in order (first present
 * wins). Mirrors Claudino trial averaging. `rows` are ExtractedMetric or the
 * stored vald_test_metrics rows ({ metric_code, limb, value }).
 */
export function batteryMetricMean(
  rows: Array<{ code?: string; metric_code?: string; limb: string; value: number | null; trialNumber?: number }>,
  codes: readonly string[],
  limb = "Trial",
): number | null {
  for (const code of codes) {
    const vals = rows
      .filter((r) => (r.code ?? r.metric_code) === code && r.limb === limb && typeof r.value === "number" && Number.isFinite(r.value))
      .map((r) => r.value as number);
    if (vals.length) return vals.reduce((a, b) => a + b, 0) / vals.length;
  }
  return null;
}

/**
 * A pull per kg above this is a weighing error, not strength (2026-12-17): one test stored 2,224 N/kg because the plate
 * had no body mass for it. The highest real value on file is 39.6, so the cut sits far above any player. MicroPulse's rule.
 */
export const IMTP_MAX_NKG = 80;
export const isPlausibleNkg = (v: number | null | undefined): v is number => typeof v === "number" && v > 0 && v <= IMTP_MAX_NKG;

/**
 * IMTP trial acceptance (2026-12-04): a pull whose peak force is under 70 % of the best pull of the same test is a failed
 * / aborted trial (false start, slipped grip) and is left out of every trial mean (all metrics and limbs of that trial).
 * The 70 % is MicroPulse's rule. Comfort et al. 2019 (Strength Cond J 41(2):57–79) ask testers to repeat pulls until peak
 * forces are within 250 N, and note a percentage may suit stronger and weaker athletes better; used after the fact, 250 N
 * also threw out honest pulls (Breiðablik 4 Dec: 87–91 % of best), so the cut sits in the clear gap between failed pulls
 * (11–55 % of best on 4 Dec) and real ones (≥ 87 %).
 */
export const IMTP_TRIAL_MIN_SHARE = 0.7;
export const IMTP_TRIAL_RULE_SOURCE = "MicroPulse rule: a pull under 70 % of the test's best is a failed trial (context: Comfort 2019, trials within 250 N)";

type TrialRow = { raw_test_id?: string | null; code?: string; metric_code?: string | null; limb?: string | null; value?: number | null; trial_number?: number | null; trialNumber?: number | null };
const trialNo = (r: TrialRow) => (typeof r.trial_number === "number" ? r.trial_number : typeof r.trialNumber === "number" ? r.trialNumber : null);

/** Per test (raw_test_id, "" when absent): the trial numbers whose peak force is under 70 % of that test's best. */
export function imtpRejectedTrials(rows: readonly TrialRow[]): Map<string, Set<number>> {
  const peaks = new Map<string, Array<{ t: number; v: number }>>();
  for (const r of rows) {
    const t = trialNo(r);
    if (t == null || r.limb !== "Trial" || (r.code ?? r.metric_code) !== "PEAK_VERTICAL_FORCE" || typeof r.value !== "number" || !Number.isFinite(r.value)) continue;
    const k = String(r.raw_test_id ?? "");
    (peaks.get(k) ?? peaks.set(k, []).get(k)!).push({ t, v: r.value });
  }
  const out = new Map<string, Set<number>>();
  for (const [k, list] of peaks) {
    const best = Math.max(...list.map((x) => x.v));
    const bad = new Set(list.filter((x) => x.v < best * IMTP_TRIAL_MIN_SHARE).map((x) => x.t));
    if (bad.size) out.set(k, bad);
  }
  return out;
}

/** The IMTP rows without the rejected trials (imtpRejectedTrials). Rows with no trial number are kept. */
export function imtpAcceptedTrialRows<R extends TrialRow>(rows: R[]): R[] {
  const bad = imtpRejectedTrials(rows);
  if (!bad.size) return rows;
  return rows.filter((r) => { const t = trialNo(r); return t == null || !bad.get(String(r.raw_test_id ?? ""))?.has(t); });
}

/**
 * RTP-relevant VALD result codes. IMTP codes verified live; the jump/reactive
 * codes are the real VALD names confirmed from the CMJ vocabulary (shared with
 * DJ/SLDJ), plus aliases for the reactive-only codes that CMJ doesn't carry.
 * The extractor stores EVERY code regardless — these lists are only what the
 * report reads. A wrong alias is a one-line fix, never lost data.
 */
export const BATTERY_CODES: Record<string, string[]> = {
  // IMTP — verified live.
  imtpPeakForce: ["PEAK_VERTICAL_FORCE"],
  imtpNetPeakForce: ["NET_PEAK_VERTICAL_FORCE", "BW_NET_FORCE_PEAK"],
  imtpRelForcePeak: ["ISO_BM_REL_FORCE_PEAK", "ISO_BW_REL_FORCE_PEAK"],
  imtpForce100: ["FORCE_AT_100MS"],
  imtpForce200: ["FORCE_AT_200MS"],
  // Early explosive-strength profile (Trial limb): relative force at time bands,
  // rate of force development (0-100 / 0-200 ms), and impulse at 200 ms.
  imtpRelForce200: ["ISO_BM_REL_FORCE_200", "ISO_BW_REL_FORCE_200"],
  imtpRfd100: ["RFD_AT_100MS"],
  imtpRfd200: ["RFD_AT_200MS"],
  imtpImpulse200: ["ISO_NET_IMPULSE_200", "ISO_ABS_IMPULSE_200"],
  // Isometric squat (SLISOSQT/ISOSQT) — same peak-force family as IMTP.
  isoPeakForce: ["PEAK_VERTICAL_FORCE", "ISO_ABS_FORCE_PEAK"],
  isoRelForce: ["ISO_BM_REL_FORCE_PEAK", "ISO_BW_REL_FORCE_PEAK"],
  // Jump / reactive — real VALD names confirmed from the CMJ code set.
  jumpHeight: ["JUMP_HEIGHT", "JUMP_HEIGHT_IMP_MOM", "IMPULSE_JUMP_HEIGHT"],
  rsiMod: ["RSI_MODIFIED", "RSI_MODIFIED_IMP_MOM"],
  rsi: ["RSI", "REACTIVE_STRENGTH_INDEX"], // DJ/SLDJ reactive (flight÷contact)
  flightTime: ["FLIGHT_TIME"],
  contactTime: ["CONTACT_TIME", "GROUND_CONTACT_TIME", "TIME_TO_CONTACT"],
  activeStiffness: ["ACTIVE_STIFFNESS", "LOWER_LIMB_STIFFNESS", "LANDING_STIFFNESS", "CMJ_STIFFNESS"],
  peakLandingForceRel: ["RELATIVE_PEAK_LANDING_FORCE", "WEIGHT_RELATIVE_PEAK_LANDING_FORCE"],
  peakPowerRel: ["BODYMASS_RELATIVE_TAKEOFF_POWER", "PEAK_POWER_BM"],
};

/**
 * The PRIMARY asymmetry metric per battery test type, for a generic RTP surface.
 * `higherIsBetter` decides which limb is "stronger" for LSI framing.
 */
export const BATTERY_PRIMARY: Record<string, { label: string; codes: string[]; unit: string; higherIsBetter: boolean }> = {
  SLDJ: { label: "Reactive strength (RSI)", codes: ["RSI", "REACTIVE_STRENGTH_INDEX", "RSI_MODIFIED"], unit: "", higherIsBetter: true },
  DJ: { label: "Reactive strength (RSI)", codes: ["RSI", "REACTIVE_STRENGTH_INDEX", "RSI_MODIFIED"], unit: "", higherIsBetter: true },
  CMRJ: { label: "Reactive strength (RSI)", codes: ["RSI", "REACTIVE_STRENGTH_INDEX", "RSI_MODIFIED"], unit: "", higherIsBetter: true },
  SLISOSQT: { label: "Peak force", codes: ["PEAK_VERTICAL_FORCE", "ISO_ABS_FORCE_PEAK"], unit: "N", higherIsBetter: true },
  ISOSQT: { label: "Peak force", codes: ["PEAK_VERTICAL_FORCE", "ISO_ABS_FORCE_PEAK"], unit: "N", higherIsBetter: true },
  SLJ: { label: "Jump height", codes: ["JUMP_HEIGHT", "JUMP_HEIGHT_IMP_MOM"], unit: "cm", higherIsBetter: true },
};
