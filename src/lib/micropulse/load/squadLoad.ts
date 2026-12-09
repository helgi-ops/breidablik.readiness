/**
 * Squad load — the numbers behind the Quadrant page's squad table and its PDF (one reading for both).
 *
 *   - buildSquadLoad: per player, per external-load metric, the 7-day mean (acute), the 28-day mean (chronic) and their
 *     ratio (ACWR, Gabbett 2016) — read as the size of a jump against his own norm, never an injury-risk score
 *     (Impellizzeri 2020). Columns nobody has data for are dropped; sharp jumps (> 1.3) are listed, biggest first.
 *   - buildSquadIntensity: per player, the 7-day and 28-day means of the per-session intensity readings (load / metres
 *     / high-speed / sprint / accels / braking / turns / explosive per minute, sharpest accel / decel). No ACWR: a
 *     per-minute figure or a peak is not a load that builds up. Same per-minute reading as everywhere
 *     (sessionIntensity.ts).
 *
 * Football (Full / Lite Catapult plans) and basketball use different metric sets. Pure; client- and server-safe.
 */
import {
  INTENSITY_KEYS, INTENSITY_LABEL, INTENSITY_WHY, PER_MIN_KEYS, PER_MIN_LABEL, PER_MIN_WHY,
  fmtIntensity, fmtPerMin, intensityOf, perMinuteFromRow, type Bi, type IntensityKey, type PerMinKey,
} from "@/lib/micropulse/load/sessionIntensity";

export type SquadLoadPlayer = {
  id: string;
  name: string;
  position: string;
  history: Array<Record<string, unknown>>;
};

export type SquadLoadSnapshot = { a7: string; c28: string; acwr: number | null };
export type SquadLoadRow = { name: string; position: string; snapshots: SquadLoadSnapshot[] };
export type SquadLoadSpike = { ri: number; name: string; position: string; metric: string; acwr: number };

export type Metric = {
  key: string;
  label: string;
  shortLabel: string;
  aliases: string[];
  digits: number;
};

// Football metric set for FULL Catapult plans (MicroPulse's choice, not from a paper — includes
// B2-3 explosive-effort columns + Tot Accels/Decels for high-fidelity
// load discrimination).
export const FOOTBALL_METRICS_FULL: Metric[] = [
  { key: "totalDistance",              label: "Total Distance (m)",         shortLabel: "Total Dist",  aliases: ["totalDistance", "total_distance"],                                                                    digits: 0 },
  { key: "velocityBand5TotalDistance", label: "Vel Band 5 Dist (m)",        shortLabel: "Vel B5 Dist", aliases: ["velocityBand5TotalDistance", "velocity_band5_total_distance"],                                         digits: 0 },
  { key: "velocityBand6TotalDistance", label: "Vel Band 6 Dist (m)",        shortLabel: "Vel B6 Dist", aliases: ["velocityBand6TotalDistance", "velocity_band6_total_distance"],                                         digits: 0 },
  { key: "accelBand2to3Efforts",       label: "Accel B2-3 Efforts (Gen 2)", shortLabel: "Accel B2-3",  aliases: ["accelBand2to3Efforts", "accel_band2to3_efforts", "accel_b2_3_tot_effs_gen2", "accelB23TotEffsGen2"],  digits: 0 },
  { key: "totalAccelerations",         label: "Tot Accels (#)",             shortLabel: "Tot Accels",  aliases: ["totalAccelerations", "total_accelerations", "tot_as", "totAs"],                                       digits: 0 },
  { key: "decelBand2to3Efforts",       label: "Decel B2-3 Efforts (Gen 2)", shortLabel: "Decel B2-3",  aliases: ["decelBand2to3Efforts", "decel_band2to3_efforts", "decel_b2_3_tot_effs_gen2", "decelB23TotEffsGen2"],  digits: 0 },
  { key: "totalDecelerations",         label: "Tot Decels (#)",             shortLabel: "Tot Decels",  aliases: ["totalDecelerations", "total_decelerations", "tot_ds", "totDs"],                                       digits: 0 },
];

