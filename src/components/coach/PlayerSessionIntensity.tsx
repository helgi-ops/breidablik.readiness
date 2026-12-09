"use client";

/**
 * The player's latest GPS session in four numbers — load per minute, metres per minute, the sharpest acceleration
 * and deceleration — each beside his usual (median of his sessions in the 28 days before). Lives in the player
 * drawer on Today. Shown, not judged: no colour, no verdict. Self-fetching; hides itself when there is nothing.
 */
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import {
  INTENSITY_KEYS, INTENSITY_LABEL, INTENSITY_UNIT, INTENSITY_WHY, fmtIntensity, type SessionIntensity,
} from "@/lib/micropulse/load/sessionIntensity";

type Resp = { ok: boolean; latest: ({ date: string } & SessionIntensity) | null; usual: SessionIntensity | null; usualSessions: number };

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_IS = ["jan.", "feb.", "mars", "apr.", "maí", "júní", "júlí", "ág.", "sept.", "okt.", "nóv.", "des."];
const dayLabel = (iso: string, is: boolean) => {
  const [, m, d] = iso.split("-").map(Number);
  return is ? `${d}. ${MONTHS_IS[m - 1]}` : `${d} ${MONTHS_EN[m - 1]}`;
};

export default function PlayerSessionIntensity({ playerId, lang }: { playerId: string; lang: "IS" | "EN" }) {
  const is = lang === "IS";
  const [data, setData] = useState<Resp | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const { data: { session } } = await sb.auth.getSession();
        const res = await fetch(`/api/coach/player/${playerId}/session-intensity`, { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } });
        const j = (await res.json()) as Resp;
        if (!cancelled) setData(res.ok ? j : null);
      } catch {
        if (!cancelled) setData(null);
      }
    })();
    return () => { cancelled = true; };
  }, [playerId]);

  const latest = data?.latest ?? null;
  if (!latest) return null;
  const keys = INTENSITY_KEYS.filter((k) => latest[k] != null);
  if (!keys.length) return null;
  const usual = data?.usual ?? null;

  return (
    <div className="mx-5 mt-4 rounded-xl border border-zinc-200 bg-white px-4 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-[11px] font-bold tracking-[0.08em] text-zinc-500">
          {is ? "SÍÐASTA ÆFING — ÁKEFÐ" : "LAST SESSION — INTENSITY"}
        </div>
        <div className="text-[11px] text-zinc-500">{dayLabel(latest.date, is)}</div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2.5">
        {keys.map((k) => (
          <div key={k} title={is ? INTENSITY_WHY[k].is : INTENSITY_WHY[k].en} className="min-w-0">
            <div className="text-[11px] text-zinc-500">{is ? INTENSITY_LABEL[k].is : INTENSITY_LABEL[k].en}</div>
            <div className="font-[family-name:var(--font-display)] text-lg font-semibold tabular-nums text-zinc-900">
              {fmtIntensity(k, latest[k], is)}
              {INTENSITY_UNIT[k] ? <span className="ml-1 text-xs font-normal text-zinc-500">{INTENSITY_UNIT[k] === "m" ? (is ? "m/mín" : "m/min") : INTENSITY_UNIT[k]}</span> : null}
            </div>
            <div className="text-[11px] text-zinc-500">
              {usual?.[k] != null
                ? `${is ? "venja hans" : "his usual"} ${fmtIntensity(k, usual[k], is)}`
                : is ? "engin venja enn" : "no usual yet"}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-zinc-500">
        {is
          ? `Sýnt, ekki metið. Venja = miðgildi æfinga hans síðustu 28 daga á undan (${data?.usualSessions ?? 0}). Úr Catapult.`
          : `Shown, not judged. Usual = the median of his sessions in the 28 days before (${data?.usualSessions ?? 0}). From Catapult.`}
      </p>
    </div>
  );
}
