/**
 * Field-test signals for Total Player Analysis (2026-11-30): 10 m sprint and 505 change of direction.
 *
 * Two stores, newest test wins: the team test-day table (`player_fitness_test`: sprint_10m, sprint_30m,
 * cod_505_left / cod_505_right) and an uploaded physical assessment (`physical_assessment_metrics`:
 * sprint_10m_s, sprint_30m_s). On the same date the team table wins (it is what the coach typed).
 *
 * Analysis only — these qualities never steer a plan (`profileOnly`). Times in seconds, lower is better
 * (the profile engine inverts them). 505 = mean of the left and right turn on the newest day that has
 * both, so a one-sided test is never compared with a two-sided one. Descriptive; never the readiness colour.
 *
 * COD deficit (Nimphius 2016) = the 505 mean minus the 10 m sprint time from the SAME test day — the turn
 * without the straight-line speed. Only a day with both 505 sides and a 10 m time gives one; tests from
 * different days are never mixed.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabasePaginate";
import type { AthleteSignalSet, MetricSample } from "./athleteProfile";

export type FieldTestRow = { playerId: string; date: string; type: "sprint_10m" | "sprint_30m" | "cod_505_left" | "cod_505_right"; value: number; source: "test_day" | "assessment";
  /** On a 30 m row: the 10 m split of the same run (player_fitness_test.split_10m_s), when timed. */
  split10?: number };

export const FIELD_TEST_TYPES = ["sprint_10m", "sprint_30m", "cod_505_left", "cod_505_right"] as const;
const ASSESSMENT_CODE: Record<string, FieldTestRow["type"]> = { sprint_10m_s: "sprint_10m", sprint_30m_s: "sprint_30m" };
const SOURCE_LABEL: Record<FieldTestRow["source"], string> = { test_day: "Test day", assessment: "Assessment" };

const r2 = (n: number) => Math.round(n * 100) / 100;
const fin = (v: unknown): number | null => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

/** One value per player × type × date: the team table beats an assessment on the same day. */
function dedupe(rows: FieldTestRow[]): FieldTestRow[] {
  const m = new Map<string, FieldTestRow>();
  for (const r of rows) {
    const k = `${r.playerId}|${r.type}|${r.date}`;
    const cur = m.get(k);
    if (!cur || (cur.source === "assessment" && r.source === "test_day")) m.set(k, r);
  }
  return [...m.values()];
}

export type FieldTestLatest = {
  sprint10: { value: number; date: string; source: string } | null;
  sprint30: { value: number; date: string; source: string } | null;
  cod505: { left: number; right: number; mean: number; date: string } | null;
  /** 30 m time − 10 m time on the newest day with both: the 10 → 30 m stretch (no extra gate needed),
   *  with its average speed. The speed part of the sprint, NOT max speed (GPS keeps that). */
  split10to30: { value: number; kmh: number; sprint10: number; sprint30: number; date: string } | null;
  /** 505 mean − 10 m time on the newest day with both (Nimphius 2016). */
  codDeficit: { value: number; cod505: number; sprint10: number; date: string } | null;
};

