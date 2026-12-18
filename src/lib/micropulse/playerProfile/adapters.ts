/**
 * My profile: raw rows → one ProfileMetricInput per test. Pure and client-safe. Each adapter reuses the read the coach
 * side already uses for the same data (sprint reference groups, fitness bands, VALD bands, the GPS top-speed rule), so
 * the player and the coach see the same numbers and the same references.
 */
import { SPRINT_REFERENCE, SPRINT_SETUP_CAVEAT, compareToReference } from "@/lib/integrations/vald/smartspeedRead";
import { BAND_LABEL, classifyFitnessResult } from "@/lib/micropulse/load/fitnessTestBenchmarks";
import { FITNESS_TESTS, formatFitnessResult, isFitnessTestType } from "@/lib/micropulse/load/fitnessTests";
import { SWC_FIELD_PCT, SWC_MAS_PCT } from "@/lib/micropulse/load/fitnessTrend";
import { referenceTopSpeed, type SpeedDay } from "@/lib/micropulse/nearMaxExposure";
import { classifyValdMetric, POP_LABEL, type PopKey } from "@/lib/micropulse/vald/benchmarks";
import { profileDate, type ChangeMark, type ProfileMetricInput } from "./buildPlayerProfile";
import { HOW_MEASURED } from "./testCopy";

export type FitnessRow = {
  test_date: string;
  test_type: string;
  result_value: number | null;
  source: string | null;
  mas_kmh?: number | null;
  /** On a 30 m row: the 10 m split of the same run (2026-12-08). */
  split_10m_s?: number | null;
};

const fin = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isGates = (src: string | null | undefined) => (src ?? "").startsWith("vald_smartspeed");

/** Best value per day (lower or higher is better), with the source of that day's best. */
function bestPerDay<R extends { date: string; value: number }>(rows: R[], lowerIsBetter: boolean): R[] {
  const by = new Map<string, R>();
  for (const r of rows) {
    const cur = by.get(r.date);
    if (!cur || (lowerIsBetter ? r.value < cur.value : r.value > cur.value)) by.set(r.date, r);
  }
  return [...by.values()];
}

export const GATE_CHANGE: ChangeMark = {
  pct: 3,
  by: "Altmann 2019",
  source: "sprint times on timing gates usually vary by under 3% between two tests of the same player (Altmann 2019, a review of speed tests in football). A bigger change is more than test noise.",
};

// ── Sprints (10 m / 30 m) and the 505 turn ─────────────────────────────────────────────────────────────────────────

