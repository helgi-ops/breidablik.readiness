/**
 * /api/coach/load-verdict?date=YYYY-MM-DD
 *
 * The explainability synthesis over Load Intelligence (spec step 2). Returns one
 * plain-language load verdict for the team + per-player exceptions, by feeding
 * the existing signal libs' outputs into the pure `loadVerdict` synthesis.
 *
 * The BAND comes from the one load-spike engine (`loadTeamSpikes`, lib/micropulse/spike) — this
 * week vs his own EWMA-28 base and his own week-to-week swing. `computeFosterMetrics` (monotony)
 * and the pure `computeLoadVerdict` add tiles and words. Braking / HSR / HID / metabolic are expressed as a
 * recent-peak-vs-28-day-baseline z (no existing lib returns those in z form).
 * Coach/staff only (same auth pattern as ksi-report).
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { computeFosterMetrics } from "@/lib/micropulse/foster";
import { computeLoadVerdict, type LoadVerdictInput, type LoadVerdict } from "@/lib/micropulse/loadVerdict";
import { resolveCapabilities } from "@/lib/micropulse/interpretation/resolveCapabilities";
import { DIMENSIONS } from "@/lib/micropulse/interpretation/registry";
import { computeIntensityVerdict, type IntensityVerdict } from "@/lib/micropulse/intensityVerdict";
import { oneRowPerDate } from "@/lib/micropulse/load/oneRowPerDate";
import { loadTeamSpikes } from "@/lib/micropulse/spike/loader";
import { SPIKE_CITATIONS, type PlayerSpike } from "@/lib/micropulse/spike";
import { verifiedUserForToken } from "@/lib/notifications/auth";

export const runtime = "nodejs";


async function authenticate(req: NextRequest) {
  const supabase = getSupabase();
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return { error: "Missing auth", status: 401 } as const;
  const userRes = { user: await verifiedUserForToken(supabase, token) };
  if (!userRes?.user) return { error: "Invalid token", status: 401 } as const;
  const { data: prof } = await supabase.from("profiles").select("team_id, role").eq("id", userRes.user.id).maybeSingle();
  const role = String(prof?.role ?? "").toUpperCase();
  if (!["COACH", "ADMIN", "STAFF"].includes(role)) return { error: "Coach role required", status: 403 } as const;
  const teamId = prof?.team_id as string | null;
  if (!teamId) return { error: "Coach not linked to team", status: 400 } as const;
  return { teamId, supabase } as const;
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : null);
const isIso = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}

type Row = { date: string; source: string | null; pl: number | null; decel: number | null; accel: number | null; hsr: number | null; dist: number | null; metabolic: number | null; plPerMin: number | null; hml: number | null; imaAccel: number | null; imaDecel: number | null; imaTotal: number | null };

/** Recent-peak (last 7d) vs 28-day baseline z. null when baseline too thin. */
function spikeZ(rows: Row[], pick: (r: Row) => number | null, date: string): { value: number | null; z: number | null } {
  const recentFrom = addDays(date, -6), baseFrom = addDays(date, -34), baseTo = addDays(date, -7);
  const recent = rows.filter((r) => r.date >= recentFrom && r.date <= date).map(pick).filter((v): v is number => v != null && v > 0);
  const base = rows.filter((r) => r.date >= baseFrom && r.date <= baseTo).map(pick).filter((v): v is number => v != null && v > 0);
  if (!recent.length) return { value: null, z: null };
  const value = Math.max(...recent);
  if (base.length < 8) return { value: Math.round(value * 10) / 10, z: null };
  const mean = base.reduce((a, b) => a + b, 0) / base.length;
  const sd = Math.sqrt(base.reduce((a, b) => a + (b - mean) ** 2, 0) / base.length);
  const z = sd > 0 ? Math.round(((value - mean) / sd) * 10) / 10 : null;
  return { value: Math.round(value * 10) / 10, z };
}

/** Foster monotony for a 7-day window ending `end`. */
function monotonyFor(rows: Row[], end: string): number | null {
  const from = addDays(end, -6);
  const loads = rows.filter((r) => r.date >= from && r.date <= end).map((r) => ({ date: r.date, load: r.pl ?? 0 }));
  return computeFosterMetrics(loads).monotony;
}

