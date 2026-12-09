/**
 * src/lib/micropulse/loadPlan/forTeam.ts
 *
 * Shared team load-plan assembly. Gathers everything buildLoadPlan needs for a
 * team on a given date — active players, the microcycle (MD) context from Week
 * setup, the 120-day GPS window, today's readiness, recent RPE — and returns the
 * computed LoadPlan plus the readiness rows the caller may need.
 *
 * Extracted from /api/coach/load-plan so the coach Pre-session report AND the
 * player-facing "today's expected load" card read from ONE source and can never
 * disagree. The coach route layers topAttention/readinessSummary on top; the
 * player route takes its own perPlayer slice.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildLoadPlan, type LoadRow, type LoadPlan } from "@/lib/micropulse/loadPlan";

export type ReadinessRow = {
  player_id: string;
  full_name: string | null;
  final_color: string | null;
  final_reason: string | null;
  total_score: number | null;
  fatigue_energy: number | null;
  sleep_quality: number | null;
  sleep_duration: number | null;
  stress_mood: number | null;
  muscle_soreness: number | null;
};

export type LoadPlanForTeam = {
  plan: LoadPlan;
  readinessRows: ReadinessRow[];
  readiness: { green: number; yellow: number; red: number } | null;
};

function addDaysISO(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Canonical Week-setup intent → MD mapping (matches the Week setup dropdown).
const MD_OF: Record<string, string> = {
  FORCE_LIGHT: "MD-5", FORCE: "MD-4", NEURAL_VELOCITY: "MD-3", VELOCITY: "MD-2", POLISH_CALM: "MD-2", ACTIVATION: "MD-1",
};

/** A Week-setup intent token → MD context (mdDay / dayType / focus). */
export function intentToMd(intentRaw: string | null | undefined): { mdDay: string | null; dayType: string | null; focus: string | null } {
  const intent = String(intentRaw ?? "").toUpperCase();
  if (!intent) return { mdDay: null, dayType: null, focus: null };
  if (intent === "GAME") return { mdDay: "MD", dayType: "GAME", focus: null };
  if (intent === "OFF" || intent === "RECOVERY") return { mdDay: null, dayType: "OFF", focus: null };
  if (MD_OF[intent]) return { mdDay: MD_OF[intent], dayType: null, focus: intent };
  return { mdDay: null, dayType: null, focus: null };
}

/**
 * The MD label the Micro cycle (Week setup grid) shows for a day: the calendar distance to the nearest match IN
 * THAT WEEK (MD-x before it, MD+x after it, MD on it), null in a week without a match. Mirrors WeekSetupView's
 * mdLabelForDay, so every reader of the microcycle names the day the way the coach sees it. The day's intent
 * (FORCE / VELOCITY / …) is what is trained; this is where the day sits — they differ when the coach moves a
 * session type off its usual slot (e.g. VELOCITY on a Wednesday before a Saturday game = MD-3, not MD-2).
 */
export function calendarMdLabel(weekStart: string, idx: number, matchDates: string[]): string | null {
  const weekEnd = addDaysISO(weekStart, 6);
  const inWeek = [...new Set(matchDates.filter((d) => d >= weekStart && d <= weekEnd))].sort();
  if (!inWeek.length) return null;
  const day = addDaysISO(weekStart, idx);
  const diff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
  if (inWeek.includes(day)) return "MD";
  const next = inWeek.find((m) => m > day);
  if (next) return `MD-${diff(day, next)}`;
  const prev = [...inWeek].reverse().find((m) => m < day);
  return prev ? `MD+${diff(prev, day)}` : null;
}

/** The team's fixtures (match_schedule, the canonical store) between two dates. */
async function matchDatesBetween(sb: SupabaseClient, teamId: string, from: string, to: string): Promise<string[]> {
  try {
    const { data } = await sb.from("match_schedule").select("match_date").eq("team_id", teamId).gte("match_date", from).lte("match_date", to);
    return ((data ?? []) as Array<{ match_date: string | null }>).map((r) => String(r.match_date ?? "").slice(0, 10)).filter(Boolean);
  } catch { return []; }
}

/** Monday of the session week (UTC) + weekday index (Mon=0..Sun=6). */
function weekStartAndIdx(sessionDate: string): { weekStart: string; idx: number } {
  const sd = new Date(sessionDate + "T00:00:00Z");
  const dow = sd.getUTCDay(); // 0=Sun..6=Sat
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(sd); monday.setUTCDate(sd.getUTCDate() + mondayOffset);
  return { weekStart: monday.toISOString().slice(0, 10), idx: dow === 0 ? 6 : dow - 1 };
}

/**
 * Resolve today's MD context for a team/date. PRIMARY: the coach's Week setup
 * (coach_week_setup.no_match_intents[weekdayIndex]). FALLBACK: the legacy
 * v_training_day_context. Returns nulls when nothing is set.
 */
