/**
 * Reads the team's small-sided games and their runs for the SSG page: the library games (ssg + possession), the
 * per-player Catapult period rows tied to them (player_drill_load) and the periods not tied yet. Every query is
 * scoped to the coach's team.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import { buildDrillIntensity, peakByRun, type IntensityDrill, type IntensityLib, type IntensityRow } from "@/lib/micropulse/drillIntensity";
import { buildDrillWhy, sameSpace, SAME_SPACE_PCT, whyRun, type WhyDrill } from "@/lib/micropulse/drillIntensity/why";
import { DRILL_COLS, loadMatchPeaks, loadMatchRates, ROW_COLS as NEAR_ROW_COLS } from "@/lib/micropulse/drillIntensity/loader";
import { indexMatchRates, meanStimulus, pitchFix, plannedStimulus, stimulusBySet, stimulusHitRate, stimulusOfRows, stimulusVerdict } from "@/lib/micropulse/drillIntensity/stimulus";
import { ROW_COLS } from "@/lib/micropulse/drillReport/loader";
import type { LibDrill, ReportPlayer } from "@/lib/micropulse/drillReport";
import {
  buildSsgDetail, buildSsgOverview, sideKey, CANDIDATE_DAYS, SSG_GUIDE_DIAGRAM_PREFIX,
  type SsgDetail, type SsgFormat, type SsgLightRow, type SsgOverview, type SsgRow,
} from "./index";

const FORMAT_COLS = "id, drill_name, drill_code, category, drill_format, field_length_m, field_width_m, area_per_player_m2, total_players, goalkeepers, stimulus_type, diagram_url, reps, description, player_load, duration_min, rest_between_reps_s, outfield_players, neutrals";
const LIGHT_COLS = "session_date, drill_id, period_norm, period_name, player_id, duration_min";
/** Ids per request, so the query string stays short. */
const ID_CHUNK = 50;

type FormatRow = {
  id: string; drill_name: string; drill_code: string | null; category: string | null; drill_format: string | null;
  field_length_m: number | null; field_width_m: number | null; area_per_player_m2: number | null; total_players: number | null;
  goalkeepers: number | null; stimulus_type: string | null; diagram_url: string | null; reps: string | null; description: string | null;
  player_load: number | null; duration_min: number | null; rest_between_reps_s: number | null; outfield_players: number | null; neutrals: number | null;
};
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

const num = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

function toFormat(r: FormatRow): SsgFormat {
  return {
    id: r.id, name: r.drill_name, code: r.drill_code, category: r.category, format: r.drill_format,
    side: sideKey(r.drill_format) ?? sideKey(r.drill_name),
    lengthM: num(r.field_length_m), widthM: num(r.field_width_m), areaPerPlayer: num(r.area_per_player_m2),
    players: num(r.total_players), goalkeepers: num(r.goalkeepers), stimulus: r.stimulus_type, diagramUrl: r.diagram_url, reps: r.reps,
    guide: String(r.diagram_url ?? "").startsWith(SSG_GUIDE_DIAGRAM_PREFIX),
  };
}
const toLib = (r: FormatRow): LibDrill => ({
  id: r.id, drill_name: r.drill_name, drill_code: r.drill_code, player_load: num(r.player_load), duration_min: num(r.duration_min),
  rest_between_reps_s: num(r.rest_between_reps_s), category: r.category, field_length_m: num(r.field_length_m), field_width_m: num(r.field_width_m),
  outfield_players: num(r.outfield_players), neutrals: num(r.neutrals), total_players: num(r.total_players), area_per_player_m2: num(r.area_per_player_m2),
});

/** The team's own small-sided and possession games (not archived). */
async function loadFormatRows(sb: SupabaseClient, teamId: string): Promise<FormatRow[]> {
  return fetchAllPages<FormatRow>((from, to) =>
    sb.from("drill_library").select(FORMAT_COLS)
      .eq("team_id", teamId).in("category", ["ssg", "possession"])
      .is("deleted_at", null).is("archived_at", null)
      .order("drill_name", { ascending: true }).order("id", { ascending: true })
      .range(from, to) as unknown as Page<FormatRow>,
  );
}

