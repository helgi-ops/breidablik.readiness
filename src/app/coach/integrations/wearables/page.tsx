"use client";

/**
 * Wearables (coach, 2026-12-07): who on the team has a watch connected (WHOOP, Polar, Garmin…) and whether each
 * connection is still delivering. Replaces the old WHOOP-only page at /settings/integrations, which read a table that
 * no longer exists and so always said "Not connected".
 *
 * Read: one sentence → the players that need a look, each with the reason → the full table. Connection status only;
 * sleep / HRV / recovery values stay on the readiness surfaces. Players connect their own watch in the app.
 */

import * as React from "react";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import { shortDate, type TeamWearableStatus, type WearableState } from "@/lib/wearables/teamStatus";

const STATE_LABEL: Record<WearableState, { EN: string; IS: string; cls: string }> = {
  ok: { EN: "Delivering", IS: "Skilar gögnum", cls: "bg-emerald-50 text-emerald-700" },
  no_data: { EN: "No new data", IS: "Engin ný gögn", cls: "bg-amber-50 text-amber-800" },
  stale: { EN: "Not syncing", IS: "Samstillir ekki", cls: "bg-red-50 text-red-700" },
  error: { EN: "Sync error", IS: "Villa", cls: "bg-red-50 text-red-700" },
};

function syncedAgo(iso: string | null, IS: boolean): string {
  if (!iso) return IS ? "aldrei" : "never";
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  const h = Math.round(ms / 3_600_000);
  if (h < 1) return IS ? "rétt í þessu" : "just now";
  if (h < 24) return IS ? `fyrir ${h} klst.` : `${h} h ago`;
  const d = Math.round(h / 24);
  return IS ? `fyrir ${d} ${d === 1 ? "degi" : "dögum"}` : `${d} d ago`;
}

export default function CoachWearablesPage() {
  const [lang] = useLang();
  const IS = lang === "IS";
  const L = IS ? "IS" : "EN";
  const [status, setStatus] = React.useState<TeamWearableStatus | null>(null);
  const [state, setState] = React.useState<"loading" | "ok" | "error">("loading");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      setState("loading");
      try {
        const { data: { session } } = await getSupabaseClient().auth.getSession();
        if (!session?.access_token) throw new Error(IS ? "Þú ert ekki innskráð(ur)." : "You are not signed in.");
        const res = await fetch(`/api/coach/wearables/status?lang=${L}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        });
        const j = (await res.json().catch(() => null)) as { ok?: boolean; status?: TeamWearableStatus; error?: string } | null;
        if (!alive) return;
        if (!res.ok || !j?.status) throw new Error(j?.error || (IS ? "Tókst ekki að sækja stöðuna." : "Could not load the status."));
        setStatus(j.status);
        setState("ok");
      } catch (e) {
        if (!alive) return;
        setError(e instanceof Error ? e.message : String(e));
        setState("error");
      }
    })();
    return () => { alive = false; };
  }, [IS, L]);

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-6">
      <div>
        <Link href="/coach/integrations" className="text-xs font-semibold text-zinc-500 hover:text-zinc-700">
          ← {IS ? "Tengingar" : "Integrations"}
        </Link>
        <h1 className="mt-1 font-display text-xl font-bold text-zinc-950">{IS ? "Úr og armbönd" : "Wearables"}</h1>
        <p className="mt-1 text-sm text-zinc-600">
          {IS
            ? "WHOOP, Polar, Garmin og fleiri: hverjir eru tengdir og hvort gögnin berast."
            : "WHOOP, Polar, Garmin and others: who is connected and whether the data is arriving."}
        </p>
      </div>

      {state === "loading" ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 text-sm text-zinc-500 shadow-sm">{IS ? "Sæki stöðu…" : "Loading…"}</div>
      ) : state === "error" || !status ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      ) : (
        <>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
            <p className="text-[15px] font-semibold leading-snug text-zinc-900">{status.verdict}</p>
            {status.facts.length ? (
              <ul className="mt-2 space-y-1 text-[13px] leading-snug text-zinc-700">
                {status.facts.map((f, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-zinc-400" aria-hidden />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-2 text-[11px] text-zinc-500">
              {IS
                ? "Samstillt sjálfkrafa á hverjum morgni (kl. 05–09). Leikmenn tengja úrið sjálfir í appinu: More → Tengingar."
                : "Synced automatically every morning (05:00–09:00). Players connect their own watch in the app: More → Integrations."}
            </p>
          </div>

          {status.rows.length ? (
            <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <table className="w-full min-w-[560px] text-left text-[13px]">
                <thead className="border-b border-zinc-200 text-[11px] uppercase tracking-wide text-zinc-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold">{IS ? "Leikmaður" : "Player"}</th>
                    <th className="px-3 py-2 font-semibold">{IS ? "Úr" : "Device"}</th>
                    <th className="px-3 py-2 font-semibold">{IS ? "Staða" : "Status"}</th>
                    <th className="px-3 py-2 font-semibold">{IS ? "Síðast samstillt" : "Last synced"}</th>
                    <th className="px-3 py-2 font-semibold">{IS ? "Nýjustu gögn" : "Newest data"}</th>
                    <th className="px-3 py-2 font-semibold">{IS ? "Tengt síðan" : "Connected since"}</th>
                  </tr>
                </thead>
                <tbody>
                  {status.rows.map((r, i) => {
                    const s = STATE_LABEL[r.state];
                    return (
                      <tr key={`${r.playerId}-${r.provider}-${i}`} className="border-t border-zinc-100 align-top">
                        <td className="px-3 py-2 font-medium text-zinc-900">
                          {r.name}
                          {r.reason ? <div className="mt-0.5 text-[11px] font-normal text-zinc-500">{r.reason}</div> : null}
                        </td>
                        <td className="px-3 py-2 text-zinc-700">{r.providerLabel}</td>
                        <td className="px-3 py-2">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${s.cls}`}>{s[L]}</span>
                        </td>
                        <td className="px-3 py-2 tabular-nums text-zinc-700">{syncedAgo(r.lastSyncedAt, IS)}</td>
                        <td className="px-3 py-2 tabular-nums text-zinc-700">{shortDate(r.lastDataDate, L)}</td>
                        <td className="px-3 py-2 tabular-nums text-zinc-500">{shortDate(r.connectedAt, L)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      )}
    </main>
  );
}
