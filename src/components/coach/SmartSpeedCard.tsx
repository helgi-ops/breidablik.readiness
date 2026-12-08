"use client";

/**
 * SmartSpeed sprints on the VALD Assessment page (2026-12-06): verdict (latest vs own best) → plain facts → the
 * per-day history and the run notes (10 m split, impossible times left out) behind "Show details". Reads the
 * existing coach fitness-test route; self-hides when the player has no SmartSpeed rows. Never the readiness colour.
 * For football teams each distance also says how the time compares with one cited reference group (smartspeedRead.ts).
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { buildSmartSpeedRead, SPRINT_SETUP_CAVEAT, type SmartSpeedRead, type SmartSpeedRow } from "@/lib/integrations/vald/smartspeedRead";
import type { PopKey } from "@/lib/micropulse/vald/benchmarks";

const CITATION = "Haugen & Buchheit 2016 · Nimphius 2016";

/** `onRead` hands the same read to the page's PDF (one fetch, one wording). */
export default function SmartSpeedCard({ playerId, pop, onRead }: { playerId: string; pop?: PopKey | null; onRead?: (read: SmartSpeedRead | null) => void }) {
  const [rows, setRows] = useState<{ for: string; list: SmartSpeedRow[] } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const { data: { session } } = await sb.auth.getSession();
        if (!session) return;
        const res = await fetch(`/api/coach/fitness-test?player=${encodeURIComponent(playerId)}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        });
        const json = (await res.json().catch(() => null)) as { tests?: SmartSpeedRow[] } | null;
        if (alive) setRows({ for: playerId, list: Array.isArray(json?.tests) ? json.tests : [] });
      } catch { /* optional card — never break the page */ }
    })();
    return () => { alive = false; };
  }, [playerId]);

  const read = useMemo(() => buildSmartSpeedRead(rows?.for === playerId ? rows.list : [], pop ?? null), [rows, playerId, pop]);
  useEffect(() => { onRead?.(rows?.for === playerId && read.present ? read : null); }, [read, rows, playerId, onRead]);
  const hasReference = read.distances.some((d) => d.reference);
  if (!read.present) return null;

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-sm font-semibold text-zinc-900">Sprint (timing gates)</div>
        <div className="flex items-baseline gap-3 text-[11px] text-zinc-400">
          <span>SmartSpeed · {read.distances[0].latest.date}</span>
          <Link href={`/coach/sprint-testing?date=${read.distances[0].latest.date}`} className="text-[#2740e6] hover:underline">Squad table →</Link>
        </div>
      </div>
      <p className="mt-1.5 text-[15px] font-bold text-zinc-900">{read.verdict}</p>
      <ul className="mt-1.5 space-y-0.5 text-[13px] text-zinc-600">
        {read.facts.map((f) => <li key={f}>{f}</li>)}
      </ul>
      <button type="button" onClick={() => setOpen((o) => !o)} className="mt-2 flex items-center gap-1 text-[12px] font-medium text-[#2740e6]">
        {open ? "Hide details" : "Show details"} <span className="text-[10px]">{open ? "▴" : "▾"}</span>
      </button>
      {open ? (
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {read.distances.map((d) => (
            <div key={d.type} className="min-w-0">
              <div className="overflow-x-auto rounded-lg border border-zinc-100">
                <table className="w-full text-[12px]">
                  <thead>
                    <tr className="border-b border-zinc-100 bg-zinc-50 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                      <th className="px-2.5 py-1.5 text-left">{d.label} · date</th>
                      <th className="px-2.5 py-1.5 text-right">Best time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-50">
                    {d.history.map((h, i) => (
                      <tr key={h.date} className={i === 0 ? "bg-[#f7f9ff]" : ""}>
                        <td className="px-2.5 py-1.5 text-zinc-500">{h.date}{i === 0 ? " · latest" : ""}</td>
                        <td className={`px-2.5 py-1.5 text-right tabular-nums font-semibold ${h.date === d.best.date ? "text-[#1c7a4a]" : "text-zinc-700"}`}>
                          {h.seconds.toFixed(2)} s{h.date === d.best.date ? " · best" : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {d.latest.note ? <p className="mt-1 text-[11px] leading-snug text-zinc-500">{d.latest.note}</p> : null}
              {d.reference ? (
                <p className="mt-1 text-[11px] leading-snug text-zinc-500">
                  <span className="font-semibold text-zinc-700">Reference {d.label}: {d.reference.value}</span> — {d.reference.group}; {d.reference.setup} ({d.reference.citation}).
                </p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      <p className="mt-2 text-[11px] text-zinc-400">
        Standing start, best valid trial per day; lower is faster. {hasReference ? <>The verdict is the player&apos;s own best; the reference is one published group, not a grade. {SPRINT_SETUP_CAVEAT}</> : <>Compared with the player&apos;s own best (no published reference set for this team&apos;s population).</>}
        <span className="ml-1 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-zinc-500">{CITATION}</span>
      </p>
    </div>
  );
}