// Football metric set for LITE Catapult plans — drops B2-3 efforts and
// Tot Accels/Decels (those columns aren't exposed on Lite plans). Adds
// HSR Distance, Sprint Distance, Sprint Efforts and Max Velocity instead
// — running measures tied to leg injuries in observational studies (Malone 2017, Malone 2018) and the Buchheit
// 2019 hamstring-injury literature when accel/decel data isn't available.
export const FOOTBALL_METRICS_LITE: Metric[] = [
  { key: "totalDistance",              label: "Total Distance (m)",     shortLabel: "Total Dist",  aliases: ["totalDistance", "total_distance"],                                                              digits: 0 },
  { key: "highSpeedDistance",          label: "HSR Distance (m)",       shortLabel: "HSR Dist",    aliases: ["highSpeedDistance", "high_speed_distance", "hir_dist"],                                          digits: 0 },
  { key: "velocityBand5TotalDistance", label: "Vel Band 5 Dist (m)",    shortLabel: "Vel B5 Dist", aliases: ["velocityBand5TotalDistance", "velocity_band5_total_distance"],                                   digits: 0 },
  // On Lite the separate "sprint_distance" field is usually 0 (no sprint
  // threshold configured); the V6 top-speed band IS the sprint distance, so we
  // surface it under the familiar "Sprint Distance" label and drop the empty one.
  { key: "velocityBand6TotalDistance", label: "Sprint Distance (m)",    shortLabel: "Sprint Dist", aliases: ["velocityBand6TotalDistance", "velocity_band6_total_distance"],                                   digits: 0 },
  { key: "sprintEfforts",              label: "Sprint Efforts (#)",     shortLabel: "Sprint Eff",  aliases: ["velocity_band6_total_efforts_gen2", "velocityBand6TotalEffortsGen2", "sprintEfforts"],            digits: 0 },
  // Player Load — the classic acute:chronic workload metric (Gabbett); a far
  // better fit for the 7d/28d/ACWR view than a peak like max velocity.
  { key: "totalPlayerLoad",            label: "Player Load",            shortLabel: "Player Load", aliases: ["totalPlayerLoad", "total_player_load"],                                                         digits: 0 },
  // High Metabolic Load Distance — the high-intensity-running signal Core/Lite
  // plans DO expose (di Prampero-derived); the Lite stand-in for metabolic power.
  { key: "hmld",                       label: "High Metabolic Load Dist (m)", shortLabel: "HML",   aliases: ["high_metabolic_load_distance_m", "highMetabolicLoadDistanceM", "hmld"],                          digits: 0 },
];

export const BASKETBALL_METRICS: Metric[] = [
  { key: "totalPlayerLoad",     label: "Player Load",          shortLabel: "Player Load", aliases: ["totalPlayerLoad", "total_player_load"],                          digits: 1 },
  { key: "playerLoadPerMinute", label: "Player Load / min",    shortLabel: "PL/min",      aliases: ["playerLoadPerMinute", "player_load_per_minute"],                 digits: 2 },
  { key: "imaCod",              label: "Changes of Direction", shortLabel: "IMA COD",     aliases: ["imaCod", "ima_cod", "cod_events"],                               digits: 0 },
  { key: "imaAccel",            label: "IMA Accelerations",    shortLabel: "IMA Accels",  aliases: ["imaAccel", "ima_accel"],                                         digits: 0 },
  { key: "imaDecel",            label: "IMA Decelerations",    shortLabel: "IMA Decels",  aliases: ["imaDecel", "ima_decel"],                                         digits: 0 },
  { key: "totalDistance",       label: "Total Distance (m)",   shortLabel: "Total Dist",  aliases: ["totalDistance", "total_distance"],                               digits: 0 },
  { key: "maxVel",              label: "Max Velocity (km/h)",  shortLabel: "Max Vel",     aliases: ["maxVel", "max_vel", "max_velocity"],                             digits: 1 },
];

