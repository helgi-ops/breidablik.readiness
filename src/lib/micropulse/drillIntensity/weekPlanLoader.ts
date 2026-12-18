/**
 * Reads the rest of this week for weekPlan.ts (2026-12-18, roadmap items 2 + 3): the week so far (weekExposure, one
 * week), the sessions saved in Build Session for the days still ahead before the match, each drill's measured read
 * (drill intensity) and planned minutes (library minutes per set × sets), and the coach's yes / no on this week's
 * suggestions. Null when the week has no so-far read (its match is played, or no data yet).
 *
 * Team-scoped reads only, only the columns needed.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadWeekExposure } from "./weekExposureLoader";
import { loadDrillIntensity } from "./loader";
import { firstOpenDay, weekPlanRead, type CandidateDrill, type PlannedSession, type WeekPlanRead } from "./weekPlan";

const DAY = 86_400_000;
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const ID_CHUNK = 200;

export type WeekPlanDecision = { day: string; drillId: string | null; drillName: string | null; decision: "accepted" | "declined"; reason: string | null; createdAt: string };
export type WeekPlanPayload = { weekStart: string; read: WeekPlanRead; names: Record<string, string>; decisions: WeekPlanDecision[] };

type SessionRow = { id: string; session_name: string | null; session_date: string; items: Array<{ drill_id?: string; drill_name?: string; sets?: number }> | null };
type LibRow = { id: string; drill_name: string; drill_code: string | null; duration_min: number | string | null };

export async function loadWeekPlan(sb: SupabaseClient, teamId: string, opts: { today?: string } = {}): Promise<WeekPlanPayload | null> {
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const [cur] = await loadWeekExposure(sb, teamId, { today, weeks: 1 });
  const sf = cur?.soFar;
  if (!cur || !sf) return null;
  const players = cur.team.players.filter((p) => p.status !== "not_judged" && p.run.training != null).map((p) => ({ id: p.player_id, run: p.run.training as number }));
  if (!players.length) return null;

  const weekEnd = addDays(cur.weekStart, 6);
  const open = firstOpenDay(today, sf.through);
  const last = sf.nextMatch ? addDays(sf.nextMatch, -1) : weekEnd;
  const [sessRes, intensity, decRes] = await Promise.all([
    open <= last
      ? sb.from("saved_sessions").select("id, session_name, session_date, items").eq("team_id", teamId).gte("session_date", open).lte("session_date", last).order("session_date", { ascending: true }).order("id", { ascending: true })
      : Promise.resolve({ data: [] as SessionRow[], error: null }),
    loadDrillIntensity(sb, teamId),
    sb.from("drill_suggestion_decisions").select("day, drill_id, drill_name, decision, reason, created_at").eq("team_id", teamId).eq("week_start", cur.weekStart).order("created_at", { ascending: true }),
  ]);
  if (sessRes.error) throw new Error(sessRes.error.message);
  const sessions = (sessRes.data ?? []) as SessionRow[];

  // Library minutes per set, for the planned drills and every measured drill (a candidate).
  const measured = new Map(intensity.drills.map((d) => [d.id, d]));
  const ids = [...new Set([...intensity.drills.map((d) => d.id), ...sessions.flatMap((s) => (s.items ?? []).map((i) => i.drill_id).filter((x): x is string => !!x))])];
  const lib = new Map<string, LibRow>();
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const { data, error } = await sb.from("drill_library").select("id, drill_name, drill_code, duration_min").in("id", ids.slice(i, i + ID_CHUNK)).is("deleted_at", null);
    if (error) throw new Error(error.message);
    for (const r of (data ?? []) as LibRow[]) lib.set(r.id, r);
  }
  const setMin = (id: string) => { const v = Number(lib.get(id)?.duration_min); return Number.isFinite(v) && v > 0 ? v : null; };

  const planned: PlannedSession[] = sessions.map((s) => ({
    id: s.id, date: s.session_date, name: s.session_name ?? "",
    items: (s.items ?? []).filter((i) => i.drill_id).map((i, k) => {
      const id = i.drill_id as string, m = setMin(id);
      return { key: `${id}-${k}`, name: lib.get(id)?.drill_code ?? i.drill_name ?? lib.get(id)?.drill_name ?? "", minutes: m != null ? m * Math.max(1, Number(i.sets) || 1) : null, measured: measured.get(id)?.measured ?? null };
    }),
  }));
  const candidates: CandidateDrill[] = intensity.drills.map((d) => ({ id: d.id, name: d.name, code: d.code, kind: d.kind, setMin: setMin(d.id), measured: d.measured, usualMin: d.minPerRun }));

  const read = weekPlanRead({ today, through: sf.through, nextMatch: sf.nextMatch, weekEnd, players, sessions: planned, candidates });
  if (!read) return null;
  const names: Record<string, string> = {};
  for (const id of read.after.under) if (cur.names[id]) names[id] = cur.names[id];
  const decisions = ((decRes.data ?? []) as Array<{ day: string; drill_id: string | null; drill_name: string | null; decision: "accepted" | "declined"; reason: string | null; created_at: string }>)
    .map((d) => ({ day: d.day, drillId: d.drill_id, drillName: d.drill_name, decision: d.decision, reason: d.reason, createdAt: d.created_at }));
  return { weekStart: cur.weekStart, read, names, decisions };
}
