"use client";

/**
 * Jump-fatigue line on the VALD Assessment page (2026-12-06): today's CMJ neuromuscular-fatigue read for one player —
 * verdict → 2–3 plain facts (jump height, contraction time + RSI-modified, how the jump was produced) → the CV-gated
 * phase metrics behind "Show details". Reads the latest vald_daily_player_snapshot (the Today dashboard's CMJ tab
 * reads the same row); `cmjFatigueRead.ts` only words it. Beside the readiness colour, never the colour.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { buildCmjFatigueRead, CMJ_FATIGUE_CITATION, type CmjSnapshotInput } from "@/lib/micropulse/vald/cmjFatigueRead";

const TONE: Record<ReturnType<typeof buildCmjFatigueRead>["tone"], { box: string; text: string; dot: string }> = {
  down: { box: "border-[#e6b6a6] bg-[#fbf3f0]", text: "text-[#72291c]", dot: "bg-[#a83e28]" },
  watch: { box: "border-[#e9c983] bg-[#fdf8ee]", text: "text-[#7c5210]", dot: "bg-[#de9328]" },
  ok: { box: "border-zinc-200 bg-white", text: "text-zinc-900", dot: "bg-[#1c7a4a]" },
  no_baseline: { box: "border-zinc-200 bg-white", text: "text-zinc-900", dot: "bg-zinc-300" },
  stale: { box: "border-zinc-200 bg-white", text: "text-zinc-700", dot: "bg-zinc-300" },
  none: { box: "border-zinc-200 bg-white", text: "text-zinc-700", dot: "bg-zinc-300" },
};
const STATUS_LABEL: Record<string, string> = { real: "Real change", "worth-watching": "Watch", noise: "Within noise", insufficient: "Too few tests" };
const STATUS_CLASS: Record<string, string> = {
  real: "text-[#a83e28] font-semibold",
  "worth-watching": "text-[#b06a12] font-semibold",
  noise: "text-zinc-500",
  insufficient: "text-zinc-400",
};

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function CmjFatigueLine({ playerId, lastCmjDate = null }: { playerId: string; lastCmjDate?: string | null }) {
  const [snap, setSnap] = useState<{ for: string; row: CmjSnapshotInput } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const { data } = await sb
          .from("vald_daily_player_snapshot")
          .select("snapshot_date, neuromuscular_flag, latest_cmj_at, cmj:explanation->cmj")
          .eq("microplayer_id", playerId)
          .order("snapshot_date", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!alive) return;
        const r = data as { neuromuscular_flag?: string | null; latest_cmj_at?: string | null; cmj?: Record<string, unknown> | null } | null;
        setSnap({ for: playerId, row: r ? { neuromuscularFlag: r.neuromuscular_flag ?? null, latestCmjAt: r.latest_cmj_at ?? null, cmj: r.cmj ?? null } : null });
      } catch {
        if (alive) setSnap({ for: playerId, row: null });
      }
    })();
    return () => { alive = false; };
  }, [playerId]);

  if (!snap || snap.for !== playerId) return null;
  const read = buildCmjFatigueRead(snap.row, localToday(), lastCmjDate);
  const tone = TONE[read.tone];

  return (
    <section className={`rounded-xl border px-4 py-3 ${tone.box}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-[11px] font-bold uppercase tracking-wide text-zinc-500">Jump fatigue check (CMJ · rules)</div>
        <Link href="/coach?tab=vald" className="text-[12px] font-medium text-[#2740e6]">Whole squad on Today →</Link>
      </div>
      <p className={`mt-1 flex items-center gap-2 text-[15px] font-bold ${tone.text}`}>
        <span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} aria-hidden />
        {read.verdict}
      </p>
      <ul className="mt-1 space-y-0.5 text-[13px] text-zinc-600">
        {read.facts.map((f) => <li key={f}>{f}</li>)}
      </ul>
      {read.metrics.length ? (
        <>
          <button type="button" onClick={() => setOpen((o) => !o)} className="mt-2 flex items-center gap-1 text-[12px] font-medium text-[#2740e6]">
            {open ? "Hide details" : "Show details"} <span className="text-[10px]">{open ? "▴" : "▾"}</span>
          </button>
          {open ? (
            <div className="mt-2 overflow-x-auto rounded-lg border border-zinc-100 bg-white">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                    <th className="px-2.5 py-1.5 text-left">Jump measure</th>
                    <th className="px-2.5 py-1.5 text-right">vs his usual</th>
                    <th className="px-2.5 py-1.5 text-right">Needs to move</th>
                    <th className="px-2.5 py-1.5 text-right">Read</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-50">
                  {read.metrics.map((m) => (
                    <tr key={m.key}>
                      <td className="px-2.5 py-1.5 text-zinc-700">{m.label}</td>
                      <td className="px-2.5 py-1.5 text-right tabular-nums text-zinc-700">{m.deltaPct == null ? "—" : `${m.deltaPct > 0 ? "+" : ""}${m.deltaPct.toFixed(1)}%`}</td>
                      <td className="px-2.5 py-1.5 text-right tabular-nums text-zinc-400">{m.thresholdPct == null ? "—" : `±${m.thresholdPct.toFixed(1)}%`}</td>
                      <td className={`px-2.5 py-1.5 text-right ${STATUS_CLASS[m.status] ?? "text-zinc-500"}`}>{STATUS_LABEL[m.status] ?? m.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="border-t border-zinc-100 px-2.5 py-1.5 text-[11px] leading-snug text-zinc-400">
                Each measure counts only when it moves more than its own measurement noise — contraction time and RSI react to fatigue but are noisier than jump height. Mean of the session&apos;s jumps, not the best one.
              </p>
            </div>
          ) : null}
        </>
      ) : null}
      <p className="mt-2 text-[11px] text-zinc-400">
        A signal beside the readiness colour — never the colour.
        <span className="ml-1 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-zinc-500">{CMJ_FATIGUE_CITATION}</span>
      </p>
    </section>
  );
}