export function sprintMetrics(rows: FitnessRow[], pop: PopKey): ProfileMetricInput[] {
  const out: ProfileMetricInput[] = [];
  for (const type of ["sprint_10m", "sprint_30m"] as const) {
    const mine = rows
      .filter((r) => r.test_type === type && fin(r.result_value) && r.result_value > 0)
      .map((r) => ({ date: r.test_date.slice(0, 10), value: r.result_value as number, gates: isGates(r.source) }));
    if (!mine.length) continue;
    const days = bestPerDay(mine, true).sort((a, b) => b.date.localeCompare(a.date));
    const latest = days[0];
    const ref = SPRINT_REFERENCE[pop]?.[type] ?? null;
    const mixed = days.some((d) => d.gates) && days.some((d) => !d.gates);
    const notes = [SPRINT_SETUP_CAVEAT];
    if (mixed) notes.push("Some of your results come from the timing gates and some were entered by your coach. If the start set-up differed, compare those with care.");
    if (ref) notes.push(`The research group: ${ref.group}. ${ref.setup}.`);
    notes.push("The time is your best run on the day. Lower is faster.");
    out.push({
      copyKey: type,
      key: type,
      how: latest.gates ? HOW_MEASURED.gates : HOW_MEASURED.coach,
      unit: "s",
      decimals: 3,
      lowerIsBetter: true,
      history: days.map((d) => ({ date: d.date, value: d.value })),
      change: GATE_CHANGE,
      noiseMetric: type,
      reference: ref ? { text: `${compareToReference(latest.value, ref).replace(/^./, (c) => c.toUpperCase())}: ${ref.group}`, citation: ref.citation } : null,
      notes,
    });
  }
  // The 10–30 m stretch of the same 30 m run (2026-12-08): the day's fastest 30 m with its own 10 m split. Only
  // timed runs (a typed 30 m has no split). No reference group: none published for this stretch on its own.
  const stretch = bestPerDay(
    rows.filter((r) => r.test_type === "sprint_30m" && fin(r.result_value) && r.result_value > 0)
      .map((r) => ({ date: r.test_date.slice(0, 10), value: r.result_value as number, split: fin(r.split_10m_s) && r.split_10m_s > 0 && r.split_10m_s < (r.result_value as number) ? r.split_10m_s : null })),
    true,
  ).filter((d) => d.split != null)
    .map((d) => ({ date: d.date, value: Math.round((d.value - d.split!) * 1000) / 1000 }))
    .sort((a, b) => b.date.localeCompare(a.date));
  if (stretch.length) {
    const kmh = Math.round((20 / stretch[0].value) * 3.6 * 10) / 10;
    out.push({
      copyKey: "sprint_10_30m",
      key: "sprint_10_30m",
      how: HOW_MEASURED.gates,
      unit: "s",
      decimals: 3,
      lowerIsBetter: true,
      history: stretch,
      change: GATE_CHANGE,
      reference: null,
      notes: [
        `Timed between the 10 m gate and the 30 m gate in the same run. Your latest is about ${kmh} km/h on average over those 20 m.`,
        "From your fastest 30 m run of the day, so it can differ from your 10 m card, which shows your fastest 10 m of the day. Lower is faster.",
        SPRINT_SETUP_CAVEAT,
      ],
    });
  }
  for (const [type, side] of [["cod_505_left", "left"], ["cod_505_right", "right"]] as const) {
    const mine = rows.filter((r) => r.test_type === type && fin(r.result_value) && r.result_value > 0)
      .map((r) => ({ date: r.test_date.slice(0, 10), value: r.result_value as number }));
    if (!mine.length) continue;
    out.push({
      copyKey: "cod_505",
      key: type,
      name: `505 turn, off your ${side} foot`,
      how: HOW_MEASURED.coach,
      unit: "s",
      decimals: 2,
      lowerIsBetter: true,
      history: bestPerDay(mine, true),
      change: GATE_CHANGE,
      notes: ["Run in, turn 180° on the line and sprint 5 m back through the gate. The time is your best run on the day. Lower is faster."],
    });
  }
  return out;
}

// ── Endurance tests (and a timed top-speed test) ────────────────────────────────────────────────────────────────────

const FIELD_TYPES = new Set(["yo_yo_ir1", "yo_yo_ir2", "msft_beep"]);
const LOWER_IS_BETTER = new Set(["line_drill", "suicide_17s", "mas_tt_1000_shuttle", "mas_tt_1200_shuttle", "mas_tt_1200", "mas_tt_1400", "mas_tt_1600", "mas_tt_2000"]);
const NOT_ENDURANCE = new Set(["sprint_10m", "sprint_30m", "cod_505_left", "cod_505_right"]);

export function enduranceMetrics(rows: FitnessRow[]): ProfileMetricInput[] {
  const types = [...new Set(rows.map((r) => r.test_type))].filter((t) => isFitnessTestType(t) && !NOT_ENDURANCE.has(t));
  const out: ProfileMetricInput[] = [];
  for (const type of types) {
    if (!isFitnessTestType(type)) continue;
    const def = FITNESS_TESTS[type];
    const lower = LOWER_IS_BETTER.has(type);
    const mine = rows.filter((r) => r.test_type === type && fin(r.result_value) && r.result_value > 0)
      .map((r) => ({ date: r.test_date.slice(0, 10), value: r.result_value as number, mas: fin(r.mas_kmh) ? r.mas_kmh : null, gates: isGates(r.source) }));
    if (!mine.length) continue;
    const days = bestPerDay(mine, lower).sort((a, b) => b.date.localeCompare(a.date));
    const latest = days[0];
    const isTrial = def.run?.kind === "trial";
    const unit = isTrial ? "" : def.unit;
    const decimals = def.decimals ?? (def.unit === "km/h" || def.unit === "level" ? 1 : 0);
    const format = (v: number) => (isTrial ? `${formatFitnessResult(type, v)} min` : unit === "level" ? `level ${v.toFixed(decimals)}` : `${v.toFixed(decimals)}${unit ? ` ${unit}` : ""}`);
    const band = classifyFitnessResult(type, latest.value);
    const extraFacts: string[] = [];
    if (latest.mas != null) extraFacts.push(`Your aerobic speed from this test: ${latest.mas.toFixed(1)} km/h${def.approx ? " (an estimate)" : ""}. It sets the pace of your running sessions.`);
    const swc = FIELD_TYPES.has(type) ? SWC_FIELD_PCT : SWC_MAS_PCT;
    const topSpeed = type === "sprint_max";
    out.push({
      copyKey: topSpeed ? "sprint_max" : "endurance",
      key: type,
      name: topSpeed ? undefined : def.label.en,
      measures: topSpeed ? undefined : def.hint.en,
      how: latest.gates ? HOW_MEASURED.gates : HOW_MEASURED.coach,
      unit: isTrial ? "s" : def.unit,
      decimals,
      lowerIsBetter: lower,
      format,
      history: days.map((d) => ({ date: d.date, value: d.value })),
      change: {
        pct: swc,
        by: "MicroPulse",
        source: `MicroPulse's mark for this kind of test: ${swc}% (${swc === SWC_FIELD_PCT ? "Yo-Yo and beep tests vary more between tries" : "running-speed tests"}). It is a working mark, not a published one.`,
      },
      reference: band
        ? { text: `${BAND_LABEL[band.band].en} against bands for footballers (the target is ${band.target} ${band.unit})`, citation: shortCite(band.cite) }
        : null,
      extraFacts,
      notes: [`How the test is run: ${def.hint.en}`, `Test source: ${def.citation}.`, ...(band ? [`The bands: ${band.cite}.`] : [])],
    });
  }
  return out;
}