export async function resolveMdContext(
  sb: SupabaseClient, teamId: string, sessionDate: string,
): Promise<{ mdDay: string | null; dayType: string | null; focus: string | null }> {
  let out: { mdDay: string | null; dayType: string | null; focus: string | null } = { mdDay: null, dayType: null, focus: null };
  try {
    const { weekStart, idx } = weekStartAndIdx(sessionDate);
    const { data: cws } = await sb
      .from("coach_week_setup").select("no_match_intents")
      .eq("team_id", teamId).eq("week_start_date", weekStart).maybeSingle();
    const intents = (cws as { no_match_intents: string[] | null } | null)?.no_match_intents;
    const intent = Array.isArray(intents) && intents.length === 7 ? intents[idx] : null;
    if (intent) {
      const m = intentToMd(intent);
      // In a match week the day's MD is where it sits on the calendar (as the Micro cycle shows it); the intent
      // stays the focus. OFF / GAME keep their own meaning.
      if (m.mdDay && m.dayType == null) {
        const cal = calendarMdLabel(weekStart, idx, await matchDatesBetween(sb, teamId, weekStart, addDaysISO(weekStart, 6)));
        if (cal && cal !== "MD") m.mdDay = cal;
      }
      if (m.mdDay || m.dayType) out = m;
    }
  } catch { /* fall through to legacy */ }

  if (!out.mdDay && !out.dayType) {
    try {
      const { data: wsIds } = await sb.from("week_setups").select("id").eq("team_id", teamId);
      const ids = (wsIds ?? []).map((w) => (w as { id: string }).id);
      if (ids.length > 0) {
        const { data: ctx } = await sb
          .from("v_training_day_context").select("md_day, week_setup_id")
          .in("week_setup_id", ids).eq("date", sessionDate).limit(1).maybeSingle();
        if (ctx) out = { ...out, mdDay: (ctx as { md_day: string | null }).md_day ?? null };
      }
    } catch { /* no MD context */ }
  }
  return out;
}

/**
 * Historical dates that were the SAME MD-day as `mdLabel` for this team (from
 * Week-setup history), within `lookbackDays` before `sessionDate`. Used to
 * anchor a player's "your usual MD-4" number to the same session type.
 */
export async function sameMdDayDates(
  sb: SupabaseClient, teamId: string, mdLabel: string, sessionDate: string, lookbackDays = 180,
): Promise<string[]> {
  if (!mdLabel) return [];
  const since = addDaysISO(sessionDate, -lookbackDays);
  const { data: rows } = await sb
    .from("coach_week_setup").select("week_start_date, no_match_intents")
    .eq("team_id", teamId).gte("week_start_date", addDaysISO(since, -7)).lte("week_start_date", sessionDate);
  const out: string[] = [];
  // Same reading as resolveMdContext: in a match week the calendar MD, otherwise the intent's.
  const matches = await matchDatesBetween(sb, teamId, addDaysISO(since, -7), addDaysISO(sessionDate, 7));
  for (const r of (rows ?? []) as Array<{ week_start_date: string | null; no_match_intents: string[] | null }>) {
    const ws = r.week_start_date;
    const intents = r.no_match_intents;
    if (!ws || !Array.isArray(intents) || intents.length !== 7) continue;
    for (let idx = 0; idx < 7; idx++) {
      const m = intentToMd(intents[idx]);
      const cal = m.mdDay && m.dayType == null ? calendarMdLabel(ws, idx, matches) : null;
      if ((cal && cal !== "MD" ? cal : m.mdDay) !== mdLabel) continue;
      const d = addDaysISO(ws, idx);
      if (d >= since && d < sessionDate) out.push(d);
    }
  }
  return out;
}

/**
 * Build the LoadPlan for a team on `sessionDate`. Returns null when the team has
 * no active players. Throws on a GPS read error (callers map to 500). `overrides`
 * lets a caller force the MD context (the coach dashboard passes its already-
 * resolved MD via query params); omit for the auto-resolved microcycle.
 */
