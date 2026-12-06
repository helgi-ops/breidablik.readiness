import { NextResponse, after } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { getValdAccountState, listValdSyncHistory, listValdUnmatchedAthletes, syncValdData } from "@/lib/integrations/vald";
import { maskSecret } from "@/lib/integrations/vald/config";
import { runPersonalBestDetection } from "@/lib/notifications/sendPersonalBestNudge";
import { refreshAfterJumpTests } from "@/lib/micropulse/strengthProgramming/cmjDoseRefresh";
import { syncValdSmartSpeed } from "@/lib/integrations/vald/smartspeed";

export const runtime = "nodejs";
// A one-day sync still re-processes the 3-year NordBord/ForceFrame back-fill: 83–108 s
// for Breiðablik. At 60 s runs were cut off mid-way and stayed `running` for good.
export const maxDuration = 300;

async function requireCoach(req: Request): Promise<{ teamId: string; userId: string }> {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) throw new Error("Unauthorized");
  const sb = getSupabaseServer();
  const { data: userRes, error: userErr } = await sb.auth.getUser(token);
  if (userErr || !userRes?.user?.id) throw new Error("Unauthorized");
  const { data: profile, error: profileErr } = await sb.from("profiles").select("role, team_id").eq("id", userRes.user.id).maybeSingle();
  if (profileErr) throw profileErr;
  const role = String((profile as Record<string, unknown> | null)?.role ?? "").toUpperCase();
  const teamId = String((profile as Record<string, unknown> | null)?.team_id ?? "");
  if (!(role === "COACH" || role === "ADMIN" || role === "STAFF")) throw new Error("Forbidden");
  if (!teamId) throw new Error("No team context");
  return { teamId, userId: userRes.user.id };
}

export async function GET(req: Request) {
  try {
    const { teamId } = await requireCoach(req);
    const [account, history, unmatched] = await Promise.all([
      getValdAccountState(teamId),
      listValdSyncHistory(teamId),
      listValdUnmatchedAthletes(teamId).catch(() => []),
    ]);
    return NextResponse.json({
      ok: true,
      account: account
        ? {
            ...account,
            encrypted_client_id: maskSecret(account.encrypted_client_id),
            encrypted_client_secret: account.encrypted_client_secret ? "saved" : null,
            encrypted_api_key: maskSecret(account.encrypted_api_key),
            encrypted_access_token: account.encrypted_access_token ? "saved" : null,
            encrypted_refresh_token: account.encrypted_refresh_token ? "saved" : null,
          }
        : null,
      history,
      unmatched,
    });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Unable to load VALD state." }, { status: 400 });
  }
}

export async function POST(req: Request) {
  try {
    const { teamId, userId } = await requireCoach(req);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    // SmartSpeed sprints (10 m / 30 m → the test table) run beside the main sync, so the button takes no longer;
    // that sync never throws and never fails the main one.
    const [result, smartspeed] = await Promise.all([
      syncValdData({
        teamId,
        dateFrom: typeof body.dateFrom === "string" ? body.dateFrom : null,
        dateTo: typeof body.dateTo === "string" ? body.dateTo : null,
        athleteIds: Array.isArray(body.athleteIds) ? body.athleteIds.map(String) : null,
        syncType: "manual",
        requestedBy: userId,
      }),
      syncValdSmartSpeed(teamId),
    ]);
    // Record any new personal bests from the freshly-synced tests (write-only —
    // lights up the coach's CMJ table + the player's card now; the daily cron
    // sends the celebratory push in courteous hours). Best-effort, never blocks.
    if (result.status !== "failed") {
      try {
        await runPersonalBestDetection(getSupabaseServer(), { now: new Date().toISOString(), recencyDays: 14, teamId, writeOnly: true });
      } catch { /* PB detection is non-critical to the sync */ }
      // Today's jump tests feed today's gym dose and the coach's pre-match line (strength-day-rules §3). After the
      // response; never blocks or fails the sync.
      after(() => refreshAfterJumpTests(getSupabaseServer(), teamId, new Intl.DateTimeFormat("en-CA", { timeZone: "Atlantic/Reykjavik" }).format(new Date())));
    }
    return NextResponse.json({ ok: result.status !== "failed", ...result, smartspeed });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "VALD sync failed." }, { status: 400 });
  }
}