// ── Top speed from GPS ─────────────────────────────────────────────────────────────────────────────────────────────

export function topSpeedMetric(days: SpeedDay[], todayIso: string, sprintTestKmh: number | null): ProfileMetricInput | null {
  const ref = referenceTopSpeed(days, todayIso, sprintTestKmh);
  if (!ref) return null;
  const inYear = days.filter((d) => d.date <= todayIso && d.date >= isoMinusDays(todayIso, 365));
  const fastest = [...inYear].sort((a, b) => b.kmh - a.kmh).slice(0, 5);
  const last30 = inYear.filter((d) => d.date >= isoMinusDays(todayIso, 30));
  const best30 = last30.length ? last30.reduce((a, b) => (b.kmh > a.kmh ? b : a)) : null;
  const refDate = ref.source === "gps_third_best" ? (fastest[2]?.date ?? todayIso) : todayIso;
  const extraFacts: string[] = [];
  if (best30) {
    const pct = Math.round((best30.kmh / ref.kmh) * 100);
    extraFacts.push(`Fastest in the last 30 days: ${best30.kmh.toFixed(1)} km/h on ${profileDate(best30.date)} (${pct}% of your top speed).`);
  } else {
    extraFacts.push("No GPS run in the last 30 days.");
  }
  return {
    copyKey: "top_speed",
    key: "top_speed",
    how: ref.source === "sprint_test" ? "Your timed sprint test (faster than your GPS days)" : HOW_MEASURED.gps,
    unit: "km/h",
    decimals: 1,
    lowerIsBetter: false,
    history: fastest.map((d) => ({ date: d.date, value: d.kmh })),
    valueOverride: { value: ref.kmh, date: refDate },
    verdictOverride: ref.source === "sprint_test"
      ? `Your top speed: ${ref.kmh.toFixed(1)} km/h, from your sprint test.`
      : `Your top speed: ${ref.kmh.toFixed(1)} km/h, your 3rd-fastest day in the last 12 months.`,
    confidenceOverride: `${ref.days} GPS days in the last 12 months.`,
    extraFacts,
    notes: [
      "We use your 3rd-fastest day, not the very fastest, so one GPS glitch can't set your top speed. A timed sprint test counts instead when it is faster.",
      "Indoor days without GPS and speeds under 10 or over 38 km/h are left out.",
      "\"Behind the numbers\" lists your five fastest GPS days.",
    ],
  };
}

function isoMinusDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
}

// ── Force plates: jump, pull, hamstring, groin ─────────────────────────────────────────────────────────────────────

export type CmjTest = { date: string; jumpHeightCm: number | null; rsiMod: number | null; relPeakPowerWkg: number | null; /** Peak power in watts, same test. */ peakPowerW?: number | null };
export type ImtpTest = {
  date: string; relPeakForceNkg: number | null; peakForceN: number | null;
  /** Share of the player's own max force reached at 0.1 / 0.2 s (imtpShortTime, the same read as the coach's DSI page). */
  short?: { pct100: number; pct200: number; lo200: number; hi200: number; pulls: number } | null;
};
export type LimbTest = { date: string; leftN: number | null; rightN: number | null };

