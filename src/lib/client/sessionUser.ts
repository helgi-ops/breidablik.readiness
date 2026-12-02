import type { SupabaseClient, User } from "@supabase/supabase-js";

/**
 * The signed-in user from the browser's stored session — no network call.
 *
 * `auth.getUser()` asks Supabase Auth on every call (GET /auth/v1/user). On page load each component did that on
 * its own, one after another, before fetching anything: 13 calls on the coach Today page and 8 on the player app
 * (2 Dec 2026), each ~150 ms and more when the database is busy. For "who is signed in, so I know which rows to
 * read" the stored session is enough: the database still checks the token on every query (RLS) and our API
 * routes verify it server-side, so this does not widen what anyone can read.
 *
 * `getSession()` refreshes an expired token itself, so the user returned here has a usable token.
 */
export async function getSessionUser(sb: SupabaseClient): Promise<User | null> {
  try {
    const { data } = await sb.auth.getSession();
    return data?.session?.user ?? null;
  } catch {
    return null;
  }
}
