/**
 * GET /api/coach/display/lift-loads?md=MD-4 — each player's weight (kg) for the lifts bar speed covers, for the gym
 * TV (`/coach/display`, 2026-12-08: "the weights must show in the players' app and on the TV view").
 *
 * - `team`: for the chosen MD day's template view — every lift the day rule gives a bar-speed zone, with each
 *   available player's weight for it and how many have no measured set yet.
 * - `sent`: for the individual sessions sent today — per player and lift, the weight for the speed target of HIS
 *   session item (`resolveLiftZone`: the item's zone, his session's MD day, else the written % of max), or what he
 *   lifted last time when the item has no target. The same read as his phone.
 *
 * Nothing stored: read from the measured sets every time (loadFromSpeed.ts), so the TV, the phone and the coach panel
 * show one number. Injured / rehab players are not named (the TV is in the gym). Coach of the team only
 * (requireCoachAccessForTeam); every read is scoped to that team's roster. Read-only. Rules, not AI. Never the
 * readiness colour.
 */
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { requireCoachAccessForTeam } from "@/lib/session-rpe/server";
import { authErrorToResponse } from "@/lib/auth/httpError";
import { getDateKeyInTimezone, getOperationalTimezone } from "@/lib/notifications/schedule";
import { unavailablePlayerIds } from "@/lib/micropulse/goalPlan/todayLoader";
import { shortNames, type DisplayLoad } from "@/lib/micropulse/strengthProgramming/goalDisplay";
import { libraryExerciseFor } from "@/lib/micropulse/strengthProgramming/todayLiftRx";
import { speedZoneText } from "@/lib/micropulse/strengthProgramming/weekRule";
import { loadTeamSpeedSets } from "@/lib/micropulse/vbtLoad/server";
import {
  buildLoadSpeedModel, lastLifted, liftIdInText, resolveLiftZone, squadSlope, suggestLoad, VBT_LOAD_LIFTS, type SpeedSet,
} from "@/lib/micropulse/vbtLoad/loadFromSpeed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type LiftLoadsTeamLift = { liftId: string; name: string; zone: string; loads: DisplayLoad[]; noNumber: number };
export type LiftLoadsResponse = {
  ok: true;
  date: string;
  md: string | null;
  team: LiftLoadsTeamLift[];
  /** playerId → liftId → his weight today. */
  sent: Record<string, Record<string, { kg: number; kind: DisplayLoad["kind"] }>>;
};

const MD_RE = /^MD[+-]\d$/;

export async function GET(req: Request) {
  try {
    const sb = getSupabaseServer();
    const { teamId } = await requireCoachAccessForTeam(sb, req);
    if (!teamId) return NextResponse.json({ error: "No team" }, { status: 400 });
    const mdParam = (new URL(req.url).searchParams.get("md") ?? "").toUpperCase();
    const md = MD_RE.test(mdParam) ? mdParam : null;
    const date = getDateKeyInTimezone(new Date(), getOperationalTimezone());

    const [{ data: playersData }, { data: overrides }] = await Promise.all([
      sb.from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true),
      sb.from("player_today_strength_override").select("player_id, md_context, structure").eq("team_id", teamId).eq("entry_date", date),
    ]);
    const roster = ((playersData ?? []) as { id: string; full_name: string | null }[]).map((p) => ({ id: p.id, name: p.full_name ?? "" }));
    const ids = roster.map((p) => p.id);
    const [sets, out] = await Promise.all([loadTeamSpeedSets(sb, ids), unavailablePlayerIds(sb, ids)]);
    const players = roster.filter((p) => !out.has(p.id));
    const short = shortNames(players);
    const slope = new Map(Object.keys(VBT_LOAD_LIFTS).map((id) => [id, squadSlope(sets.get(id) ?? [])] as const));
    const ownSets = (liftId: string, playerId: string): SpeedSet[] => (sets.get(liftId) ?? []).filter((s) => s.playerId === playerId);

    // The team's MD day: every lift the day rule gives a zone.
    const team: LiftLoadsTeamLift[] = [];
    for (const [liftId, lift] of Object.entries(VBT_LOAD_LIFTS)) {
      const { zone, basis } = resolveLiftZone(md, liftId);
      if (!zone) continue;
      const loads: DisplayLoad[] = [];
      let noNumber = 0;
      for (const p of players) {
        const s = suggestLoad(buildLoadSpeedModel(ownSets(liftId, p.id), slope.get(liftId) ?? null), zone, date, null, basis);
        if (s) loads.push({ name: short.get(p.id) ?? "", kg: s.kg, kind: s.stale ? "start" : "suggested" });
        else noNumber++;
      }
      loads.sort((a, b) => a.name.localeCompare(b.name, "is"));
      team.push({ liftId, name: lift.name, zone: speedZoneText(zone), loads, noNumber });
    }

    // The individual sessions sent today: each item's own target.
    const sent: LiftLoadsResponse["sent"] = {};
    const onTeam = new Set(ids);
    for (const row of (overrides ?? []) as { player_id: string; md_context: string | null; structure: unknown }[]) {
      if (!onTeam.has(row.player_id) || !Array.isArray(row.structure)) continue;
      const mine: Record<string, { kg: number; kind: DisplayLoad["kind"] }> = {};
      for (const block of row.structure as { items?: unknown }[]) {
        for (const raw of Array.isArray(block?.items) ? (block.items as unknown[]) : []) {
          const item = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
          const name = item ? String(item.name ?? item.title ?? item.exercise ?? "") : typeof raw === "string" ? raw : "";
          const lib = item ? libraryExerciseFor(item.exerciseId, name) : null;
          const liftId = lib && VBT_LOAD_LIFTS[lib.id] ? lib.id : liftIdInText(name);
          if (!liftId || mine[liftId]) continue;
          const own = ownSets(liftId, row.player_id);
          const { zone, basis } = resolveLiftZone(row.md_context, liftId, item?.speedZone, (item?.goalPlan as { quality?: unknown } | undefined)?.quality, typeof item?.method === "string" ? item.method : null);
          const s = zone ? suggestLoad(buildLoadSpeedModel(own, slope.get(liftId) ?? null), zone, date, basis?.kind === "item" ? basis.goal : null, basis) : null;
          const last = s ? null : lastLifted(own, date);
          if (s) mine[liftId] = { kg: s.kg, kind: s.stale ? "start" : "suggested" };
          else if (last) mine[liftId] = { kg: last.kg, kind: "last" };
        }
      }
      if (Object.keys(mine).length) sent[row.player_id] = mine;
    }

    return NextResponse.json({ ok: true, date, md, team, sent } satisfies LiftLoadsResponse);
  } catch (e) {
    return authErrorToResponse(e) ?? NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
