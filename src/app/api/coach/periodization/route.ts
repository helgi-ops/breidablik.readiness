/**
 * GET  /api/coach/periodization?year=YYYY  → the generated season plan (macro phases + meso blocks
 *      from the team's own fixtures/load, + per-player individualisation + data-readiness gaps).
 * POST /api/coach/periodization              → persist the coach's edited plan (season_plans + blocks).
 *
 * Read-heavy; the weekly (micro) layer stays in the existing week grid / microcycle programme — this
 * hub links to it, never duplicates it. Descriptive planning — never the readiness colour.
 */
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { loadPeriodization } from "@/lib/micropulse/periodization/loader";
import { mondayOfIso, nextValdTrimLiftLog, type ValdTrimLift } from "@/lib/micropulse/periodization";
import { isAerobicMode, aerobicModeOf, DEFAULT_AEROBIC_TEST, type AerobicMode } from "@/lib/micropulse/periodization/testingSchedule";
import { writeWeekSetup, weekPlansReadWindow } from "@/lib/micropulse/periodization/weekSetupWrite";
import { guardSeasonWindow } from "@/lib/micropulse/periodization/seasonWindowGuard";
import { cleanAssumedGames, cleanGamesFrom } from "@/lib/micropulse/periodization/preseasonWindow";
import { blockKpiLogView, cleanBlockKpi, nextBlockKpiLog } from "@/lib/micropulse/periodization/inSeasonKpiAdjust";

export const runtime = "nodejs";

async function authCoachTeam(req: Request): Promise<{ sb: ReturnType<typeof getSupabaseAdmin>; teamId: string; userId: string }> {
  const sb = getSupabaseAdmin();
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("Unauthorized");
  const { data: userRes, error } = await sb.auth.getUser(token);
  if (error || !userRes?.user?.id) throw new Error("Unauthorized");
  const userId = userRes.user.id;
  const { data: prof } = await sb.from("profiles").select("role, team_id").eq("id", userId).maybeSingle();
  const role = String((prof as { role?: string } | null)?.role ?? "").toUpperCase();
  if (!["COACH", "ADMIN", "STAFF"].includes(role)) throw new Error("Forbidden");
  const teamId = (prof as { team_id?: string } | null)?.team_id ?? null;
  if (!teamId) throw new Error("No team context");
  return { sb, teamId, userId };
}

const errStatus = (m: string) => (/forbidden/i.test(m) ? 403 : /team/i.test(m) ? 400 : 401);