export async function buildLoadPlanForTeam(
  sb: SupabaseClient,
  teamId: string,
  sessionDate: string,
  overrides?: { mdDay?: string | null; dayType?: string | null; focus?: string | null },
): Promise<LoadPlanForTeam | null> {
  const today = new Date().toISOString().slice(0, 10);

  // Players on the team.
  const { data: players } = await sb.from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true);
  const playerIds = (players ?? []).map((p) => String((p as { id: string }).id));
  const nameById = new Map<string, string>();
  for (const p of (players ?? []) as Array<{ id: string; full_name: string | null }>) nameById.set(String(p.id), (p.full_name ?? "—").trim());
  if (playerIds.length === 0) return null;

  // MD context (shared resolver) — caller overrides win (the dashboard passes
  // its already-resolved MD via query params).
  const resolved = await resolveMdContext(sb, teamId, sessionDate);
  const mdDay = overrides?.mdDay ?? resolved.mdDay;
  const dayType = overrides?.dayType ?? resolved.dayType;
  const focus = overrides?.focus ?? resolved.focus;
  const daysSincePrev: number | null = null;
  const daysToNext: number | null = null;

  // GPS over the lookback window (120 days). PostgREST caps a response at 1000
  // rows, so page through with .range() and assemble the full set.
  const from = addDaysISO(sessionDate, -120);
  // buildLoadPlan needs ONE bit from raw_payload_json — the previous-club (pre-
  // transfer) flag — to keep those rows per-player while excluding them from team
  // aggregates (matchRef, teamAcwr, baseline). Read it from the `is_previous_club`
  // column, never from the JSON: pulling the full raw_payload_json was ~11 MB for
  // a 120-day squad window (the Pre-session report hung on "Loading"), and even
  // `raw_payload_json->>previous_club` detoasts every ~11 KB blob. isPrevClubRow
  // still reads raw_payload_json.previous_club, so we rebuild a minimal
  // { previous_club } object per row below.
  const SELECT_COLS = "player_id, date, source, total_distance, total_player_load, velocity_band5_total_distance, velocity_band6_total_distance, accel_b2_3_tot_effs_gen2, decel_b2_3_tot_effs_gen2, ima_fr_band58_total_distance, ima_fr_ge18_mp_total_distance, ima_accel, ima_decel, jumps, ima_cod_left_high, ima_cod_left_medium, ima_cod_left_low, ima_cod_right_high, ima_cod_right_medium, ima_cod_right_low, high_speed_distance, sprint_distance, accel_decel_efforts, is_previous_club";
  const PAGE = 1000;
  const loadRows: Array<Record<string, unknown>> = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data: page, error: loadErr } = await sb
      .from("player_external_load_daily")
      .select(SELECT_COLS)
      .in("source", ["catapult", "manual", "titan", "kinexon"])
      .in("player_id", playerIds)
      .gte("date", from)
      .lte("date", sessionDate)
      .order("date")
      .range(offset, offset + PAGE - 1);
    if (loadErr) throw new Error(loadErr.message);
    if (!page || page.length === 0) break;
    // Reshape the `is_previous_club` flag back into the minimal raw_payload_json
    // shape isPrevClubRow expects, so the per-player-vs-team split is unchanged.
    for (const r of page as Array<Record<string, unknown>>) {
      const { is_previous_club: prev, ...rest } = r;
      loadRows.push({ ...rest, raw_payload_json: prev === true ? { previous_club: "true" } : null });
    }
    if (page.length < PAGE) break;
  }

  // Squad readiness check-ins today (canonical v8 view). Only meaningful for today.
  let readiness: { green: number; yellow: number; red: number } | null = null;
  let readinessRows: ReadinessRow[] = [];
  if (sessionDate === today) {
    try {
      const { data: rd } = await sb
        .from("v_coach_readiness_today_v8")
        .select("player_id, full_name, final_color, final_reason, total_score, fatigue_energy, sleep_quality, sleep_duration, stress_mood, muscle_soreness")
        .eq("team_id", teamId)
        .eq("entry_date", sessionDate);
      const seen = new Set<string>();
      readinessRows = ((rd ?? []) as ReadinessRow[]).filter((r) => {
        if (seen.has(r.player_id)) return false;
        seen.add(r.player_id);
        return true;
      });
      if (readinessRows.length > 0) {
        const r = { green: 0, yellow: 0, red: 0 };
        for (const row of readinessRows) {
          const c = String(row.final_color ?? "").toLowerCase();
          if (c === "green") r.green++; else if (c === "yellow") r.yellow++; else if (c === "red") r.red++;
        }
        if (r.green + r.yellow + r.red > 0) readiness = r;
      }
    } catch { /* readiness optional */ }
  }

  // Recent RPE pattern (last 4 weeks, real submissions before today).
  let recentRpe: { avgRpe: number | null; avgDuration: number | null; n: number } | null = null;
  try {
    const rpeFrom = addDaysISO(sessionDate, -28);
    const { data: rpeRows } = await sb
      .from("session_rpe_entries")
      .select("rpe, duration_minutes, is_imputed")
      .eq("team_id", teamId)
      .gte("session_date", rpeFrom)
      .lt("session_date", sessionDate);
    const real = ((rpeRows ?? []) as Array<{ rpe: number | null; duration_minutes: number | null; is_imputed: boolean | null }>)
      .filter((r) => !r.is_imputed && r.rpe != null);
    if (real.length > 0) {
      const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
      const rpes = real.map((r) => Number(r.rpe)).filter((v) => Number.isFinite(v) && v > 0);
      const durs = real.map((r) => Number(r.duration_minutes)).filter((v) => Number.isFinite(v) && v > 0);
      recentRpe = { avgRpe: avg(rpes), avgDuration: avg(durs), n: real.length };
    }
  } catch { /* RPE target is optional */ }

  const plan = buildLoadPlan({
    sessionDate,
    mdDay,
    dayType,
    focus,
    daysSincePrev,
    daysToNext,
    rows: (loadRows as unknown as LoadRow[]),
    nameById,
    readiness,
    recentRpe,
  });

  return { plan, readinessRows, readiness };
}
