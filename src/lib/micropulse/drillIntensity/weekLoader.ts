/**
 * Reads the week view (week.ts): every drill run (loadDrillIntensity) plus each run day's goal — sessionEnough's
 * resolveDayTypes (Meso activation/top-up → Week setup stimulus → Meso stimulus → MD+1 top-up), else the MD day's
 * type from plannedSessionLoad for hard days (MD-2 and earlier). MD day from the fixtures. Team-scoped reads only.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fixtureOffset, resolveDayTypes } from "@/lib/micropulse/sessionEnough/loader";
import { labelForOffset } from "@/lib/micropulse/periodization/periodizationModel";
import { planSessionLoad } from "@/lib/micropulse/plannedSessionLoad";
import { loadDrillIntensity } from "./loader";
import { buildDrillWeeks, type DrillWeek, type WeekDayInput } from "./week";

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export async function loadDrillWeeks(sb: SupabaseClient, teamId: string): Promise<DrillWeek[]> {
  const intensity = await loadDrillIntensity(sb, teamId);
  const dates = [...new Set(intensity.drills.flatMap((d) => d.runs.map((r) => r.date)))].sort();
  if (!dates.length) return [];
  const { data: sched } = await sb.from("match_schedule").select("match_date")
    .eq("team_id", teamId).gte("match_date", addDays(dates[0], -14)).lte("match_date", addDays(dates[dates.length - 1], 14));
  const matches = [...new Set(((sched ?? []) as Array<{ match_date: string }>).map((m) => m.match_date))].sort();
  const matchSet = new Set(matches);
  const labels = new Map(dates.map((d) => { const off = fixtureOffset(d, matches); return [d, off == null ? null : labelForOffset(off)]; }));
  const types = await resolveDayTypes(sb, teamId, dates.map((d) => ({ date: d, mdLabel: labels.get(d) ?? null })));
  const days: WeekDayInput[] = dates.map((date) => {
    const mdLabel = labels.get(date) ?? null;
    const t = types.get(date);
    let goal = t?.dayType ?? null, goalSource = t?.source ?? null;
    if (!goal && mdLabel) {
      const p = planSessionLoad({ mdDay: mdLabel, dayType: null, focus: null });
      const off = Number(mdLabel.replace("MD", "")) || 0;
      if (p.applicable && off <= -2) { goal = p.loadType; goalSource = "md"; }
    }
    return { date, mdLabel, goal, goalSource, match: matchSet.has(date) };
  });
  return buildDrillWeeks(intensity.drills, days);
}