/** All external-load sources (vendor-neutral), paged past PostgREST's 1000-row cap (was `.limit(8000)`, unpaged). */
async function readLoadPaged(sb: ReturnType<typeof getSupabase>, teamId: string, from: string, to: string) {
  const out: Array<Record<string, unknown>> = [];
  for (let off = 0; off < 50_000; off += 1000) {
    const { data, error } = await sb.from("player_external_load_daily")
      // catapult (football GPS), titan (basketball IMU), kinexon, wimu, manual overrides — deduped per player-date
      // below (manual wins). Sources without a column simply read null.
      .select("player_id, date, source, total_player_load, decelerations, accelerations, high_speed_distance, total_distance, metabolic_power, player_load_per_minute, high_metabolic_load_distance_m, ima_accel, ima_decel, ima_total")
      .eq("team_id", teamId).gte("date", from).lte("date", to)
      .order("player_id").order("date").range(off, off + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as Array<Record<string, unknown>>));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

const SEVERITY: Record<LoadVerdict["band"], number> = { SPIKING: 3, BUILDING: 2, UNDER: 1, SUSTAINABLE: 0 };

export async function GET(req: NextRequest) {
  const ctx = await authenticate(req);
  if ("error" in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  const { supabase, teamId } = ctx;

  const url = new URL(req.url);
  const dateParam = url.searchParams.get("date");
  const date = dateParam && isIso(dateParam) ? dateParam : new Date().toISOString().slice(0, 10);
  const from = addDays(date, -34);

  const [playersRes, loadRows, spikes, caps] = await Promise.all([
    supabase.from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true),
    readLoadPaged(supabase, teamId, from, date),
    loadTeamSpikes(supabase, teamId, date).catch(() => null),
    // Capability-driven confidence: which of the 5 interpretation dimensions this
    // club's signals actually support over the window (data, not tier). Same engine
    // for every tier; lower tiers simply cover fewer dimensions (shown honestly).
    resolveCapabilities(supabase, teamId, { from, to: date }),
  ]);
  if (playersRes.error) return NextResponse.json({ error: playersRes.error.message }, { status: 500 });

  const players = (playersRes.data ?? []) as Array<{ id: string; full_name: string | null }>;
  const byPlayer = new Map<string, Row[]>();
  for (const r of loadRows) {
    const id = String(r.player_id);
    if (!byPlayer.has(id)) byPlayer.set(id, []);
    byPlayer.get(id)!.push({ date: String(r.date), source: r.source == null ? null : String(r.source), pl: num(r.total_player_load), decel: num(r.decelerations), accel: num(r.accelerations), hsr: num(r.high_speed_distance), dist: num(r.total_distance), metabolic: num(r.metabolic_power), plPerMin: num(r.player_load_per_minute), hml: num(r.high_metabolic_load_distance_m), imaAccel: num(r.ima_accel), imaDecel: num(r.ima_decel), imaTotal: num(r.ima_total) });
  }

  // `figures` surfaces the already-computed per-player numbers the GPS-only Today
  // Load Summary cards render (body load · ACWR · HSR). No new signal — just the
  // values this loop already derives, exposed so the card needn't recompute them.
  type PlayerFigures = { acwr: number | null; bodyLoad: number | null; hsr: number | null; hsrDeltaPct: number | null };
  // Decel + IMA intelligence readouts for the detail view (which movement
  // variables are elevated/spiking), recent-peak vs 28d baseline — same spikeZ
  // the verdict uses, so the drill-down agrees with the band.
  type SZ = { value: number | null; z: number | null };
  type PlayerSignals = {
    decel: SZ; accel: SZ; adRatio: number | null;
    loadProfile: "eccentric" | "concentric" | "balanced" | null;
    ima: { accel: SZ; decel: SZ; total: SZ };
  };
  const perPlayer: Array<{ player_id: string; name: string; verdict: LoadVerdict; intensity: IntensityVerdict; figures: PlayerFigures; signals: PlayerSignals; spike: PlayerSpike | null }> = [];
  const spikeBy = new Map((spikes?.players ?? []).map((x) => [x.playerId, x.spike]));
  const squadReturn = spikes?.summary.squadReturn ?? null;
  for (const p of players) {
    // One row per player-date across sources (manual correction wins), then sort.
    const rows = oneRowPerDate(byPlayer.get(p.id) ?? []).sort((a, b) => a.date.localeCompare(b.date));
    if (!rows.length) continue;
    const spike: PlayerSpike | null = spikeBy.get(p.id) ?? null;
    if (!rows.some((r) => (r.pl ?? 0) > 0 || (r.dist ?? 0) > 0)) continue; // no real sessions in window — skip

    const thisMono = monotonyFor(rows, date);
    const lastMono = monotonyFor(rows, addDays(date, -7));
    const braking = spikeZ(rows, (r) => r.decel, date);
    const hsr = spikeZ(rows, (r) => r.hsr, date);
    const hid = spikeZ(rows, (r) => (r.hsr != null && r.dist != null && r.dist > 0 ? (r.hsr / r.dist) * 100 : null), date);
    const metabolic = spikeZ(rows, (r) => r.metabolic, date);

    const input: LoadVerdictInput = {
      subject: { name: (p.full_name ?? "—").trim().split(" ")[0] },
      spike,
      braking, hsr, hid, metabolic,
      monotony: { monotony: thisMono, strain: null, rising: thisMono != null && lastMono != null && thisMono > lastMono },
    };
    // Capability-driven intensity verdict: work rate vs his OWN usual day. Primary
    // PL/min, corroborated by HML + HSR (di Prampero metabolic_power excluded). The
    // baseline is the window's prior session-days; confidence degrades when fewer
    // signals are present (Core covers fewer than Pro). Reuses flagAgainstBaseline.
    const todayRow = rows.find((r) => r.date === date) ?? null;
    const histRows = rows.filter((r) => r.date < date);
    const series = (pick: (r: Row) => number | null) => histRows.map(pick).filter((x): x is number => x != null && Number.isFinite(x));
    const intensity = computeIntensityVerdict({
      playerId: p.id,
      firstName: (p.full_name ?? "—").trim().split(" ")[0],
      today: { pl_per_min: todayRow?.plPerMin ?? null, hml: todayRow?.hml ?? null, hsr: todayRow?.hsr ?? null },
      history: { pl_per_min: series((r) => r.plPerMin), hml: series((r) => r.hml), hsr: series((r) => r.hsr) },
    });

    // Headline figures for the GPS-only Load Summary card. Body load / HSR take
    // today's row, else the most recent session in the window (rows are sorted
    // ascending). HSR delta is today vs the player's own prior-window mean.
    const recentRow = todayRow ?? rows[rows.length - 1] ?? null;
    const hsrHist = series((r) => r.hsr);
    const hsrMean = hsrHist.length ? hsrHist.reduce((a, b) => a + b, 0) / hsrHist.length : null;
    const hsrNow = recentRow?.hsr ?? null;
    const hsrDeltaPct = hsrNow != null && hsrMean != null && hsrMean > 0
      ? Math.round(((hsrNow - hsrMean) / hsrMean) * 100)
      : null;
    const figures: PlayerFigures = {
      // "Load vs his usual" — the spike engine's PlayerLoad ratio (this week ÷ his EWMA-28), the one ratio in the app.
      acwr: spike?.metrics.find((m) => m.metric === "player_load")?.ratio ?? null,
      bodyLoad: recentRow?.pl ?? null,
      hsr: hsrNow,
      hsrDeltaPct,
    };

    // Decel + IMA intelligence — recent-peak vs 28d baseline (same spikeZ the
    // verdict uses). Lets the detail view show which movement variables are
    // elevated/spiking; accel:decel ratio → load profile (braking vs push).
    const decelSig = spikeZ(rows, (r) => r.decel, date);
    const accelSig = spikeZ(rows, (r) => r.accel, date);
    const adRatio = recentRow?.accel != null && recentRow?.decel != null && recentRow.decel > 0
      ? Math.round((recentRow.accel / recentRow.decel) * 100) / 100
      : null;
    const loadProfile: PlayerSignals["loadProfile"] = adRatio == null
      ? null
      : adRatio < 0.9 ? "eccentric" : adRatio > 1.1 ? "concentric" : "balanced";
    const signals: PlayerSignals = {
      decel: decelSig,
      accel: accelSig,
      adRatio,
      loadProfile,
      ima: {
        accel: spikeZ(rows, (r) => r.imaAccel, date),
        decel: spikeZ(rows, (r) => r.imaDecel, date),
        total: spikeZ(rows, (r) => r.imaTotal, date),
      },
    };

    perPlayer.push({ player_id: p.id, name: (p.full_name ?? "—").trim(), verdict: computeLoadVerdict(input), intensity, figures, signals, spike });
  }

  // ── Team verdict: squad-level band + named per-player exceptions ──
  const n = perPlayer.length || 1;
  const counts = { SPIKING: 0, BUILDING: 0, UNDER: 0, SUSTAINABLE: 0 } as Record<LoadVerdict["band"], number>;
  for (const p of perPlayer) counts[p.verdict.band]++;
  // Back-after-a-break squad: the squad line covers those players, so only the ones beyond it are exceptions.
  const coveredBySquadLine = (p: (typeof perPlayer)[number]) => !!squadReturn && !!p.spike?.returnFromBreak;
  const exceptions = perPlayer
    .filter((p) => p.verdict.band !== "SUSTAINABLE" && !coveredBySquadLine(p))
    .sort((a, b) => SEVERITY[b.verdict.band] - SEVERITY[a.verdict.band]);

  // Squad band: back after a break → BUILDING (a build-up, one line); else a band ≥ 25 % of the squad sits in.
  let teamBand: LoadVerdict["band"] = "SUSTAINABLE";
  if (squadReturn) teamBand = "BUILDING";
  else for (const b of ["SPIKING", "BUILDING", "UNDER"] as const) { if (counts[b] / n >= 0.25) { teamBand = b; break; } }

  // The team sentence is the spike engine's team summary (one wording source).
  const sum = spikes?.summary;
  const teamSentence = sum
    ? { EN: sum.headline.en, IS: sum.headline.is }
    : { EN: "No load-spike reading for the squad today.", IS: "Engin álagsspike-mæling fyrir liðið í dag." };
  const avgCoverage = perPlayer.length ? Math.round((perPlayer.reduce((s, p) => s + p.verdict.confidence.coverage, 0) / perPlayer.length) * 100) / 100 : 0;
  // Baseline maturity over the players the engine could judge (a new signing still "building" doesn't sink the squad).
  const judged = perPlayer.filter((p) => p.spike && p.spike.band !== "building");
  const minBaseline = judged.length ? Math.min(...judged.map((p) => p.verdict.confidence.baselineDays)) : 0;

  // Confidence is now capability-driven: dimensionsCovered/5 + baseline maturity
  // (docs/interpretation-architecture.md, step 4). A Core club covering 4/5
  // dimensions reads lower than a Pro club at 5/5 — honestly, not faked.
  const dimsCovered = caps.dimensionsCovered;
  const dimCoverage = dimsCovered / 5;
  const confLevel = dimCoverage >= 0.66 && minBaseline >= 19 ? "high"
    : dimCoverage >= 0.5 && minBaseline >= 8 ? "moderate" : "low";

  // ── Team intensity tile: squad work-rate vs each player's own usual day ──
  const intensityEvaluated = perPlayer.filter((p) => p.intensity.available);
  const intensityHot = intensityEvaluated
    .filter((p) => p.intensity.band === "spiking" || p.intensity.band === "elevated")
    .sort((a, b) => (b.intensity.z ?? 0) - (a.intensity.z ?? 0));
  const intensityCoverage = intensityEvaluated.length
    ? Math.round((intensityEvaluated.reduce((s, p) => s + p.intensity.coverage, 0) / intensityEvaluated.length) * 100) / 100
    : 0;
  const intensityAllConfident = intensityEvaluated.length > 0 && intensityEvaluated.every((p) => p.intensity.confident);
  const intensityConf = intensityEvaluated.length === 0 ? "low"
    : intensityAllConfident && intensityCoverage >= 0.66 ? "high"
      : intensityCoverage >= 0.34 ? "moderate" : "low";
  const hotNames = intensityHot.slice(0, 3).map((p) => p.name.split(" ")[0]);
  const teamIntensity = {
    evaluated: intensityEvaluated.length,
    hot: intensityHot.length,
    coverage: intensityCoverage,
    confidence: intensityConf,
    names: hotNames,
    sentence: intensityHot.length
      ? {
          EN: `${intensityHot.length} player${intensityHot.length > 1 ? "s" : ""} above their usual work rate today${hotNames.length ? ` — ${hotNames.join(", ")}` : ""}.`,
          IS: `${intensityHot.length} leikm. yfir venjulegri ákefð í dag${hotNames.length ? ` — ${hotNames.join(", ")}` : ""}.`,
        }
      : {
          EN: intensityEvaluated.length ? "Squad work rate is in the usual range today." : "No work-rate reading today.",
          IS: intensityEvaluated.length ? "Ákefð liðsins er innan venju í dag." : "Engin ákefðar-mæling í dag.",
        },
  };

  return NextResponse.json({
    date,
    team: {
      band: teamBand,
      sentence: teamSentence,
      counts,
      confidence: {
        level: confLevel,
        coverage: avgCoverage,            // legacy signal coverage (kept for compatibility)
        baselineDays: minBaseline,
        dimensionsCovered: dimsCovered,   // n of the interpretation dimensions
        dimensionsTotal: DIMENSIONS.length,
        dimensions: caps.dimensions,      // best metric chosen per dimension (drill-down)
      },
      intensity: teamIntensity,           // work-rate-vs-own-usual tile (Task B)
      squadReturn,                        // back after a break → one squad line (spike engine)
    },
    citations: SPIKE_CITATIONS,
    exceptions,
    players: perPlayer.sort((a, b) => SEVERITY[b.verdict.band] - SEVERITY[a.verdict.band] || a.name.localeCompare(b.name, "is")),
  });
}
