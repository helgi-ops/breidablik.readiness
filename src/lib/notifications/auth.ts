import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { tokenNeedsCode } from "@/lib/auth/twoStep";
import { needsMfaStep } from "@/lib/auth/mfaText";
import { verifiedUserIdFromToken } from "@/lib/auth/verifyAccessToken";

function bearerFromRequest(req: Request) {
  const auth = req.headers.get("authorization") || "";
  return auth.startsWith("Bearer ") ? auth.slice(7) : "";
}

async function getUserIdFromCookieSession(): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;

  const cookieStore = await cookies();
  const serverClient = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return cookieStore.getAll().map((c) => ({ name: c.name, value: c.value }));
      },
      setAll(cookiesToSet) {
        try {
          for (const c of cookiesToSet) {
            cookieStore.set(c.name, c.value, c.options);
          }
        } catch {
          // Read-only cookie contexts are valid in some route executions.
          // In that case we still allow server-side auth reads via existing cookies.
        }
      },
    },
  });

  const { data, error } = await serverClient.auth.getUser();
  if (error || !data?.user?.id) return null;

  // Two-step sign-in: a session that still owes a code gets no user (docs/security/admin-mfa.md).
  const { data: sessionData } = await serverClient.auth.getSession();
  if (tokenNeedsCode(sessionData.session?.access_token)) return null;
  const { data: aal } = await serverClient.auth.mfa.getAuthenticatorAssuranceLevel();
  if (needsMfaStep(aal)) return null;
  return data.user.id;
}

/**
 * The signed-in user's id from the request's Bearer token (or the cookie session when there is none).
 *
 * The token is verified locally (signature + expiry, see verifiedUserIdFromToken) instead of calling Supabase Auth on
 * every request. Pass `requireLiveSession: true` where a signed-out session must stop working at once rather than
 * when its token expires (admin routes).
 */
export async function getUserIdFromBearer(
  sb: SupabaseClient,
  req: Request,
  opts?: { requireLiveSession?: boolean },
): Promise<string | null> {
  const token = bearerFromRequest(req);
  if (!token) {
    return getUserIdFromCookieSession();
  }

  // The proxy refuses these too; checked here as well so the helper never vouches for a session owing a code.
  if (tokenNeedsCode(token)) return null;
  if (opts?.requireLiveSession) {
    const { data, error } = await sb.auth.getUser(token);
    if (!error && data?.user?.id) return data.user.id;
  } else {
    const userId = await verifiedUserIdFromToken(sb, token);
    if (userId) return userId;
  }

  return getUserIdFromCookieSession();
}

/**
 * Drop-in for `sb.auth.getUser(token)` in routes that already pulled the Bearer token out themselves: the token
 * is verified locally (no /auth/v1/user call), and a session that still owes a two-step code gets no user.
 * No cookie fallback, so a route that answered 401 for a bad token still does. Used by the routes every coach or
 * player page load hits (2 Dec 2026: 26 /auth/v1/user calls from the server per coach Today load).
 */
export async function verifiedUserForToken(sb: SupabaseClient, token: string): Promise<{ id: string } | null> {
  if (!token || tokenNeedsCode(token)) return null;
  const id = await verifiedUserIdFromToken(sb, token);
  return id ? { id } : null;
}

/** The signed-in coach with role + primary team from ONE profiles read. Throws "Unauthorized" / "Forbidden". */
export async function requireCoachProfile(
  sb: SupabaseClient,
  req: Request,
): Promise<{ userId: string; role: string; teamId: string | null }> {
  const userId = await getUserIdFromBearer(sb, req);
  if (!userId) {
    throw new Error("Unauthorized");
  }

  const { data, error } = await sb.from("profiles").select("role, team_id").eq("id", userId).maybeSingle();
  if (error) throw new Error(error.message);

  const prof = data as { role?: string | null; team_id?: string | null } | null;
  const role = String(prof?.role ?? "").toUpperCase();
  const isCoach = role === "COACH" || role === "ADMIN" || role === "STAFF";
  if (!isCoach) {
    throw new Error("Forbidden");
  }

  return { userId, role, teamId: prof?.team_id ?? null };
}

export async function requireCoachUserId(sb: SupabaseClient, req: Request): Promise<string> {
  return (await requireCoachProfile(sb, req)).userId;
}

