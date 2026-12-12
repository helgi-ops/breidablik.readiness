import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";

/**
 * The signed-in user's own profile row and their team's rows, read once per page and shared.
 *
 * Opening the player app read the same `profiles` row 10 times and the same `teams` row 9 times (12 Dec 2026,
 * one player, edge logs): the auth redirect, the PWA manifest, the PT guard, the consent prompt, the tab shell,
 * Today and the team-mode hook each asked for their own few columns. On the small database every one of those
 * waits in the same queue as the readiness reads, and the 15:00 burst that day ended in a full hang.
 *
 * Each reader now asks here. The first call fetches the full set of columns those readers use; calls in the next
 * minute get the same answer without a request (a call made while the first is in flight shares it). Errors and
 * missing rows are never kept, so the next call asks again. Switching team and linking a player both reload the
 * page, which empties this cache. RLS still decides what comes back: this is the same query, asked once.
 */

const TTL_MS = 60_000;

export const PROFILE_COLUMNS = "id, role, team_id, player_id, display_name";
export const TEAM_COLUMNS =
  "id, name, club_short_name, club_logo_url, club_theme_color, plan_tier, sport, team_type, strength_auto_send, strength_send_mode";
/** Never add the Catapult key columns here: this is read in the browser. */
export const TEAM_SETTINGS_COLUMNS = "team_id, uses_wellness_features, sport_type, indoor_mode";

export type MyProfileRow = {
  id: string;
  role: string | null;
  team_id: string | null;
  player_id: string | null;
  display_name: string | null;
};

export type TeamRow = {
  id: string;
  name: string | null;
  club_short_name: string | null;
  club_logo_url: string | null;
  club_theme_color: string | null;
  plan_tier: string | null;
  sport: string | null;
  team_type: string | null;
  strength_auto_send: boolean | null;
  strength_send_mode: string | null;
};

export type TeamSettingsRow = {
  team_id: string;
  uses_wellness_features: boolean | null;
  sport_type: string | null;
  indoor_mode: boolean | null;
};

export type RowResult<T> = { data: T | null; error: PostgrestError | null };

type Entry = { at: number; promise: Promise<RowResult<unknown>> };
const cache = new Map<string, Entry>();

function cached<T>(key: string, fetcher: () => PromiseLike<RowResult<T>>, now: () => number): Promise<RowResult<T>> {
  const hit = cache.get(key);
  if (hit && now() - hit.at < TTL_MS) return hit.promise as Promise<RowResult<T>>;
  const promise = Promise.resolve(fetcher()).then(
    (res) => {
      const out: RowResult<T> = { data: (res?.data ?? null) as T | null, error: res?.error ?? null };
      // Keep only a real row: a miss or an error is asked again next time.
      if (out.error || out.data == null) {
        if (cache.get(key)?.promise === promise) cache.delete(key);
      }
      return out;
    },
    (err: unknown) => {
      if (cache.get(key)?.promise === promise) cache.delete(key);
      throw err;
    },
  );
  cache.set(key, { at: now(), promise: promise as Promise<RowResult<unknown>> });
  return promise;
}

/** The signed-in user's own `profiles` row (by auth user id). */
export function getMyProfile(sb: SupabaseClient, userId: string, now: () => number = Date.now): Promise<RowResult<MyProfileRow>> {
  return cached<MyProfileRow>(
    `profile:${userId}`,
    () => sb.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).maybeSingle() as unknown as PromiseLike<RowResult<MyProfileRow>>,
    now,
  );
}

/** One `teams` row. */
export function getTeamRow(sb: SupabaseClient, teamId: string, now: () => number = Date.now): Promise<RowResult<TeamRow>> {
  return cached<TeamRow>(
    `team:${teamId}`,
    () => sb.from("teams").select(TEAM_COLUMNS).eq("id", teamId).maybeSingle() as unknown as PromiseLike<RowResult<TeamRow>>,
    now,
  );
}

/** One `team_settings` row (the browser-safe columns only). */
export function getTeamSettingsRow(
  sb: SupabaseClient,
  teamId: string,
  now: () => number = Date.now,
): Promise<RowResult<TeamSettingsRow>> {
  return cached<TeamSettingsRow>(
    `team_settings:${teamId}`,
    () =>
      sb.from("team_settings").select(TEAM_SETTINGS_COLUMNS).eq("team_id", teamId).maybeSingle() as unknown as PromiseLike<
        RowResult<TeamSettingsRow>
      >,
    now,
  );
}

/** Forget every kept row (tests; or after a write to one of these rows without a reload). */
export function clearSessionRows(): void {
  cache.clear();
}
