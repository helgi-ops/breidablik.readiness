/**
 * The VALD Assessment page's jump-fatigue line (2026-12-06). Reads the player's latest VALD daily snapshot — the
 * same CMJ read the Today dashboard's CMJ tab shows (jump height vs his recent baseline, RSI-modified, and the
 * CV-gated phase metrics: contraction time, FT:CT, impulse … each only "real" past its own measurement noise —
 * Gathercole 2015; Marques & Buchheit 2026; Cormack, Newton & McGuigan 2008; Claudino 2017). Pure; nothing is
 * re-classified here — the flag and the gate live in snapshot.ts. A signal beside the readiness colour, never the
 * colour. A test older than the CMJ window reads as "too old", whatever the snapshot said on its day.
 */
import { CMJ_BASELINE_RULE, VALD_FLAG_WINDOW_DAYS } from "@/lib/micropulse/vald/flagFreshness";

export type CmjSnapshotInput = {
  neuromuscularFlag: string | null;
  latestCmjAt: string | null;
  /** `explanation->cmj` of vald_daily_player_snapshot. */
  cmj: Record<string, unknown> | null;
} | null;

export type CmjFatigueMetric = { key: string; label: string; deltaPct: number | null; status: string; thresholdPct: number | null };

export type CmjFatigueRead = {
  tone: "none" | "stale" | "ok" | "watch" | "down" | "no_baseline";
  verdict: string;
  facts: string[];
  metrics: CmjFatigueMetric[];
  latestDate: string | null;
  /** This jump's own values (shown even before there is a usual to compare with). */
  values: { jumpCm: number | null; ctMs: number | null; rsiMod: number | null };
  /** The snapshot's baseline status: ready | too_few | gap | no_prior (null when unknown). */
  baselineStatus: string | null;
};

const NO_VALUES = { jumpCm: null, ctMs: null, rsiMod: null };
/** What sets "his usual" (CMJ_BASELINE_RULE), in words. */
export const CMJ_USUAL_RULE_TEXT = `His usual is set from ${CMJ_BASELINE_RULE.minTests} earlier jumps within ${CMJ_BASELINE_RULE.windowDays} days, the last no more than ${CMJ_BASELINE_RULE.maxGapDays} days before; the fatigue read starts then.`;

