export const runtime = "nodejs";

/**
 * /api/coach/drill-library
 *
 * GET  — list drills for the coach's team (team-scoped)
 *        ?team_id=...&category=...&q=...
 * POST — create a coach drill (source='coach')
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { resolveTeamSport } from "@/lib/micropulse/weekSetup/resolveSport";
import { normalizeDrillName } from "@/lib/micropulse/drillLibrary/normalizeDrillName";
import { signMediaPath } from "@/lib/micropulse/library/media";
import { catalogueDbError, catalogueFieldsFrom } from "@/lib/micropulse/drillCatalogue";


const CATEGORIES = [
  // Football
  "possession",
  "ssg",
  "transition",
  "running",
  "finishing",
  // Basketball
  "shooting",
  "fast_break",
  "half_court_offense",
  "defense",
  "conditioning",
  // Shared
  "warmup",
  "other",
] as const;

async function getCoachTeam(req: NextRequest, targetTeamId?: string | null) {
  const supabase = getSupabase();
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return { error: "Vantar auðkenningu", status: 401 };

  const { data: userRes, error: uErr } = await supabase.auth.getUser(token);
  if (uErr || !userRes?.user) return { error: "Ógilt token", status: 401 };

  const userId = userRes.user.id;
  const { data: prof } = await supabase
    .from("profiles")
    .select("team_id, role")
    .eq("id", userId)
    .maybeSingle();

  const role = String(prof?.role ?? "").toUpperCase();
  if (!["COACH", "ADMIN", "STAFF"].includes(role))
    return { error: "Aðeins staff getur gert þetta", status: 403 };

  const primaryTeamId = prof?.team_id as string | null;
  if (!primaryTeamId) return { error: "Coach er ekki tengdur liði", status: 400 };

  if (!targetTeamId) return { userId, teamId: primaryTeamId, role };
  if (targetTeamId === primaryTeamId) return { userId, teamId: targetTeamId, role };

  const { data: coachRow } = await supabase
    .from("coach_teams")
    .select("team_id")
    .eq("coach_id", userId)
    .eq("team_id", targetTeamId)
    .maybeSingle();

  if (!coachRow)
    return { error: "Þú hefur ekki aðgang að þessu liði", status: 403 };

  return { userId, teamId: targetTeamId, role };
}

function num(v: unknown): number | null {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

// ── GET ────────────────────────────────────────────────────────────────────────
//
// Scope semantics (?scope=...):
//   "team"   (default — back-compat) team-owned drills for the requested team
//   "my"     coach-owned drills owned by the caller (follow them between clubs)
//   "public" public/system drill templates
//   "general" the shared club bank: team-owned for the team + public (NO personal/mine) —
//             what the General Library tab shows by default (personal drills live in My library)
//   "all"    union of: my coach-owned + team-owned for the team + public
//
// Legacy: ?mine=1 still supported (maps to scope=my).
//
export async function GET(req: NextRequest) {
  const requestedTeamId = req.nextUrl.searchParams.get("team_id") || null;
  const auth = await getCoachTeam(req, requestedTeamId);
  if ("error" in auth)
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });

  const supabase = getSupabase();
  const category = req.nextUrl.searchParams.get("category");
  const q = req.nextUrl.searchParams.get("q");
  const mineLegacy = req.nextUrl.searchParams.get("mine");
  let scope = (req.nextUrl.searchParams.get("scope") || "team").toLowerCase();
  if (mineLegacy === "1" || mineLegacy === "true") scope = "my";
  if (!["team", "my", "public", "general", "all"].includes(scope)) scope = "team";

  let query = supabase
    .from("drill_library")
    .select("*")
    .is("deleted_at", null)
    // Hide the pre-loaded baseline (source='seed') so each team's library is their OWN work
    // (their drills + GPS + AI reads). The seed rows are NOT deleted — they stay in the DB and
    // this one filter can be lifted to resurface them. See also the week-plan drill pool.
    .neq("source", "seed")
    .order("category", { ascending: true })
    .order("drill_name", { ascending: true });

  // Archive view: `?archived=1` lists ONLY archived drills (set aside, not deleted); the default
  // view hides them. deleted_at is always excluded above (terminal soft-delete).
  const archivedView = req.nextUrl.searchParams.get("archived") === "1";
  query = archivedView ? query.not("archived_at", "is", null) : query.is("archived_at", null);

  if (scope === "team") {
    query = query.eq("owner_type", "team").eq("team_id", auth.teamId);
  } else if (scope === "my") {
    query = query.eq("owner_type", "coach").eq("owner_coach_id", auth.userId);
  } else if (scope === "public") {
    query = query.eq("owner_type", "public");
  } else if (scope === "general") {
    // scope=general → the shared club bank: team-owned-for-team OR public (NO personal/mine).
    query = query.or(
      `and(owner_type.eq.team,team_id.eq.${auth.teamId}),owner_type.eq.public`,
    );
  } else {
    // scope=all → coach-owned-by-me OR team-owned-for-team OR public
    query = query.or(
      `and(owner_type.eq.coach,owner_coach_id.eq.${auth.userId}),and(owner_type.eq.team,team_id.eq.${auth.teamId}),owner_type.eq.public`,
    );
  }

  // Sport isolation: a team only sees drills for its own sport, so football
  // drills never leak into a basketball team's session builder (and vice-versa).
  const teamSport = await resolveTeamSport(supabase, auth.teamId);
  query = query.eq("sport", teamSport);

  if (category && (CATEGORIES as readonly string[]).includes(category)) {
    query = query.eq("category", category);
  }
  if (q) {
    const like = `%${q}%`;
    query = query.or(`drill_name.ilike.${like},description.ilike.${like}`);
  }

  const { data, error } = await query;
  if (error)
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  // For drills with an uploaded video clip (coach_media, kind='video'), return a signed URL
  // (`clip_url`) + `has_clip` so the card can show the real first frame as its thumbnail AND
  // play inline — the same affordance links get via their poster. Only clip-bearing drills are
  // signed (not the whole list), and we sign the earliest clip per drill.
  let drills = data ?? [];
  const ids = drills.map((d) => (d as { id: string }).id);
  if (ids.length) {
    const { data: clips } = await supabase
      .from("coach_media")
      .select("drill_id, storage_path, created_at")
      .eq("kind", "video")
      .in("drill_id", ids)
      .not("storage_path", "is", null)
      .order("created_at", { ascending: true });
    // First clip per drill (ordered oldest-first above).
    const firstPath = new Map<string, string>();
    for (const c of clips ?? []) {
      const row = c as { drill_id: string; storage_path: string };
      if (!firstPath.has(row.drill_id)) firstPath.set(row.drill_id, row.storage_path);
    }
    const clipUrl = new Map<string, string | null>(
      await Promise.all(
        [...firstPath.entries()].map(
          async ([drillId, path]) => [drillId, await signMediaPath(supabase, path)] as const,
        ),
      ),
    );
    drills = drills.map((d) => {
      const id = (d as { id: string }).id;
      return { ...(d as object), has_clip: firstPath.has(id), clip_url: clipUrl.get(id) ?? null };
    });
  }

  return NextResponse.json({
    ok: true,
    drills,
    currentUserId: auth.userId,
    isAdmin: auth.role === "ADMIN",
    scope,
  });
}

// ── POST ───────────────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const body = await req.json();
  const requestedTeamId = (body.team_id ?? "").trim() || null;
  const auth = await getCoachTeam(req, requestedTeamId);
  if ("error" in auth)
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });

  const category = String(body.category ?? "");
  const drill_name = normalizeDrillName(String(body.drill_name ?? "").trim()); // guard: never store a date prefix

  if (!drill_name)
    return NextResponse.json({ ok: false, error: "drill_name vantar" }, { status: 400 });
  if (!(CATEGORIES as readonly string[]).includes(category))
    return NextResponse.json(
      { ok: false, error: `category verður að vera eitt af: ${CATEGORIES.join(", ")}` },
      { status: 400 }
    );

  // Ownership: "team" (default, backwards compat) or "coach" (personal library).
  const owner_type =
    body.owner_type === "coach" ? "coach" : "team";

  // Stamp the creating team's sport so the drill only surfaces for that sport.
  const sport = await resolveTeamSport(getSupabase(), auth.teamId);

  // Drill catalogue: code, category code, players, rules, evidence (validated; see drillCatalogue.ts).
  const cat = catalogueFieldsFrom(body);
  if (!cat.ok) return NextResponse.json({ ok: false, error: cat.error.is, error_en: cat.error.en }, { status: 400 });

  // A variant (same drill, different pitch or players) points at the drill it came from, in the same library.
  let variant_of: string | null = null;
  if (body.variant_of) {
    const { data: src } = await getSupabase()
      .from("drill_library")
      .select("id, team_id, owner_coach_id")
      .eq("id", String(body.variant_of))
      .maybeSingle();
    const sameLibrary = !!src && (owner_type === "team" ? src.team_id === auth.teamId : src.owner_coach_id === auth.userId);
    if (!sameLibrary) return NextResponse.json({ ok: false, error: "Æfingin sem afbrigðið á að tengjast fannst ekki í þessu safni." }, { status: 400 });
    variant_of = src!.id as string;
  }

  const payload = {
    team_id: owner_type === "team" ? auth.teamId : null,
    owner_type,
    owner_coach_id: owner_type === "coach" ? auth.userId : null,
    sport,
    category,
    drill_name,
    description: body.description ?? null,
    drill_format: body.drill_format ?? null,
    field_length_m: num(body.field_length_m),
    field_width_m: num(body.field_width_m),
    total_players:
      body.total_players === "" || body.total_players == null
        ? null
        : parseInt(body.total_players, 10),
    reps: body.reps ?? null,
    // Qualitative pitch-stimulus (mechanical/locomotive/mixed/technical) — AI video read or coach-set.
    // Advisory label; the session builder prefers metric-based classification when GPS exists.
    stimulus_type: ["mechanical", "locomotive", "mixed", "technical"].includes(body.stimulus_type) ? body.stimulus_type : null,
    video_url: body.video_url ? String(body.video_url).trim() : null,
    cup_principle: ["collective", "unit", "positional"].includes(body.cup_principle) ? body.cup_principle : null,
    duration_min: num(body.duration_min),
    distance_m: num(body.distance_m),
    vel_b5: num(body.vel_b5),
    vel_b6: num(body.vel_b6),
    hir_total: num(body.hir_total),
    player_load: num(body.player_load),
    player_load_per_min: num(body.player_load_per_min),
    accel_b23: num(body.accel_b23),
    decel_b23: num(body.decel_b23),
    accel_total: num(body.accel_total),
    decel_total: num(body.decel_total),
    metabolic_power_avg: num(body.metabolic_power_avg),
    metabolic_power_peak: num(body.metabolic_power_peak),
    hmld_m: num(body.hmld_m),
    time_above_threshold_s: num(body.time_above_threshold_s),
    jump_count: num(body.jump_count),
    ima_cod_total: num(body.ima_cod_total),
    high_ima: num(body.high_ima),
    ima_accel: num(body.ima_accel),
    ima_decel: num(body.ima_decel),
    // Provenance: an AI video-read draft the coach confirmed is marked so; everything else is "coach".
    source: body.source === "ai_video_draft" ? "ai_video_draft" : "coach",
    created_by: auth.userId,
    ...cat.fields,
    variant_of,
  };

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("drill_library")
    .insert(payload)
    .select()
    .single();

  if (error) {
    const known = catalogueDbError(error);
    if (known) return NextResponse.json({ ok: false, code: known.code, error: known.error.is, error_en: known.error.en }, { status: 409 });
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, drill: data }, { status: 201 });
}
