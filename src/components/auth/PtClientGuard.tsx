"use client";

/**
 * PtClientGuard — bounces PT clients off the football team/player surface.
 *
 * A PT client (player role on a team_type='personal_trainer' team) should only
 * ever see the /client PWA. The post-login router already sends them there, but
 * nothing stopped a typed URL, browser history, or a stale PWA start_url from
 * landing them on /team or /player — where they'd get a full football nav.
 * Mount this at the top of those entry points; it redirects PT clients to
 * /client and renders nothing.
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { getSessionUser } from "@/lib/client/sessionUser";
import { getMyProfile, getTeamRow } from "@/lib/client/sessionRows";

export default function PtClientGuard() {
  const router = useRouter();
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const user = await getSessionUser(supabase);
        if (!user) return;
        const { data: p } = await getMyProfile(supabase, user.id);
        if (String(p?.role ?? "").toLowerCase() !== "player" || !p?.team_id) return;
        const { data: team } = await getTeamRow(supabase, p.team_id);
        const isPtClient = String(team?.team_type ?? "").toLowerCase() === "personal_trainer";
        if (active && isPtClient) router.replace("/client");
      } catch { /* fail open — guard is best-effort */ }
    })();
    return () => { active = false; };
  }, [router]);
  return null;
}