export async function loadSsgOverview(sb: SupabaseClient, teamId: string, today: string = new Date().toISOString().slice(0, 10)): Promise<SsgOverview> {
  const formatRows = await loadFormatRows(sb, teamId);
  const formats = formatRows.map(toFormat);
  const ids = formats.map((f) => f.id);
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) chunks.push(ids.slice(i, i + ID_CHUNK));

  const from = new Date(`${today}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - CANDIDATE_DAYS);
  const fromISO = from.toISOString().slice(0, 10);

  const [tiedParts, untied] = await Promise.all([
    Promise.all(chunks.map((chunk) => fetchAllPages<SsgLightRow>((f, t) =>
      sb.from("player_drill_load").select(LIGHT_COLS)
        .eq("team_id", teamId).in("drill_id", chunk)
        .order("session_date", { ascending: false }).order("period_norm", { ascending: true }).order("player_id", { ascending: true })
        .order("source").range(f, t) as unknown as Page<SsgLightRow>,
    ))),
    // Periods not tied to any drill whose name says SSG or carries an "NvN" format (the engine checks again).
    fetchAllPages<SsgLightRow>((f, t) =>
      sb.from("player_drill_load").select(LIGHT_COLS)
        .eq("team_id", teamId).is("drill_id", null).gte("session_date", fromISO)
        .filter("period_name", "imatch", "(ssg|[0-9]+ ?v ?[0-9]+)")
        .order("session_date", { ascending: false }).order("period_norm", { ascending: true }).order("player_id", { ascending: true })
        .order("source").range(f, t) as unknown as Page<SsgLightRow>,
    ),
  ]);

  return buildSsgOverview({ formats, tied: tiedParts.flat(), untied });
}

/** The team's other games on about the same space (why.ts), with their rows: its own library and its own rows only. */
async function loadNear(sb: SupabaseClient, teamId: string, drill: WhyDrill): Promise<{ drills: IntensityLib[]; rows: IntensityRow[] }> {
  const a = drill.areaPerPlayer, none = { drills: [], rows: [] };
  if (!a || !["ssg", "possession"].includes(drill.category ?? "")) return none;
  const { data } = await sb.from("drill_library").select(DRILL_COLS)
    .eq("team_id", teamId).in("category", ["ssg", "possession"]).neq("id", drill.id)
    .gte("area_per_player_m2", a * (1 - SAME_SPACE_PCT / 100)).lte("area_per_player_m2", a * (1 + SAME_SPACE_PCT / 100))
    .is("deleted_at", null).order("id").limit(ID_CHUNK);
  const drills = (data ?? []) as IntensityLib[];
  if (!drills.length) return none;
  const rows = await fetchAllPages<IntensityRow>((f, t) =>
    sb.from("player_drill_load").select(NEAR_ROW_COLS)
      .eq("team_id", teamId).in("drill_id", drills.map((d) => d.id))
      .order("session_date", { ascending: false }).order("period_order", { ascending: true }).order("period_norm", { ascending: true }).order("player_id", { ascending: true })
      .order("source").range(f, t) as unknown as Page<IntensityRow>,
  );
  return { drills, rows };
}

const whyDrillOf = (d: IntensityDrill): WhyDrill => ({ id: d.id, code: d.code, name: d.name, category: d.category, format: d.drillFormat ?? null, lengthM: d.lengthM, widthM: d.widthM, areaPerPlayer: d.areaPerPlayer });

/**
 * One drill with every run (2026-12-11: any drill, not only small-sided games). Null unless the drill is in this
 * team's own library or the team has rows tied to it (a coach-owned drill the team ran — as the Post-Training report
 * reads it).
 */
export async function loadSsgDetail(sb: SupabaseClient, teamId: string, formatId: string): Promise<SsgDetail | null> {
  const [{ data: fr }, rows, { data: team }] = await Promise.all([
    sb.from("drill_library").select(`team_id, ${FORMAT_COLS}`).eq("id", formatId).is("deleted_at", null).maybeSingle(),
    fetchAllPages<SsgRow>((f, t) =>
      sb.from("player_drill_load").select(`session_date, ${ROW_COLS}`)
        .eq("team_id", teamId).eq("drill_id", formatId)
        .order("session_date", { ascending: false }).order("period_order", { ascending: true }).order("period_norm", { ascending: true }).order("player_id", { ascending: true })
        .order("source").range(f, t) as unknown as Page<SsgRow>,
    ),
    sb.from("teams").select("sport").eq("id", teamId).maybeSingle(),
  ]);
  const row = fr as (FormatRow & { team_id: string | null }) | null;
  if (!row || (row.team_id !== teamId && !rows.length)) return null;

  const playerIds = [...new Set(rows.map((r) => r.player_id))];
  let players: ReportPlayer[] = [];
  if (playerIds.length) {
    // Ids come from the team's own rows; a player who has since moved team still has a name here.
    const { data: pl } = await sb.from("players").select("id, full_name, position").in("id", playerIds);
    players = ((pl ?? []) as Array<{ id: string; full_name: string | null; position: string | null }>).map((p) => ({ id: p.id, name: p.full_name ?? "", position: p.position }));
  }

  const detail = buildSsgDetail({
    format: toFormat(row), description: row.description, lib: toLib(row), rows, players,
    sport: (team as { sport?: string | null } | null)?.sport ?? null,
  });
  // Each run against the players' own match peak (warm-ups are not read against a match).
  if (detail.runs.length && row.category !== "warmup") {
    const tied = rows.filter((r) => r.matched_by !== "order");
    const me: WhyDrill = { id: row.id, code: row.drill_code, name: row.drill_name, category: row.category, format: row.drill_format, lengthM: num(row.field_length_m), widthM: num(row.field_width_m), areaPerPlayer: num(row.area_per_player_m2) };
    // Beside the drill, never needed for its own numbers: without it the page still reads.
    const near = await loadNear(sb, teamId, me).catch(() => ({ drills: [], rows: [] }));
    const first = [...rows, ...near.rows].reduce((a, r) => (r.session_date < a ? r.session_date : a), rows[0].session_date);
    const [peaks, rates] = await Promise.all([loadMatchPeaks(sb, teamId, first), loadMatchRates(sb, teamId, first)]);
    const by = peakByRun(tied as unknown as IntensityRow[], peaks);
    for (const r of detail.runs) r.peak = by.get(r.date) ?? null;
    // Mechanical / mixed / locomotive: each run and each of its sets, then planned → played over the runs.
    const idx = indexMatchRates(rates);
    for (const r of detail.runs) {
      const day = tied.filter((x) => x.session_date === r.date);
      r.stimulus = idx.size ? stimulusOfRows(day, r.date, idx) : null;
      r.setStimulus = idx.size ? Object.fromEntries(stimulusBySet(day, r.date, idx)) : {};
    }
    detail.planned = plannedStimulus(row);
    // Why each run played as it did: its own sets and players, the run before, the team's other drills on the same space.
    if (idx.size) {
      const nearRuns = near.rows.length
        ? sameSpace(me, buildDrillIntensity({ drills: near.drills, rows: near.rows, rates }).drills).map((d) => whyRun("space", whyDrillOf(d), d.runs[0]))
        : [];
      detail.runs.forEach((r, i) => {
        const prev = detail.runs[i + 1];
        r.why = buildDrillWhy({
          drill: me, planned: detail.planned ?? null, idx, near: nearRuns,
          rows: tied.filter((x) => x.session_date === r.date),
          run: { date: r.date, sets: r.sets, min: r.m.min, maxV: r.m.maxV, pm: r.pm, stimulus: r.stimulus ?? null },
          before: prev ? whyRun("before", me, { date: prev.date, sets: prev.sets, min: prev.m.min, pm: prev.pm, stimulus: prev.stimulus }) : null,
        });
      });
    }
    detail.measured = meanStimulus(detail.runs.map((r) => r.stimulus));
    detail.stimulusRead = stimulusVerdict(detail.planned, detail.measured);
    detail.hitRate = stimulusHitRate(detail.planned ?? null, detail.runs);
    detail.pitchFix = pitchFix(detail.planned ?? null, detail.measured ?? null, row);
    detail.playerNames = Object.fromEntries(players.map((p) => [p.id, p.name.trim()]).filter(([, n]) => !!n));
  }
  return detail;
}