export const CMJ_FATIGUE_CITATION = "Gathercole 2015 · Marques & Buchheit 2026 · Cormack, Newton & McGuigan 2008 · Claudino 2017";

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const pct = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}%`;

/** Plain names for the phase metrics (the snapshot's labels are clauses, not names). */
const METRIC_NAME: Record<string, string> = {
  timeToTakeoff: "Contraction time",
  ftCtRatio: "FT:CT (flight ÷ contraction time)",
  rsiMod: "RSI-modified",
  jumpHeight: "Jump height",
  peakPower: "Peak power",
  peakForce: "Peak force",
  concentricImpulse: "Concentric impulse",
  eccentricDuration: "Eccentric duration",
  concentricDuration: "Concentric duration",
  meanRFD: "RFD",
  fvAuc: "Force–velocity area",
  meanEccConPower: "Mean power",
};
// Contraction time and RSI first — the two the coach asks about.
const ORDER = ["timeToTakeoff", "rsiMod", "ftCtRatio", "jumpHeight"];

/** `lastCmjDate`: the newest CMJ the page knows of (the snapshot only looks back over its baseline window, so an
 *  old jump shows there as "missing" — it is still a jump, just too old to read). */
export function buildCmjFatigueRead(snap: CmjSnapshotInput, today: string, lastCmjDate: string | null = null): CmjFatigueRead {
  const latestDate = snap?.latestCmjAt ? snap.latestCmjAt.slice(0, 10) : lastCmjDate ? lastCmjDate.slice(0, 10) : null;
  if (!latestDate) {
    return {
      tone: "none",
      verdict: "No jump test on record — no fatigue check yet",
      facts: ["A 30-second ForceDecks CMJ (e.g. on MD+1) lights up this check: jump height, contraction time and RSI against his own usual."],
      metrics: [],
      latestDate: null,
      values: NO_VALUES,
      baselineStatus: null,
    };
  }
  const ageDays = Math.floor((new Date(`${today}T12:00:00Z`).getTime() - new Date(`${latestDate}T12:00:00Z`).getTime()) / 86_400_000);
  if (ageDays > VALD_FLAG_WINDOW_DAYS.cmjDays) {
    return {
      tone: "stale",
      verdict: "No recent jump test — fatigue can't be read today",
      facts: [
        `Last CMJ ${latestDate} (${ageDays < 60 ? `${ageDays} days` : `${Math.round(ageDays / 30.44)} months`} ago); the check needs one within ${VALD_FLAG_WINDOW_DAYS.cmjDays} days.`,
        "A 30-second ForceDecks CMJ (e.g. on MD+1) compares jump height, contraction time and RSI with his own usual.",
      ],
      metrics: [],
      latestDate,
      values: NO_VALUES,
      baselineStatus: null,
    };
  }

  if (!snap?.latestCmjAt) {
    return {
      tone: "no_baseline",
      verdict: "Jump tested, but the fatigue read isn't ready yet",
      facts: [`Last CMJ ${latestDate}; the read appears after the next VALD sync.`],
      metrics: [],
      latestDate,
      values: NO_VALUES,
      baselineStatus: null,
    };
  }
  const cmj = snap.cmj ?? {};
  const base = num(cmj.baseline);
  const latest = num(cmj.latest);
  const drop = num(cmj.delta_percent);
  const ret = obj(obj(cmj.return_read)?.message);
  const rsi = obj(cmj.rsi_mod);
  const phase = obj(cmj.phase);
  const worst = obj(phase?.worst_real);
  const flag = snap.neuromuscularFlag;
  const baselineStatus = typeof cmj.baseline_status === "string" ? cmj.baseline_status : null;
  const ctRaw = (Array.isArray(phase?.metrics) ? (phase!.metrics as unknown[]) : []).map((m) => obj(m)).find((m) => m?.metric === "timeToTakeoff");
  const values = { jumpCm: latest, ctMs: num(ctRaw?.latest), rsiMod: num(rsi?.latest) };

  const metrics: CmjFatigueMetric[] = (Array.isArray(phase?.metrics) ? (phase!.metrics as unknown[]) : [])
    .map((m) => obj(m))
    .filter((m): m is Record<string, unknown> => !!m && typeof m.metric === "string")
    .map((m) => ({
      key: String(m.metric),
      label: METRIC_NAME[String(m.metric)] ?? String(m.metric),
      deltaPct: num(m.delta_percent),
      status: String(m.status ?? ""),
      thresholdPct: num(m.threshold_percent),
    }))
    .sort((a, b) => {
      const ia = ORDER.indexOf(a.key), ib = ORDER.indexOf(b.key);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });

  let tone: CmjFatigueRead["tone"];
  let verdict: string;
  if (ret && typeof ret.en === "string" && ret.en) {
    tone = "no_baseline";
    verdict = ret.en;
  } else if (drop == null) {
    tone = "no_baseline";
    verdict = baselineStatus === "no_prior"
      ? "First jump on record — no usual to compare with yet, so no fatigue read"
      : baselineStatus === "gap"
        ? `First jump after more than ${CMJ_BASELINE_RULE.maxGapDays} days — his usual is being set again`
        : "Too few jumps yet to set his usual — no fatigue read yet";
  } else if (flag === "red") {
    tone = "down";
    verdict = `Jump well below his usual (${pct(drop)}) — signs of neuromuscular fatigue`;
  } else if (flag === "yellow") {
    tone = "watch";
    verdict = `Jump a little below his usual (${pct(drop)}) — worth watching`;
  } else {
    tone = "ok";
    verdict = "Jump in his usual range — no sign of neuromuscular fatigue";
  }

  const facts: string[] = [];
  if (tone === "no_baseline" && drop == null) {
    const v = [
      values.jumpCm != null ? `Jump height ${values.jumpCm.toFixed(1)} cm` : null,
      values.ctMs != null ? `contraction time ${Math.round(values.ctMs)} ms` : null,
      values.rsiMod != null ? `RSI-modified ${values.rsiMod.toFixed(2)}` : null,
    ].filter(Boolean);
    if (v.length) facts.push(`${v.join(" · ")} · ${latestDate}`);
    facts.push(CMJ_USUAL_RULE_TEXT);
    return { tone, verdict, facts, metrics, latestDate, values, baselineStatus };
  }
  if (latest != null && base != null) facts.push(`Jump height ${latest.toFixed(1)} cm vs his usual ${base.toFixed(1)} cm${drop != null ? ` (${pct(drop)})` : ""} · ${latestDate}`);
  const ct = metrics.find((m) => m.key === "timeToTakeoff");
  const rsiDelta = num(rsi?.delta_percent);
  const rsiLatest = num(rsi?.latest);
  const timing: string[] = [];
  if (ct?.deltaPct != null) timing.push(`contraction time ${pct(ct.deltaPct)}${ct.status === "real" ? " (real change)" : ct.status === "worth-watching" ? " (watch)" : ""}`);
  if (rsiLatest != null) timing.push(`RSI-modified ${rsiLatest.toFixed(2)}${rsiDelta != null ? ` (${pct(rsiDelta)})` : ""}`);
  if (timing.length) facts.push(`${timing.join(" · ")} vs his usual`);
  else facts.push("Contraction time and RSI-modified are not in this jump's export");
  if (worst) {
    const w = obj(worst.label);
    facts.push(`How the jump was produced: ${typeof w?.en === "string" ? w.en : "a phase metric moved beyond its measurement noise"}`);
  } else if (phase?.available === true) {
    facts.push("How the jump was produced (contraction time, FT:CT, impulse): no change beyond measurement noise");
  }

  return { tone, verdict, facts: facts.slice(0, 3), metrics, latestDate, values, baselineStatus };
}
