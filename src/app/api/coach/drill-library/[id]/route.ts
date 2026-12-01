export const runtime = "nodejs";

/**
 * /api/coach/drill-library/[id]
 *
 * PATCH  — update editable fields on a drill (team-scoped)
 * DELETE — soft delete (sets deleted_at)
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer as getSupabase } from "@/lib/supabaseServer";
import { DEFINING_FIELDS, catalogueDbError, catalogueFieldsFrom } from "@/lib/micropulse/drillCatalogue";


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

const NUMERIC_FIELDS = [
  "field_length_m",
  "field_width_m",
  "duration_min",
  "distance_m",
  "vel_b5",
  "vel_b6",
  "hir_total",
  "player_load",
  "player_load_per_min",
  "accel_b23",
  "decel_b23",
  "accel_total",
  "decel_total",
  "metabolic_power_avg",
  "metabolic_power_peak",
  "hmld_m",
  "time_above_threshold_s",
  "jump_count",
  "ima_cod_total",
  "high_ima",
  "ima_accel",
  "ima_decel",
] as const;

const EDITABLE_FIELDS = [
  "category",
  "drill_name",
  "description",
  "drill_format",
  "field_length_m",
  "field_width_m",
  "total_players",
  "reps",
  "video_url",
  "cup_principle",
  "stimulus_type",
  ...NUMERIC_FIELDS,
] as const;

async function authAndGetTeam(req: NextRequest) {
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

  return { userId, primaryTeamId: prof?.team_id as string | null, role };
}

async function ensureDrillAccess(
  supabase: ReturnType<typeof getSupabase>,
  userId: string,
  primaryTeamId: string | null,
  role: string,
  drillId: string,
  requireOwnership: boolean
) {
  const { data: drill, error } = await supabase
    .from("drill_library")
    .select("id, team_id, created_by, owner_type, owner_coach_id")
    .eq("id", drillId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) return { error: error.message, status: 500 };
  if (!drill) return { error: "Drilla fannst ekki", status: 404 };

  // Read access check — varies by ownership
  if (drill.owner_type === "coach") {
    if (drill.owner_coach_id !== userId && role !== "ADMIN") {
      return {
        error: "Þessi drilla er í persónulegu safni annars þjálfara",
        status: 403,
      };
    }
  } else if (drill.owner_type === "team") {
    if (primaryTeamId !== drill.team_id) {
      const { data: coachRow } = await supabase
        .from("coach_teams")
        .select("team_id")
        .eq("coach_id", userId)
        .eq("team_id", drill.team_id)
        .maybeSingle();
      if (!coachRow)
        return { error: "Þú hefur ekki aðgang að þessari drillu", status: 403 };
    }
  }
  // owner_type === 'public' → always readable; write blocked below

  // Write/delete ownership check
  if (requireOwnership && role !== "ADMIN") {
    if (drill.owner_type === "public") {
      return {
        error: "Almennar drillur er ekki hægt að breyta — afritaðu í Mitt Library fyrst.",
        status: 403,
      };
    }
    if (drill.owner_type === "coach") {
      if (drill.owner_coach_id !== userId)
        return { error: "Aðeins eigandi getur breytt drillu í sínu safni", status: 403 };
    } else if (drill.owner_type === "team") {
      // team-owned: only the creator may edit/delete, matching prior behavior
      if (drill.created_by !== userId) {
        return {
          error:
            "Þú getur aðeins breytt/eytt þínum eigin drillum. Afritaðu drilluna í Mitt Library til að breyta.",
          status: 403,
        };
      }
    }
  }

  return { teamId: drill.team_id as string | null };
}

// ── PATCH ──────────────────────────────────────────────────────────────────────
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const authRes = await authAndGetTeam(req);
  if ("error" in authRes)
    return NextResponse.json({ ok: false, error: authRes.error }, { status: authRes.status });

  const supabase = getSupabase();
  const access = await ensureDrillAccess(supabase, authRes.userId, authRes.primaryTeamId, authRes.role, id, true);
  if ("error" in access)
    return NextResponse.json({ ok: false, error: access.error }, { status: access.status });

  const body = await req.json();
  const patch: Record<string, unknown> = {};

  // Archive / unarchive — a hide state distinct from delete; reversible. Not a drill field.
  if (typeof body.archived === "boolean") {
    patch.archived_at = body.archived ? new Date().toISOString() : null;
  }

  for (const key of EDITABLE_FIELDS) {
    if (key in body) {
      const v = body[key];
      if (key === "category") {
        if (!(CATEGORIES as readonly string[]).includes(v))
          return NextResponse.json(
            { ok: false, error: `category verður að vera eitt af: ${CATEGORIES.join(", ")}` },
            { status: 400 }
          );
        patch[key] = v;
      } else if (key === "stimulus_type") {
        patch[key] = ["mechanical", "locomotive", "mixed", "technical"].includes(v) ? v : null;
      } else if (key === "total_players") {
        patch[key] = v === "" || v == null ? null : parseInt(v, 10);
      } else if ((NUMERIC_FIELDS as readonly string[]).includes(key)) {
        patch[key] = v === "" || v == null ? null : Number(v);
      } else {
        patch[key] = v === "" ? null : v;
      }
    }
  }

  // Drill catalogue fields (code, category code, players, rules, evidence).
  const cat = catalogueFieldsFrom(body);
  if (!cat.ok) return NextResponse.json({ ok: false, error: cat.error.is, error_en: cat.error.en }, { status: 400 });
  Object.assign(patch, cat.fields);

  if (Object.keys(patch).length === 0)
    return NextResponse.json({ ok: false, error: "Ekkert að uppfæra" }, { status: 400 });

  // A drill that has been run is defined by its pitch and players: changing them would re-label that
  // history, so the change must be saved as a new variant instead. Filling in a value that was never set
  // (e.g. outfield players on an older drill) completes the definition and is not a change.
  const defining = DEFINING_FIELDS.filter((k) => k in patch);
  if (defining.length) {
    const { data: cur } = await supabase.from("drill_library").select(defining.join(",")).eq("id", id).maybeSingle();
    const changed = defining.filter((k) => {
      const before = (cur as Record<string, unknown> | null)?.[k] ?? null;
      const after = patch[k] ?? null;
      if (before == null) return false;
      return Number(before) !== (after == null ? null : Number(after));
    });
    if (changed.length) {
      // The drill's own team (a coach's own drill: the coach's team) — never another club's rows.
      const runTeam = ("teamId" in access ? access.teamId : null) ?? authRes.primaryTeamId;
      const { count } = runTeam
        ? await supabase.from("player_drill_load").select("player_id", { count: "exact", head: true }).eq("drill_id", id).eq("team_id", runTeam)
        : { count: 0 };
      if ((count ?? 0) > 0) {
        return NextResponse.json({
          ok: false,
          code: "needs_variant",
          changed,
          error: "Þessi æfing hefur verið keyrð. Ný vallarstærð eða nýr leikmannafjöldi er nýtt afbrigði, svo eldri mælingar haldi skilgreiningu sinni.",
          error_en: "This drill has been run. A new pitch size or player count is a new variant, so the earlier measurements keep their definition.",
        }, { status: 409 });
      }
    }
  }

  const { data, error } = await supabase
    .from("drill_library")
    .update(patch)
    .eq("id", id)
    .is("deleted_at", null)
    .select()
    .single();

  if (error) {
    const known = catalogueDbError(error);
    if (known) return NextResponse.json({ ok: false, code: known.code, error: known.error.is, error_en: known.error.en }, { status: 409 });
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, drill: data });
}

// ── DELETE (soft) ──────────────────────────────────────────────────────────────
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const authRes = await authAndGetTeam(req);
  if ("error" in authRes)
    return NextResponse.json({ ok: false, error: authRes.error }, { status: authRes.status });

  const supabase = getSupabase();
  const access = await ensureDrillAccess(supabase, authRes.userId, authRes.primaryTeamId, authRes.role, id, true);
  if ("error" in access)
    return NextResponse.json({ ok: false, error: access.error }, { status: access.status });

  const { error } = await supabase
    .from("drill_library")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  if (error)
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