/** Per day: the 505 mean (both sides) and the 10 m time, and the COD deficit where a day has both. */
function deficitDays(rs: FieldTestRow[]): Array<{ date: string; value: number; cod505: number; sprint10: number }> {
  const days = new Map<string, { left?: number; right?: number; s10?: number }>();
  for (const r of rs) {
    const d = days.get(r.date) ?? {};
    if (r.type === "cod_505_left") d.left = r.value;
    else if (r.type === "cod_505_right") d.right = r.value;
    else if (r.type === "sprint_10m") d.s10 = r.value;
    else continue;
    days.set(r.date, d);
  }
  return [...days.entries()]
    .filter(([, d]) => d.left != null && d.right != null && d.s10 != null)
    .map(([date, d]) => { const cod = (d.left! + d.right!) / 2; return { date, cod505: r2(cod), sprint10: r2(d.s10!), value: r2(cod - d.s10!) }; })
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** The newest value of each read for one player's rows (any order). */
export function latestFieldTests(rows: FieldTestRow[]): FieldTestLatest {
  const rs = dedupe(rows).filter((r) => r.value > 0);
  const newest = (type: FieldTestRow["type"]) => {
    const hit = rs.filter((r) => r.type === type).sort((a, b) => b.date.localeCompare(a.date))[0];
    return hit ? { value: r2(hit.value), date: hit.date, source: SOURCE_LABEL[hit.source] } : null;
  };
  const byDate = new Map<string, { left?: number; right?: number }>();
  for (const r of rs) {
    if (r.type !== "cod_505_left" && r.type !== "cod_505_right") continue;
    const d = byDate.get(r.date) ?? {};
    if (r.type === "cod_505_left") d.left = r.value; else d.right = r.value;
    byDate.set(r.date, d);
  }
  const both = [...byDate.entries()].filter(([, d]) => d.left != null && d.right != null).sort((a, b) => b[0].localeCompare(a[0]));
  const cod = both[0];
  const def = deficitDays(rs).at(-1) ?? null;
  return {
    sprint10: newest("sprint_10m"),
    sprint30: newest("sprint_30m"),
    cod505: cod ? { left: r2(cod[1].left!), right: r2(cod[1].right!), mean: r2((cod[1].left! + cod[1].right!) / 2), date: cod[0] } : null,
    split10to30: splitDays(rs).at(-1) ?? null,
    codDeficit: def,
  };
}

/** Per day with both a 10 m and a 30 m time (30 m slower): the 10 → 30 m split and its average speed. The 30 m
 *  run's own 10 m split wins when it was timed (2026-12-08): the day's best 10 m can come from another run. */
function splitDays(rs: FieldTestRow[]): Array<{ date: string; value: number; kmh: number; sprint10: number; sprint30: number }> {
  const days = new Map<string, { s10?: number; s30?: number; own10?: number }>();
  for (const r of rs) {
    if (r.type !== "sprint_10m" && r.type !== "sprint_30m") continue;
    const d = days.get(r.date) ?? {};
    if (r.type === "sprint_10m") d.s10 = r.value;
    else { d.s30 = r.value; if (r.split10 != null && r.split10 > 0 && r.split10 < r.value) d.own10 = r.split10; }
    if (d.own10 != null) d.s10 = d.own10;
    days.set(r.date, d);
  }
  return [...days.entries()]
    .filter(([, d]) => d.s10 != null && d.s30 != null && d.s30 > d.s10)
    .map(([date, d]) => {
      const split = d.s30! - d.s10!;
      return { date, value: r2(split), kmh: Math.round((20 / split) * 3.6 * 10) / 10, sprint10: r2(d.s10!), sprint30: r2(d.s30!) };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Team rows → sprint_10m and cod_505 signals (with a dated series for the trend). */
export function reduceFieldTests(rows: FieldTestRow[]): Map<string, AthleteSignalSet> {
  const out = new Map<string, AthleteSignalSet>();
  const byPlayer = new Map<string, FieldTestRow[]>();
  for (const r of rows) (byPlayer.get(r.playerId) ?? byPlayer.set(r.playerId, []).get(r.playerId)!).push(r);
  for (const [pid, rs] of byPlayer) {
    const latest = latestFieldTests(rs);
    const set: AthleteSignalSet = {};
    const clean = dedupe(rs).filter((r) => r.value > 0);
    if (latest.sprint10) {
      const series = clean.filter((r) => r.type === "sprint_10m").sort((a, b) => a.date.localeCompare(b.date)).map((r) => ({ date: r.date, value: r2(r.value) }));
      set.sprint_10m = { value: latest.sprint10.value, unit: "s", source: latest.sprint10.source, date: latest.sprint10.date, sampleSize: 1, series } satisfies MetricSample;
    }
    if (latest.cod505) {
      const days = new Map<string, number[]>();
      for (const r of clean) if (r.type === "cod_505_left" || r.type === "cod_505_right") (days.get(r.date) ?? days.set(r.date, []).get(r.date)!).push(r.value);
      const series = [...days.entries()].filter(([, v]) => v.length === 2).sort((a, b) => a[0].localeCompare(b[0])).map(([date, v]) => ({ date, value: r2((v[0] + v[1]) / 2) }));
      set.cod_505 = { value: latest.cod505.mean, unit: "s", source: "Test day", date: latest.cod505.date, sampleSize: 2, series } satisfies MetricSample;
    }
    if (latest.codDeficit) {
      const series = deficitDays(clean).map((d) => ({ date: d.date, value: d.value }));
      set.cod_deficit = { value: latest.codDeficit.value, unit: "s", source: "Test day · 505 − 10 m", date: latest.codDeficit.date, sampleSize: 3, series } satisfies MetricSample;
    }
    if (Object.keys(set).length) out.set(pid, set);
  }
  return out;
}

/** Both stores for a team (or one player), as FieldTestRows. Best-effort: a failed store reads as empty. */
export async function loadFieldTestRows(sb: SupabaseClient, teamId: string, playerId?: string): Promise<FieldTestRow[]> {
  const out: FieldTestRow[] = [];
  try {
    const ft = await fetchAllPages<{ id: string; player_id: string; test_date: string | null; test_type: string; result_value: number | string | null; split_10m_s: number | string | null }>((from, to) => {
      let q = sb.from("player_fitness_test").select("id, player_id, test_date, test_type, result_value, split_10m_s")
        .eq("team_id", teamId).in("test_type", [...FIELD_TEST_TYPES]);
      if (playerId) q = q.eq("player_id", playerId);
      return q.order("id").range(from, to);
    });
    for (const r of ft) {
      const v = fin(r.result_value);
      if (v == null || !r.test_date) continue;
      const split10 = fin(r.split_10m_s);
      out.push({ playerId: r.player_id, date: r.test_date.slice(0, 10), type: r.test_type as FieldTestRow["type"], value: v, source: "test_day", ...(split10 != null ? { split10 } : {}) });
    }
  } catch { /* store unavailable → no test-day rows */ }
  try {
    let aq = sb.from("physical_assessments").select("id, player_id, assessment_date").eq("team_id", teamId);
    if (playerId) aq = aq.eq("player_id", playerId);
    const { data: assessments } = await aq.limit(1000);
    const meta = new Map(((assessments ?? []) as Array<{ id: string; player_id: string; assessment_date: string | null }>).map((a) => [a.id, a]));
    const ids = [...meta.keys()];
    for (let i = 0; i < ids.length; i += 200) {
      const { data } = await sb.from("physical_assessment_metrics").select("assessment_id, metric_code, value")
        .in("assessment_id", ids.slice(i, i + 200)).in("metric_code", Object.keys(ASSESSMENT_CODE));
      for (const m of (data ?? []) as Array<{ assessment_id: string; metric_code: string; value: number | string | null }>) {
        const a = meta.get(m.assessment_id);
        const v = fin(m.value);
        if (!a?.assessment_date || v == null) continue;
        out.push({ playerId: a.player_id, date: a.assessment_date.slice(0, 10), type: ASSESSMENT_CODE[m.metric_code], value: v, source: "assessment" });
      }
    }
  } catch { /* store unavailable → no assessment rows */ }
  return out;
}