export function getVal(row: Record<string, unknown>, aliases: string[]): number | null {
  for (const alias of aliases) {
    const v = row[alias];
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return null;
}

export function avg(vals: number[]): number | null {
  if (!vals.length) return null;
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

export function dateMinusDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export function computeSnapshot(history: Array<Record<string, unknown>>, refDate: string, aliases: string[], digits: number) {
  const acuteStart = dateMinusDays(refDate, 6);
  const chronicStart = dateMinusDays(refDate, 27);
  const dated = history.filter((r) => typeof r.date === "string");
  const acuteVals = dated
    .filter((r) => String(r.date) >= acuteStart && String(r.date) <= refDate)
    .map((r) => getVal(r, aliases))
    .filter((v): v is number => v != null);
  const chronicVals = dated
    .filter((r) => String(r.date) >= chronicStart && String(r.date) <= refDate)
    .map((r) => getVal(r, aliases))
    .filter((v): v is number => v != null);
  const a7 = avg(acuteVals);
  const c28 = avg(chronicVals);
  const acwr = a7 != null && c28 != null && c28 > 0 ? a7 / c28 : null;
  const fmt = (n: number | null) => n == null ? "—" : n.toFixed(digits);
  return { a7: fmt(a7), c28: fmt(c28), acwr };
}

/** 7d / 28d / ACWR for every player and metric, empty columns dropped, sharp jumps (ACWR > 1.3) biggest first. */
export function buildSquadLoad(
  players: SquadLoadPlayer[],
  date: string,
  sport: string | null | undefined,
  catapultDataTier: "full" | "lite",
): { metrics: Metric[]; rows: SquadLoadRow[]; spikes: SquadLoadSpike[] } {
  const allMetrics = sport === "basketball"
    ? BASKETBALL_METRICS
    : (catapultDataTier === "lite" ? FOOTBALL_METRICS_LITE : FOOTBALL_METRICS_FULL);
  const allRows: SquadLoadRow[] = players.map((p) => ({
    name: p.name,
    position: p.position,
    snapshots: allMetrics.map((m) => computeSnapshot(p.history, date, m.aliases, m.digits)),
  }));
  // Capability-aware: drop columns the club has no data for anywhere (every player reads "—"), so Lite/Core teams
  // see only the metrics they actually have. Falls back to the full set only if literally nothing has data.
  const keep = allMetrics.map((_, i) => allRows.some((r) => r.snapshots[i].a7 !== "—" || r.snapshots[i].c28 !== "—"));
  const anyKept = keep.some(Boolean);
  const metrics = anyKept ? allMetrics.filter((_, i) => keep[i]) : allMetrics;
  const rows: SquadLoadRow[] = anyKept ? allRows.map((r) => ({ ...r, snapshots: r.snapshots.filter((_, i) => keep[i]) })) : allRows;
  // >1.5 = sharp jump (unfamiliar load), 1.3–1.5 = elevated. Spike size vs his usual — never a risk score.
  const spikes = rows
    .flatMap((r, ri) => r.snapshots.map((s, si) => ({ ri, name: r.name, position: r.position, metric: metrics[si]?.shortLabel ?? "", acwr: s.acwr })))
    .filter((x): x is SquadLoadSpike => x.acwr != null && x.acwr > 1.3)
    .sort((a, b) => b.acwr - a.acwr);
  return { metrics, rows, spikes };
}

type IntensityRead = { si: ReturnType<typeof intensityOf>; pm: ReturnType<typeof perMinuteFromRow> };
export type SquadIntensityCol = { id: string; label: Bi; why: Bi; get: (s: IntensityRead) => number | null; fmt: (v: number | null, is: boolean) => string };
export type SquadIntensityRow = { name: string; position: string; v: Array<{ id: string; a7: number | null; c28: number | null }> };

const siCol = (k: IntensityKey): SquadIntensityCol => {
  const peak = k === "maxAccel" || k === "maxDecel";
  return {
    id: k,
    label: { en: `${INTENSITY_LABEL[k].en}${peak ? " (m/s²)" : ""}`, is: `${INTENSITY_LABEL[k].is}${peak ? " (m/s²)" : ""}` },
    why: INTENSITY_WHY[k], get: (s) => s.si[k], fmt: (v, is) => fmtIntensity(k, v, is),
  };
};
const pmCol = (k: PerMinKey): SquadIntensityCol => ({ id: `pm-${k}`, label: PER_MIN_LABEL[k], why: PER_MIN_WHY[k], get: (s) => s.pm[k], fmt: (v, is) => fmtPerMin(k, v, is) });
const SI_ORDER: SquadIntensityCol[] = [
  siCol("plPerMin"), siCol("mPerMin"),
  ...PER_MIN_KEYS.filter((k) => k !== "minutes").map(pmCol),
  ...INTENSITY_KEYS.filter((k) => k === "maxAccel" || k === "maxDecel").map(siCol),
];

/** 7-day · 28-day means of each intensity reading per player; columns and players without data dropped. */
export function buildSquadIntensity(players: SquadLoadPlayer[], date: string): { cols: SquadIntensityCol[]; rows: SquadIntensityRow[] } {
  const acute = dateMinusDays(date, 6), chronic = dateMinusDays(date, 27);
  const rows = players.map((p) => {
    const ses = p.history
      .filter((r) => typeof r.date === "string" && String(r.date) >= chronic && String(r.date) <= date)
      .map((r) => ({ date: String(r.date), si: intensityOf(r), pm: perMinuteFromRow(r) }));
    const mean = (c: SquadIntensityCol, from: string) => avg(ses.filter((x) => x.date >= from).map((x) => c.get(x)).filter((v): v is number => v != null));
    return { name: p.name, position: p.position, v: SI_ORDER.map((c) => ({ id: c.id, a7: mean(c, acute), c28: mean(c, chronic) })) };
  }).filter((r) => r.v.some((x) => x.a7 != null || x.c28 != null));
  const cols = SI_ORDER.filter((c) => rows.some((r) => r.v.some((x) => x.id === c.id && (x.a7 != null || x.c28 != null))));
  return { cols, rows };
}