export async function GET(req: Request) {
  let ctx; try { ctx = await authCoachTeam(req); } catch (e) { const m = e instanceof Error ? e.message : "Unauthorized"; return NextResponse.json({ ok: false, error: m }, { status: errStatus(m) }); }
  const sp = new URL(req.url).searchParams;
  const year = Number(sp.get("year")) || undefined;
  const iso = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  // Coach's saved window (season_plans.overrides) is the default; a query param overrides it live.
  const { data: saved } = await ctx.sb.from("season_plans").select("overrides").eq("team_id", ctx.teamId).eq("season_year", year ?? new Date().getUTCFullYear()).maybeSingle();
  const ov = (saved as { overrides?: { preseasonStart?: string; seasonEnd?: string; deloadCadence?: number; nextPreseasonStart?: string; offseasonWeeks?: number; offseasonStart?: string; preseasonWeek1Mult?: number; preseasonSessions?: number; preGamesFrom?: string | null; stepPct?: number; blockWeeks?: Record<string, number>; blockDeload?: Record<string, string>; blockGoals?: Record<string, "accum" | "transmute" | "realize">; preMesoTail?: number[]; preWeek1Kpi?: Record<string, number>; preTaperPct?: number } } | null)?.overrides ?? {};
  const offWeeksParam = Number(sp.get("offWeeks"));
  const plan = await loadPeriodization(ctx.sb, {
    teamId: ctx.teamId, seasonYear: year,
    preseasonStart: iso(sp.get("preStart")) ?? iso(ov.preseasonStart ?? null),
    seasonEnd: iso(sp.get("seasonEnd")) ?? iso(ov.seasonEnd ?? null),
    nextPreseasonStart: iso(sp.get("nextPreStart")) ?? iso(ov.nextPreseasonStart ?? null),
    offseasonWeeks: Number.isFinite(offWeeksParam) && offWeeksParam > 0 ? offWeeksParam : (ov.offseasonWeeks ?? null),
    deloadCadence: ov.deloadCadence ?? null,
    blockWeeksByStart: ov.blockWeeks ?? null, deloadByStart: ov.blockDeload ?? null,
  });
  // deloadCadence = the coach's chosen block length (4/5/6 wk). Persisted in overrides so the
  // meso reads back the block the coach set up instead of resetting to the default each visit.
  const deloadCadence = [4, 5, 6].includes(Number(ov.deloadCadence)) ? Number(ov.deloadCadence) : null;

  // The coach's SAVED day layout (week_plans) for the season span, so the Meso block skeleton can
  // read its day edits back — a saved OFF stays off, a saved training day keeps its stimulus type
  // (focus). week_plans is the day-truth source; the meso only reads it. Descriptive planning.
  const phs = (plan as { phases?: Array<{ start?: string; end?: string }> })?.phases ?? [];
  let weekPlans: Array<{ day_date: string; day_type: string | null; focus: string | null }> = [];
  // …plus the upcoming pre-season, which the Pre-season tab edits before its season becomes the viewed one.
  const wpWin = weekPlansReadWindow(phs);
  if (wpWin) {
    const { data: wp } = await ctx.sb.from("week_plans")
      .select("day_date, day_type, focus")
      .eq("team_id", ctx.teamId).gte("day_date", wpWin.from).lte("day_date", wpWin.to)
      .order("day_date", { ascending: true });
    weekPlans = (wp ?? []) as typeof weekPlans;
  }
  // Echo the saved window so the hub inputs can populate (pre-season start, season end, next pre-season,
  // off-season weeks) instead of starting blank each visit.
  // The change log of the per-variable settings, with the coach's name (never the user id) — shown in the hub.
  const kpiLogRaw = (ov as { blockKpiLog?: unknown }).blockKpiLog;
  const kpiLogBy = Array.isArray(kpiLogRaw) ? [...new Set((kpiLogRaw as Array<{ by?: unknown }>).map((e) => e?.by).filter((x): x is string => typeof x === "string"))] : [];
  const kpiLogNames: Record<string, string> = {};
  if (kpiLogBy.length) {
    const { data: who } = await ctx.sb.from("profiles").select("id, full_name").in("id", kpiLogBy);
    for (const r of (who ?? []) as Array<{ id: string; full_name: string | null }>) if (r.full_name) kpiLogNames[r.id] = r.full_name;
  }
  const savedWindow = {
    preseasonStart: ov.preseasonStart ?? null, seasonEnd: ov.seasonEnd ?? null,
    nextPreseasonStart: ov.nextPreseasonStart ?? null, offseasonWeeks: ov.offseasonWeeks ?? null,
    offseasonStart: ov.offseasonStart ?? null,
    // Meso/pre-season tuning the coach set — so the hub inputs + the server-side plan target read them back.
    preseasonWeek1Mult: ov.preseasonWeek1Mult ?? null, preseasonSessions: ov.preseasonSessions ?? null, stepPct: ov.stepPct ?? null,
    // Per-block overrides keyed by block start ISO — sparse, merge-friendly.
    blockGoals: ov.blockGoals ?? {},
    blockWeeks: ov.blockWeeks ?? {}, blockDeload: ov.blockDeload ?? {},
    // The coach's per-variable setting per in-season block (× a match), cleaned.
    blockKpi: cleanBlockKpi((ov as { blockKpi?: unknown }).blockKpi),
    blockKpiLog: blockKpiLogView(kpiLogRaw, kpiLogNames),
    // Game-anchored pre-season meso-cycle lengths (backwards periodization: the tail blocks nearest the
    // opener are exact, the base block absorbs the remainder). Drives the Pre-season meso editor.
    preMesoTail: Array.isArray(ov.preMesoTail) ? ov.preMesoTail : null,
    // Coach's per-KPI week-1 overrides for the pre-season ramp (rest computed from week 1).
    preWeek1Kpi: ov.preWeek1Kpi && typeof ov.preWeek1Kpi === "object" ? ov.preWeek1Kpi : null,
    // % cut of the light week before the opener (null = the default).
    preTaperPct: typeof ov.preTaperPct === "number" ? ov.preTaperPct : null,
    // Weekend games assumed from this day (null = entered games only).
    preGamesFrom: typeof ov.preGamesFrom === "string" ? ov.preGamesFrom : null,
    // The coach's per-week assumed game (week Monday → day 0–6, or null = no game that week).
    preAssumedGames: cleanAssumedGames((ov as { preAssumedGames?: unknown }).preAssumedGames),
  };
  // The upcoming pre-season belongs to the season it opens (`plan.nextSeasonYear`), NOT this loaded year.
  // Echo that season's saved pre-season overrides separately so the hub's Pre-season tab reads/writes its
  // own row — next year's planning then survives the calendar rollover (the ártal-skörðun fix).
  const loadedYear = year ?? new Date().getUTCFullYear();
  let savedWindowNext: Record<string, unknown> | null = null;
  const nextYear = (plan as { nextSeasonYear?: number | null }).nextSeasonYear ?? null;
  if (nextYear != null && nextYear !== loadedYear) {
    const { data: savedNext } = await ctx.sb.from("season_plans").select("overrides").eq("team_id", ctx.teamId).eq("season_year", nextYear).maybeSingle();
    const nx = (savedNext as { overrides?: typeof ov } | null)?.overrides ?? {};
    savedWindowNext = {
      seasonYear: nextYear,
      preseasonWeek1Mult: nx.preseasonWeek1Mult ?? null, preseasonSessions: nx.preseasonSessions ?? null, stepPct: nx.stepPct ?? null,
      blockGoals: nx.blockGoals ?? {}, blockWeeks: nx.blockWeeks ?? {}, blockDeload: nx.blockDeload ?? {},
      // The next row's meso cadence: the strength delivery slices that pre-season with it.
      deloadCadence: [4, 5, 6].includes(Number(nx.deloadCadence)) ? Number(nx.deloadCadence) : null,
      preMesoTail: Array.isArray(nx.preMesoTail) ? nx.preMesoTail : null,
      preWeek1Kpi: nx.preWeek1Kpi && typeof nx.preWeek1Kpi === "object" ? nx.preWeek1Kpi : null,
      preTaperPct: typeof nx.preTaperPct === "number" ? nx.preTaperPct : null,
      preGamesFrom: typeof nx.preGamesFrom === "string" ? nx.preGamesFrom : null,
      preAssumedGames: cleanAssumedGames((nx as { preAssumedGames?: unknown }).preAssumedGames),
    };
  }
  // The team's aerobic test (one of the registry aerobic tests). The loaded season's choice wins; otherwise the
  // newest season that set one, so a choice carries over the calendar rollover. Default 30-15 IFT.
  let aerobicTest: AerobicMode | null = aerobicModeOf((ov as { aerobicTest?: unknown }).aerobicTest);
  if (!aerobicTest) {
    const { data: anyRows } = await ctx.sb.from("season_plans").select("season_year, aerobic_test:overrides->>aerobicTest")
      .eq("team_id", ctx.teamId).not("overrides->>aerobicTest", "is", null).order("season_year", { ascending: false }).limit(5);
    for (const r of (anyRows ?? []) as Array<{ aerobic_test: string | null }>) { const m = aerobicModeOf(r.aerobic_test); if (m) { aerobicTest = m; break; } }
  }
  // teamId: the caller's own team (the one this plan is for) — the standalone Week Setup checks it matches its week.
  return NextResponse.json({ ok: true, teamId: ctx.teamId, plan, deloadCadence, savedWindow, savedWindowNext, weekPlans, aerobicTest: aerobicTest ?? DEFAULT_AEROBIC_TEST, aerobicTestSaved: aerobicTest != null });
}

