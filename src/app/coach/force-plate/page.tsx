"use client";

/**
 * VALD Assessment — one page, no player list (2026-12-06, the coach's call: the list was an extra click). Opens on
 * `?player=`, else the player last opened here, else the first on the roster; the dropdown at the top of the results
 * switches player (`?player=` in the URL, so Back and shared links work). The results: ValdAssessmentView.
 */
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabaseClient";
import ValdAssessmentView from "@/components/coach/ValdAssessmentView";

type Player = { id: string; full_name: string };
const LAST_KEY = "vald-assessment:last-player";

function readLast(): string | null {
  try { return window.localStorage.getItem(LAST_KEY); } catch { return null; }
}
function writeLast(id: string) {
  try { window.localStorage.setItem(LAST_KEY, id); } catch { /* private mode — fine */ }
}

export default function ForcePlateAssessmentPage() {
  return (
    <Suspense fallback={null}>
      <ForcePlateAssessment />
    </Suspense>
  );
}

function ForcePlateAssessment() {
  const router = useRouter();
  const playerParam = useSearchParams().get("player");
  const [players, setPlayers] = useState<Player[]>([]);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [rosterLoaded, setRosterLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const { data: { session } } = await sb.auth.getSession();
        if (!session) { if (alive) setRosterError("Not signed in."); return; }
        const { data: prof } = await sb.from("profiles").select("team_id").eq("id", session.user.id).maybeSingle();
        const teamId = (prof as { team_id?: string } | null)?.team_id ?? null;
        if (!teamId) { if (alive) setRosterError("Not linked to a team."); return; }
        const { data: roster } = await sb.from("players").select("id, full_name").eq("team_id", teamId).eq("is_active", true).order("full_name");
        if (alive) setPlayers((roster ?? []) as Player[]);
      } catch (e) {
        if (alive) setRosterError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (alive) setRosterLoaded(true);
      }
    })();
    return () => { alive = false; };
  }, []);

  // No player in the URL: open the last one viewed here (if still on the roster), else the first.
  useEffect(() => {
    if (playerParam || !rosterLoaded || !players.length) return;
    const last = readLast();
    const pick = last && players.some((p) => p.id === last) ? last : players[0].id;
    router.replace(`/coach/force-plate?player=${encodeURIComponent(pick)}`);
  }, [playerParam, rosterLoaded, players, router]);

  useEffect(() => { if (playerParam) writeLast(playerParam); }, [playerParam]);

  if (playerParam) {
    return (
      <ValdAssessmentView
        key={playerParam}
        playerId={playerParam}
        initialPlayers={players}
        onSwitchPlayer={(id) => router.push(`/coach/force-plate?player=${encodeURIComponent(id)}`)}
      />
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl p-4 text-sm md:p-6">
      <h1 className="text-xl font-bold tracking-tight text-zinc-900">VALD Assessment</h1>
      <p className={`mt-2 ${rosterError ? "text-[#a83e28]" : "text-zinc-500"}`}>
        {rosterError ?? (rosterLoaded && !players.length ? "No active players on this team yet." : "Loading…")}
      </p>
    </div>
  );
}