/** A short "Name YYYY" citation, or null when the stored source is a description rather than a study. */
function shortCite(raw: string): string | null {
  const c = raw.split(/[;(/]/)[0].trim();
  return /\b(19|20)\d{2}[a-z]?$/.test(c) && !/^(approx|indicative)/i.test(c) ? c : null;
}

function valdReference(metric: string, value: number, pop: PopKey): { text: string; citation: string | null } | null {
  const r = classifyValdMetric(metric, value, pop);
  if (!r || r.band === "na" || r.band === "context") return null;
  if (r.indicative) return { text: `${r.bandLabel.en} on a rough guide for ${POP_LABEL[pop].en}: there is no published norm for this yet`, citation: null };
  return { text: `${r.bandLabel.en} for ${POP_LABEL[pop].en} in published research`, citation: shortCite(r.citation) };
}

function valdNote(metric: string, value: number, pop: PopKey): string[] {
  const r = classifyValdMetric(metric, value, pop);
  if (!r || r.band === "na" || r.band === "context") return [];
  return [`The research bands: ${r.ref.en} (${r.citation}).`];
}

// Jump height (coach, 2026-12-08): Carroll 2019's between-session CV replaced MicroPulse's 0.5 cm / 1% margin. The
// personal-best notification keeps its own margin (personalBest/index.ts) — a PB is "higher than ever", not a retest.
const JUMP_CHANGE: ChangeMark = { pct: 3.2, by: "Carroll 2019", source: "jump height from a force-plate jump usually varies by about 3.2% between two test days of the same player (Carroll 2019: 11 college volleyball players, tested twice a week for 14 weeks). A bigger change is more than test noise." };
const PB_PULL: ChangeMark = { pct: 3, by: "MicroPulse", source: "MicroPulse counts a pull as a real change when it moves more than 3%, the same margin it uses for a personal best." };
// Published marks (2026-12-07, coach asked for a mark on these two). Both are the test's typical between-test variation
// (CV); a change bigger than that is counted as real, as Ryan 2019 states for the squeeze.
// Jump power per kg (coach, 2026-12-08): Carroll 2019's between-session CV for relative peak power. The study rated it
// poorly repeatable (ICC 0.41), so the mark is wide on purpose: only a large change counts.
const POWER_CHANGE: ChangeMark = { pct: 10.4, by: "Carroll 2019", source: "jump power for your weight usually varies by about 10% between two test days of the same player, the least repeatable of the jump numbers in the study (Carroll 2019: 11 college volleyball players, tested twice a week for 14 weeks). Only a bigger change is more than test noise." };
const RSI_CHANGE: ChangeMark = { pct: 5.4, by: "Carroll 2019", source: "jump quickness from a force-plate jump usually varies by about 5.4% between two test days of the same player (Carroll 2019: 11 college volleyball players, tested twice a week for 14 weeks). A bigger change is more than test noise." };
const GROIN_CHANGE: ChangeMark = { pct: 6.3, by: "Ryan 2019", source: "a groin squeeze on a fixed frame usually varies by about 6.3% between tests, and the study counts a bigger change as real (Ryan 2019: professional Australian footballers, lying on the back with knees at 60°)." };
const PB_NORDIC: ChangeMark = { pct: 3, abs: 15, by: "MicroPulse", source: "MicroPulse counts a Nordic test as a real change when it moves more than 15 N and 3%, the same margin it uses for a personal best." };

function perDay<T extends { date: string }>(tests: T[], value: (t: T) => number | null): { date: string; value: number }[] {
  const rows = tests.map((t) => ({ date: t.date.slice(0, 10), value: value(t) })).filter((r): r is { date: string; value: number } => fin(r.value) && r.value > 0);
  return bestPerDay(rows, false);
}

/** The total (N or W) behind each day's per-kilo value, from the same test as that value. */
function totalsFor<T extends { date: string }>(tests: T[], history: { date: string; value: number }[], perKg: (t: T) => number | null, total: (t: T) => number | null | undefined): { date: string; value: number }[] {
  return history.flatMap((h) => {
    const v = tests.find((t) => t.date.slice(0, 10) === h.date && perKg(t) === h.value);
    const x = v ? total(v) : null;
    return fin(x) && x > 0 ? [{ date: h.date, value: x }] : [];
  });
}

export function cmjMetrics(tests: CmjTest[], pop: PopKey): ProfileMetricInput[] {
  const out: ProfileMetricInput[] = [];
  const latestOf = (h: { date: string; value: number }[]) => [...h].sort((a, b) => b.date.localeCompare(a.date))[0];
  const height = perDay(tests, (t) => t.jumpHeightCm);
  if (height.length) {
    const l = latestOf(height);
    out.push({
      copyKey: "cmj_height", key: "cmj_height", how: HOW_MEASURED.forceplates, unit: "cm", decimals: 1, lowerIsBetter: false,
      history: height, change: JUMP_CHANGE, noiseMetric: "cmj_jump_height", reference: valdReference("cmjJumpHeightCm", l.value, pop),
      notes: ["Each test is the mean of your jumps that day, not your single best jump, so one lucky jump doesn't move it.", ...valdNote("cmjJumpHeightCm", l.value, pop)],
    });
  }
  // rsi_mod is stored as the ratio (~0.3–0.7); a legacy ×100 value is scaled back, as on the coach side.
  const rsi = perDay(tests, (t) => (t.rsiMod != null && t.rsiMod > 3 ? t.rsiMod / 100 : t.rsiMod));
  if (rsi.length) {
    const l = latestOf(rsi);
    out.push({
      copyKey: "cmj_rsi", key: "cmj_rsi", how: HOW_MEASURED.forceplates, unit: "", decimals: 2, lowerIsBetter: false,
      history: rsi, change: RSI_CHANGE, noiseMetric: "cmj_rsi_mod", reference: valdReference("cmjRsiMod", l.value, pop),
      notes: ["Jump height in metres divided by the time from the start of the dip to take-off, in seconds.", ...valdNote("cmjRsiMod", l.value, pop)],
    });
  }
  const power = perDay(tests, (t) => t.relPeakPowerWkg);
  if (power.length) {
    const l = latestOf(power);
    const totals = totalsFor(tests, power, (t) => t.relPeakPowerWkg, (t) => t.peakPowerW);
    const watts = totals.find((t) => t.date === l.date)?.value;
    out.push({
      copyKey: "cmj_power", key: "cmj_power", how: HOW_MEASURED.forceplates, unit: "W/kg", decimals: 1, lowerIsBetter: false,
      history: power, totals, noiseMetric: "cmj_peak_power_rel", stats: watts != null ? [{ label: "Power in total", value: `${Math.round(watts).toLocaleString("en-GB")} W` }] : [], change: POWER_CHANGE, reference: valdReference("cmjRelPeakPowerWkg", l.value, pop),
      notes: ["Peak power in watts divided by your body weight in kilos.", ...valdNote("cmjRelPeakPowerWkg", l.value, pop)],
    });
  }
  return out;
}

/** What the % is, how much it moves, the player's own earlier tests and what trains it. Own history only. */
function imtpShareNotes(tests: ImtpTest[], s: NonNullable<ImtpTest["short"]>): string[] {
  const pc = (x: number) => `${Math.round(x)}%`;
  const all = tests.filter((t) => t.short).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  return [
    "The % is the force you have reached after 0.1 and 0.2 seconds, as a share of your own highest force in the same pull. It is counted above your body weight; the max force in N includes it.",
    ...(s.pulls > 1 ? [`Your ${s.pulls} pulls in this test ranged from ${pc(s.lo200)} to ${pc(s.hi200)} at 0.2 s. It changes a lot from pull to pull, so look at several tests, not one.`] : []),
    ...(all.length > 1 ? [`At 0.2 s in your tests: ${all.map((t) => `${pc(t.short!.pct200)} (${profileDate(t.date)})`).join(", ")}. If your max force goes up, the % can fall even when you are no slower.`] : []),
    "Both explosive and heavy strength training can make force come faster (Maffiuletti 2016). In a 12-week trial, short explosive efforts raised the early force, while slow heavy ones raised the max force more (Balshaw 2016).",
  ];
}

export function imtpMetric(tests: ImtpTest[], pop: PopKey): ProfileMetricInput | null {
  const rel = perDay(tests, (t) => t.relPeakForceNkg);
  if (!rel.length) return null;
  const latest = [...rel].sort((a, b) => b.date.localeCompare(a.date))[0];
  const sameDay = tests.filter((t) => t.date.slice(0, 10) === latest.date);
  const test = sameDay.find((t) => t.relPeakForceNkg === latest.value) ?? sameDay[0];
  const peak = test?.peakForceN ?? null;
  const s = test?.short ?? null;
  const pc = (x: number) => `${Math.round(x)}%`;
  return {
    copyKey: "imtp", key: "imtp", how: HOW_MEASURED.forceplatesPull, unit: "N/kg", decimals: 1, lowerIsBetter: false,
    history: rel, totals: totalsFor(tests, rel, (t) => t.relPeakForceNkg, (t) => t.peakForceN), change: PB_PULL, noiseMetric: "imtp_peak_force_rel", reference: valdReference("imtpRelForceNkg", latest.value, pop),
    stats: [
      ...(peak != null ? [{ label: "Max force", value: `${Math.round(peak).toLocaleString("en-GB")} N` }] : []),
      ...(s ? [{ label: "of it in 0.1 s", value: pc(s.pct100) }, { label: "of it in 0.2 s", value: pc(s.pct200) }] : []),
    ],
    extraFacts: s ? [`You reach ${pc(s.pct200)} of your own max force in the first 0.2 s. That shows how fast you switch your strength on, not how strong you are.`] : [],
    notes: [...(s ? imtpShareNotes(tests, s) : []), "Peak force divided by your body weight in kilos, so a lighter and a heavier player can be compared. Pulls under 70% of your best that day are left out.", ...valdNote("imtpRelForceNkg", latest.value, pop)],
  };
}

function sideGap(l: number | null, r: number | null): string | null {
  if (!fin(l) || !fin(r) || Math.max(l, r) <= 0) return null;
  const pct = (Math.abs(l - r) / Math.max(l, r)) * 100;
  const weaker = l < r ? "left" : l > r ? "right" : null;
  return `Left ${Math.round(l)} N, right ${Math.round(r)} N: ${pct < 0.5 ? "no real difference" : `your ${weaker} side is ${pct.toFixed(0)}% weaker`}. Gaps under 10–15% are common; that line is a rule of thumb, not a proven cut-off (Parkinson 2021).`;
}

export function limbMetrics(nordic: LimbTest[], groin: LimbTest[], pop: PopKey): ProfileMetricInput[] {
  const out: ProfileMetricInput[] = [];
  const mean = (t: LimbTest) => (fin(t.leftN) && fin(t.rightN) ? (t.leftN + t.rightN) / 2 : fin(t.leftN) ? t.leftN : fin(t.rightN) ? t.rightN : null);
  const newest = (ts: LimbTest[]) => [...ts].sort((a, b) => b.date.localeCompare(a.date))[0];
  const nb = perDay(nordic, mean);
  if (nb.length) {
    const l = [...nb].sort((a, b) => b.date.localeCompare(a.date))[0];
    const t = newest(nordic.filter((x) => x.date.slice(0, 10) === l.date));
    const gap = t ? sideGap(t.leftN, t.rightN) : null;
    out.push({
      copyKey: "nordic", key: "nordic", how: HOW_MEASURED.nordbord, unit: "N", decimals: 0, lowerIsBetter: false,
      history: nb, change: PB_NORDIC, noiseMetric: "nordbord_mean", reference: valdReference("nordbordForceN", l.value, pop),
      extraFacts: gap ? [gap] : [],
      notes: ["The number is the mean of your left and right leg's peak force.", ...valdNote("nordbordForceN", l.value, pop)],
    });
  }
  const gr = perDay(groin, mean);
  if (gr.length) {
    const l = [...gr].sort((a, b) => b.date.localeCompare(a.date))[0];
    const t = newest(groin.filter((x) => x.date.slice(0, 10) === l.date));
    const gap = t ? sideGap(t.leftN, t.rightN) : null;
    out.push({
      copyKey: "groin", key: "groin", how: HOW_MEASURED.forceframe, unit: "N", decimals: 0, lowerIsBetter: false,
      history: gr, change: GROIN_CHANGE, noiseMetric: "forceframe_add_mean", extraFacts: gap ? [gap] : [],
      notes: ["The number is the mean of your left and right leg's squeeze. A gap between the legs in this test was not linked to groin injury (Vigneswaran 2025)."],
    });
  }
  return out;
}