export async function POST(req: Request) {
  let ctx; try { ctx = await authCoachTeam(req); } catch (e) { const m = e instanceof Error ? e.message : "Unauthorized"; return NextResponse.json({ ok: false, error: m }, { status: errStatus(m) }); }
  const body = await req.json().catch(() => ({})) as { seasonYear?: number; name?: string; overrides?: Record<string, unknown>; valdTrimLift?: { playerId?: string; weekStart?: string; reason?: string; undo?: boolean }; blocks?: Array<Record<string, unknown>>; addFriendly?: string; opponent?: string; applyWeekSetup?: Array<{ week_start: string; system_key: string; intensity_target: number; notes?: string | null; days: Array<{ day_index: number; day_date: string; day_type: string; focus?: string | null; day_intent?: string | null }> }> };

  // Write the coach's block skeleton back into Week Setup (week_setups + week_plans) — the same tables the
  // Week Setup grid reads, so the two stay in sync. Matches → GAME, rest → OFF, sessions → TRAIN; the
  // day-type name (Locomotive/Mechanical…) rides in `focus` and the MD tag in `day_intent`.
  if (Array.isArray(body.applyWeekSetup)) {
    // Declared team breaks own their days (forced OFF) — the shared writer, same as the proposal accept.
    const wErr = await writeWeekSetup(ctx.sb, ctx.teamId, body.applyWeekSetup);
    if (wErr) return NextResponse.json({ ok: false, error: wErr }, { status: 400 });
    return NextResponse.json({ ok: true, appliedWeeks: body.applyWeekSetup.length });
  }

  // ── THE SINGLE FIXTURE WRITE PATH ──────────────────────────────────────────────────────────────
  // match_schedule is the ONE source of truth for matches. Every planner surface (Meso calendar,
  // Week Setup, the friendly input) writes matches through here so the surfaces stay in lockstep.
  // upsert: add/move/retag a match (onConflict team_id,match_date). delete: remove it — BLOCKED when
  // downstream data (recorded minutes / match stats) references the fixture, unless `force` is set.
  const fx = (body as { fixture?: unknown }).fixture;
  if (fx && typeof fx === "object") {
    const f = fx as { op?: string; date?: string; opponent?: string | null; isHome?: boolean | null; competition?: string | null; kickoff?: string | null; isFriendly?: boolean | null; force?: boolean };
    if (!f.date || !/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return NextResponse.json({ ok: false, error: "bad fixture date" }, { status: 400 });
    if (f.op === "delete") {
      // Guardrail — a fixture referenced by recorded minutes/stats is NOT deleted silently.
      const [{ count: minCount }, { count: statCount }] = await Promise.all([
        ctx.sb.from("match_player_minutes").select("player_id", { count: "exact", head: true }).eq("team_id", ctx.teamId).eq("match_date", f.date),
        ctx.sb.from("player_match_stats").select("player_id", { count: "exact", head: true }).eq("team_id", ctx.teamId).eq("match_date", f.date),
      ]);
      const refs = { minutes: minCount ?? 0, stats: statCount ?? 0, total: (minCount ?? 0) + (statCount ?? 0) };
      if (refs.total > 0 && !f.force) return NextResponse.json({ ok: false, blocked: true, refs, error: "fixture has recorded data" }, { status: 409 });
      const { error } = await ctx.sb.from("match_schedule").delete().eq("team_id", ctx.teamId).eq("match_date", f.date);
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, deletedFixture: f.date, refs });
    }
    // upsert (add / move / retag). NON-CLOBBERING: only fields the caller sends are changed; the rest keep
    // their existing values (so a Week Setup save that omits opponent won't wipe a fixture's opponent). A
    // brand-new row defaults to a Friendly — planners add friendlies; league fixtures come from Fixtures.
    const has = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
    const { data: existing } = await ctx.sb.from("match_schedule").select("opponent, competition, is_home, kickoff_time").eq("team_id", ctx.teamId).eq("match_date", f.date).maybeSingle();
    const ex = existing as { opponent?: string | null; competition?: string | null; is_home?: boolean | null; kickoff_time?: string | null } | null;
    const payload: Record<string, unknown> = { team_id: ctx.teamId, match_date: f.date };
    // A new league game (isFriendly false) is labelled as one, never "Friendly" (the label is the fallback
    // friendly test for rows without a flag).
    const newLeague = !ex && f.isFriendly === false;
    payload.opponent = has(f.opponent) ? f.opponent!.trim() : (ex?.opponent ?? (newLeague ? "TBD" : "Friendly"));
    payload.competition = has(f.competition) ? f.competition!.trim() : (ex?.competition ?? (newLeague ? "League" : "Friendly"));
    payload.is_home = f.isHome != null ? !!f.isHome : (ex?.is_home ?? true);
    if (has(f.kickoff)) payload.kickoff_time = f.kickoff!.trim(); else if (ex?.kickoff_time != null) payload.kickoff_time = ex.kickoff_time;
    // A planner-added fixture is a friendly by default (league games come from Fixtures); the caller can
    // say otherwise. On an existing row, leave the flag untouched unless the caller sends it.
    if (typeof f.isFriendly === "boolean") payload.is_friendly = f.isFriendly;
    else if (!ex) payload.is_friendly = true;
    const { error } = await ctx.sb.from("match_schedule").upsert(payload, { onConflict: "team_id,match_date" });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, fixture: f.date, created: !ex });
  }

  // Legacy alias — the pre-season "add friendly" input routes through the same match_schedule write.
  if (typeof body.addFriendly === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.addFriendly)) {
    const { error } = await ctx.sb.from("match_schedule").upsert({ team_id: ctx.teamId, match_date: body.addFriendly, competition: "Friendly", opponent: body.opponent ?? "Friendly", is_home: true }, { onConflict: "team_id,match_date" });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, addedFriendly: body.addFriendly });
  }

  const seasonYear = Number(body.seasonYear) || new Date().getUTCFullYear();

  // MERGE overrides (don't replace): a partial update (e.g. deloadCadence only) must not wipe a
  // previously-saved preseasonStart / seasonEnd. Only the keys the caller sends are changed.
  const { data: existing } = await ctx.sb.from("season_plans").select("overrides").eq("team_id", ctx.teamId).eq("season_year", seasonYear).maybeSingle();
  const prevOverrides = ((existing as { overrides?: Record<string, unknown> } | null)?.overrides) ?? {};
  // Another season's window (e.g. last season's end) never enters this season's row (seasonWindowGuard).
  const incoming = body.overrides ? guardSeasonWindow(seasonYear, body.overrides).patch : {};
  const mergedOverrides: Record<string, unknown> = { ...prevOverrides, ...incoming };
  // The aerobic test must be one of the six registry tests; anything else keeps the saved choice.
  if (body.overrides && "aerobicTest" in body.overrides && !isAerobicMode(body.overrides.aerobicTest)) {
    if (prevOverrides.aerobicTest !== undefined) mergedOverrides.aerobicTest = prevOverrides.aerobicTest; else delete mergedOverrides.aerobicTest;
  }
  // "Weekend games from" is an ISO day, "none" (no assumed games) or null (cleared → from the first friendly);
  // anything else keeps the saved value.
  if (body.overrides && "preGamesFrom" in body.overrides) {
    const g = body.overrides.preGamesFrom;
    if (!(g === null || cleanGamesFrom(g) != null)) {
      if (prevOverrides.preGamesFrom !== undefined) mergedOverrides.preGamesFrom = prevOverrides.preGamesFrom; else delete mergedOverrides.preGamesFrom;
    }
  }
  // The per-week assumed games are cleaned (ISO Monday → 0–6 or null); a bad payload keeps the saved map.
  if (body.overrides && "preAssumedGames" in body.overrides) {
    const g = body.overrides.preAssumedGames;
    if (g && typeof g === "object" && !Array.isArray(g)) mergedOverrides.preAssumedGames = cleanAssumedGames(g);
    else if (prevOverrides.preAssumedGames !== undefined) mergedOverrides.preAssumedGames = prevOverrides.preAssumedGames; else delete mergedOverrides.preAssumedGames;
  }
  // The per-variable in-season settings are cleaned, and every change is logged (server-stamped, append-only:
  // an `overrides` patch can't rewrite the log).
  if (prevOverrides.blockKpiLog) mergedOverrides.blockKpiLog = prevOverrides.blockKpiLog;
  else delete mergedOverrides.blockKpiLog;
  if ("blockKpi" in incoming) {
    const prevKpi = cleanBlockKpi(prevOverrides.blockKpi), nextKpi = cleanBlockKpi(incoming.blockKpi);
    mergedOverrides.blockKpi = nextKpi;
    const log = nextBlockKpiLog(prevOverrides.blockKpiLog, prevKpi, nextKpi, ctx.userId, new Date().toISOString());
    if (log.length) mergedOverrides.blockKpiLog = log;
  }
  // The VALD-trim lift log is append-only and server-stamped: an `overrides` patch can't rewrite it.
  if (prevOverrides.valdTrimLifts) mergedOverrides.valdTrimLifts = prevOverrides.valdTrimLifts;
  else delete mergedOverrides.valdTrimLifts;
  if (body.valdTrimLift) {
    const { playerId, weekStart, reason, undo } = body.valdTrimLift;
    const why = String(reason ?? "").trim();
    if (!playerId || !weekStart || !/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) return NextResponse.json({ ok: false, error: "playerId and weekStart are required" }, { status: 400 });
    if (!undo && (why.length < 3 || why.length > 300)) return NextResponse.json({ ok: false, error: "A reason is required (3-300 characters)" }, { status: 400 });
    const { data: onTeam } = await ctx.sb.from("players").select("id").eq("id", playerId).eq("team_id", ctx.teamId).maybeSingle();
    if (!onTeam) return NextResponse.json({ ok: false, error: "Player not on this team" }, { status: 400 });
    mergedOverrides.valdTrimLifts = nextValdTrimLiftLog(prevOverrides.valdTrimLifts as ValdTrimLift[] | undefined, { playerId, weekStart: mondayOfIso(weekStart), reason: why, undo: !!undo }, ctx.userId, new Date().toISOString());
  }

  const { data: planRow, error: upErr } = await ctx.sb.from("season_plans")
    .upsert({ team_id: ctx.teamId, season_year: seasonYear, name: body.name ?? null, overrides: mergedOverrides, created_by: ctx.userId, updated_at: new Date().toISOString() }, { onConflict: "team_id,season_year" })
    .select("id").maybeSingle();
  if (upErr || !planRow) return NextResponse.json({ ok: false, error: upErr?.message ?? "save failed" }, { status: 400 });
  const planId = (planRow as { id: string }).id;

  if (Array.isArray(body.blocks)) {
    await ctx.sb.from("season_plan_blocks").delete().eq("season_plan_id", planId);
    const rows = body.blocks.map((b, i) => ({
      season_plan_id: planId, team_id: ctx.teamId, block_index: Number(b.block_index ?? i),
      phase: (b.phase as string) ?? null, goal: (b.goal as string) ?? null,
      start_date: (b.start_date as string) ?? null, end_date: (b.end_date as string) ?? null,
      is_deload: !!b.is_deload, targets: (b.targets as Record<string, unknown>) ?? {},
    }));
    if (rows.length) { const { error: bErr } = await ctx.sb.from("season_plan_blocks").insert(rows); if (bErr) return NextResponse.json({ ok: false, error: bErr.message }, { status: 400 }); }
  }
  return NextResponse.json({ ok: true, planId });
}