/**
 * user id → player id, kept 60 s per server instance. Every player API route resolves this, so one app open
 * repeated the same `players` lookup ~8 times (13 Nov 2026, 09:01). Only found links are cached, so a player who
 * links their account is picked up on the next request; a re-link to another player shows within a minute.
 */
const PLAYER_LINK_TTL_MS = 60_000;
const PLAYER_LINK_MAX = 1000;
const playerLinkCache = new Map<string, { playerId: string; at: number }>();
const playerTeamCache = new Map<string, { teamId: string; at: number }>();
// Lookups running right now. The app's ~25 player routes ask in the same second, before the first answer is kept,
// so without this each of them still read the same row (12 Dec 2026: 7 + 7 reads in one open).
const playerLinkRunning = new Map<string, Promise<string | null>>();
const playerTeamRunning = new Map<string, Promise<string | null>>();

/** Test hook. */
export function resetPlayerLinkCache() {
  playerLinkCache.clear();
  playerTeamCache.clear();
  playerLinkRunning.clear();
  playerTeamRunning.clear();
}

function keepTeam(playerId: string, teamId: string) {
  if (playerTeamCache.size >= PLAYER_LINK_MAX) playerTeamCache.clear();
  playerTeamCache.set(playerId, { teamId, at: Date.now() });
}

/** One lookup per key at a time; a failed one is never kept (every waiting caller gets its error). */
function shareRunning(running: Map<string, Promise<string | null>>, key: string, read: () => Promise<string | null>): Promise<string | null> {
  const now = running.get(key);
  if (now) return now;
  const p = read().finally(() => { if (running.get(key) === p) running.delete(key); });
  running.set(key, p);
  return p;
}

export async function resolvePlayerIdForUser(sb: SupabaseClient, userId: string): Promise<string | null> {
  const hit = playerLinkCache.get(userId);
  if (hit && Date.now() - hit.at < PLAYER_LINK_TTL_MS) return hit.playerId;
  return shareRunning(playerLinkRunning, userId, async () => {
    const found = await lookupPlayerIdForUser(sb, userId);
    if (found) {
      if (playerLinkCache.size >= PLAYER_LINK_MAX) playerLinkCache.clear();
      playerLinkCache.set(userId, { playerId: found, at: Date.now() });
    }
    return found;
  });
}

/**
 * The signed-in player's OWN team, kept 60 s like the link above (the link lookup already reads it, so this is
 * usually no read at all). Only for routes where `playerId` comes from the player's own token: a player who moves
 * club can see the old team for up to a minute. Anything that decides a COACH's access, or writes a new link, reads
 * the row fresh (`getPlayerTeamId` in session-rpe/server.ts).
 */
export async function ownTeamIdForPlayer(sb: SupabaseClient, playerId: string): Promise<string | null> {
  const hit = playerTeamCache.get(playerId);
  if (hit && Date.now() - hit.at < PLAYER_LINK_TTL_MS) return hit.teamId;
  return shareRunning(playerTeamRunning, playerId, async () => {
    const { data, error } = await sb.from("players").select("team_id").eq("id", playerId).maybeSingle();
    if (error) throw new Error(error.message);
    const teamId = (data as { team_id?: string | null } | null)?.team_id ?? null;
    if (teamId) keepTeam(playerId, teamId);
    return teamId;
  });
}

async function lookupPlayerIdForUser(sb: SupabaseClient, userId: string): Promise<string | null> {
  const { data: byPlayers, error: byPlayersErr } = await sb.from("players").select("id, team_id").eq("user_id", userId).maybeSingle();
  if (byPlayersErr) throw new Error(byPlayersErr.message);

  const row = byPlayers as { id?: string | null; team_id?: string | null } | null;
  const playerFromPlayers = row?.id ?? null;
  if (playerFromPlayers) {
    if (row?.team_id) keepTeam(playerFromPlayers, row.team_id);
    return playerFromPlayers;
  }

  const { data: byProfile, error: byProfileErr } = await sb
    .from("profiles")
    .select("player_id")
    .eq("id", userId)
    .maybeSingle();

  if (byProfileErr) throw new Error(byProfileErr.message);
  return (byProfile as { player_id?: string | null } | null)?.player_id ?? null;
}
