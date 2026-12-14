/**
 * The strength session's MD day from the coach's week plan (2026-12-14). Pure, except the one read `fetchWeekIntents`.
 *
 * Before this, the strength engine counted its own MD day from the fixtures around today, and a match two days ago
 * beat a match five days ahead. Breiðablik's Monday 14 Dec (friendly Sat 12, next Sat 19) was MD+2 on the phone and
 * the gym TV while the week plan said MD-5 (FORCE_LIGHT), the coach's call. Now a training day the coach has set in a
 * week with a match takes the MD day the Micro cycle shows (`calendarMdLabel`, the same rule as the load plan and
 * "Did we do enough?"). The coach decides last.
 *
 * Not changed: the day after a match stays MD+1 and the match day stays off (the caller checks those first); OFF /
 * GAME / no intent, and weeks without a match, keep the engine's own count. A label the strength engine has no day
 * for (MD-6, MD+5) is left to the engine too.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { calendarMdLabel, intentToMd } from "@/lib/micropulse/loadPlan/forTeam";
import type { MdContext } from "./types";

const STRENGTH_MD = new Set<MdContext>(["MD-5", "MD-4", "MD-3", "MD-2", "MD-1", "MD+1", "MD+2", "MD+3", "MD+4"]);

/** Monday of the date's week (UTC) and the weekday index (Mon = 0 … Sun = 6). */
export function weekOf(iso: string): { weekStart: string; idx: number } {
  const d = new Date(`${iso}T00:00:00Z`);
  const dow = d.getUTCDay();
  const idx = dow === 0 ? 6 : dow - 1;
  d.setUTCDate(d.getUTCDate() - idx);
  return { weekStart: d.toISOString().slice(0, 10), idx };
}

/**
 * The MD day the coach's week plan gives today, or null when the engine's own count should decide.
 * `intents` = coach_week_setup.no_match_intents of today's week (Mon … Sun); `matchDates` = the team's fixtures
 * (at least the whole week).
 */
export function weekPlanMd(todayIso: string, intents: unknown, matchDates: string[]): MdContext | null {
  if (!Array.isArray(intents) || intents.length !== 7) return null;
  const { weekStart, idx } = weekOf(todayIso);
  const intent = intentToMd(typeof intents[idx] === "string" ? intents[idx] : null);
  if (!intent.mdDay || intent.dayType != null) return null; // OFF / GAME / nothing set
  const cal = calendarMdLabel(weekStart, idx, matchDates);
  if (!cal || cal === "MD") return null; // no match this week (the no-match week rule decides), or match day
  return STRENGTH_MD.has(cal as MdContext) ? (cal as MdContext) : null;
}

/** The coach's day intents for the week (coach_week_setup.no_match_intents), null when none or on a read error.
 *  Only the intents: the week's season phase is read through `resolveWeekPhase`, never here. */
export async function fetchWeekIntents(sb: SupabaseClient, teamId: string, weekStart: string): Promise<unknown> {
  try {
    const { data } = await sb.from("coach_week_setup").select("no_match_intents")
      .eq("team_id", teamId).eq("week_start_date", weekStart).maybeSingle();
    return (data as { no_match_intents?: unknown } | null)?.no_match_intents ?? null;
  } catch {
    return null;
  }
}
