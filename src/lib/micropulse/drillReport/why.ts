/**
 * Why each drill of a session played as it did, on the Post-Training report (2026-12-15) — the same engine and words as
 * the Drill intensity page (drillIntensity/why). Runs after attachStimulus and only explains drills that got a type.
 * The team's other drills and the drill's own earlier runs are read up to the session's day, so an old report does not
 * change when a drill is run again. A period not tied to a drill is explained without the space and the run before.
 */
import { buildDrillIntensity, type IntensityLib, type IntensityRow } from "@/lib/micropulse/drillIntensity";
import { buildDrillWhy, sameSpace, whyDrillOf, whyRun, type WhyDrill } from "@/lib/micropulse/drillIntensity/why";
import { transferAreasOf } from "@/lib/micropulse/pitchSession/ssgPitch";
import type { MatchRateIndex, MatchRateRow } from "@/lib/micropulse/drillIntensity/stimulus";
import type { DrillLoadRow, DrillReport, LibDrill } from "./index";

const num = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

export const whyDrillOfLib = (d: LibDrill): WhyDrill => ({
  id: d.id, code: d.drill_code, name: d.drill_name, category: d.category ?? null, format: d.drill_format ?? null,
  lengthM: num(d.field_length_m), widthM: num(d.field_width_m), areaPerPlayer: num(d.area_per_player_m2), transferAreas: transferAreasOf(d.transfer_areas),
});

/** The rows read beside the session: the same drills and the team's games on the same space (empty = none read). */
export type WhyHistory = { games: IntensityLib[]; rows: IntensityRow[] };

export function attachWhy(report: DrillReport, rows: ReadonlyArray<DrillLoadRow>, drills: ReadonlyArray<LibDrill>, idx: MatchRateIndex, rates: MatchRateRow[], history: WhyHistory): DrillReport {
  if (report.state !== "ok" || !idx.size) return report;
  const date = report.sessionDate;
  const lib = new Map(drills.map((d) => [d.id, d]));
  const past = history.rows.filter((r) => r.session_date <= date);
  const games = buildDrillIntensity({ drills: history.games, rows: past, rates }).drills;
  const earlier = new Map(buildDrillIntensity({ drills: drills as IntensityLib[], rows: past.filter((r) => r.session_date < date), rates }).drills.map((d) => [d.id, d]));
  for (const u of report.units) {
    if (!u.stimulus?.type) continue;
    const norms = new Set(u.sets.map((s) => s.norm));
    const d = u.drillId ? lib.get(u.drillId) : undefined;
    const me: WhyDrill = d ? whyDrillOfLib(d) : { id: u.key, code: u.code, name: u.label, category: null, format: null, lengthM: null, widthM: null, areaPerPlayer: null };
    const prev = u.drillId ? earlier.get(u.drillId)?.runs[0] : undefined;
    const why = buildDrillWhy({
      drill: me, planned: u.planned ?? null, idx,
      rows: rows.filter((r) => norms.has(r.period_norm)),
      run: { date, sets: u.sets.length, min: u.m.min, maxV: u.m.maxV, pm: u.pm, stimulus: u.stimulus },
      before: prev ? whyRun("before", me, prev) : null,
      near: sameSpace(me, games).map((g) => whyRun("space", whyDrillOf(g), g.runs[0])),
    });
    // Every player sits on the drill's own page; the report carries the explanation only.
    u.why = why ? { ...why, players: [] } : null;
  }
  return report;
}
