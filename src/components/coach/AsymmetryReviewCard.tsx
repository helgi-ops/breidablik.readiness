"use client";

/**
 * Left/right asymmetry to review (strength-day-rules brief §4b, 2026-11-23), on the coach's strength page.
 *
 * A gap ≥ 10% no longer swaps the lift on its own. Each player with a gap is listed with one tap:
 *   "One leg at a time" → the engine swaps to the one-leg lift for 28 days;
 *   "Keep two-leg"      → the lift stays (e.g. the kicking leg, an old injury the physio knows).
 * Each decision needs the coach's one-tap reason (contradiction 18, 2026-11-23); it is logged (asymmetry_reviews) and
 * today's automatic session is rebuilt.
 * Layered read: one sentence → the players and their gap → the rule and the study behind "Show details".
 * Never the readiness colour. Renders nothing when no player has a gap.
 */

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import CoachReasonPicker, { EMPTY_REASON, isReasonReady, reasonBody, type ReasonValue } from "@/components/coach/CoachReasonPicker";
import { reasonLabel } from "@/lib/micropulse/strengthProgramming/coachReasons";

type Item = {
  playerId: string;
  name: string;
  pct: number;
  source: "VALD" | "IMA CoD";
  weaker: "L" | "R" | null;
  review: { decision: "swap" | "keep"; decidedAt: string; reason?: string | null } | null;
};

const accessToken = async () => (await getSupabaseClient().auth.getSession()).data.session?.access_token ?? null;

async function fetchItems(): Promise<Item[]> {
  const tk = await accessToken();
  if (!tk) return [];
  try {
    const res = await fetch("/api/coach/asymmetry-review", { headers: { Authorization: `Bearer ${tk}` } });
    const j = await res.json();
    return res.ok ? (j.items as Item[]) : [];
  } catch {
    return [];
  }
}

export default function AsymmetryReviewCard({ lang }: { lang: "IS" | "EN" }) {
  const is = lang === "IS";
  const t = (en: string, isText: string) => (is ? isText : en);
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const [pending, setPending] = useState<{ playerId: string; decision: "swap" | "keep" } | null>(null);
  const [reason, setReason] = useState<ReasonValue>(EMPTY_REASON);
  const pick = (playerId: string, decision: "swap" | "keep") => {
    setPending({ playerId, decision });
    setReason(EMPTY_REASON);
    setError(null);
  };

  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    fetchItems().then((x) => { if (alive) setItems(x); });
    return () => { alive = false; };
  }, [tick]);

  const decide = async (it: Item, decision: "swap" | "keep") => {
    const tk = await accessToken();
    if (!tk) return;
    setBusy(it.playerId);
    setError(null);
    try {
      const res = await fetch("/api/coach/asymmetry-review", {
        method: "POST",
        headers: { Authorization: `Bearer ${tk}`, "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: it.playerId, decision, asymPct: it.pct, source: it.source, ...reasonBody(reason) }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Failed");
      setPending(null);
      setReason(EMPTY_REASON);
      setTick((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  };

  if (!items || items.length === 0) return null;
  const waiting = items.filter((i) => !i.review).length;
  const side = (s: Item["weaker"]) => (s === "L" ? t("left weaker", "vinstri veikari") : s === "R" ? t("right weaker", "hægri veikari") : "");

  return (
    <section className="rounded-2xl bg-white p-5 text-[#14181c] shadow-card sm:p-6">
      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#5d6168]">{t("Left / right", "Vinstri / hægri")}</span>
      <h2 className="mt-1 font-display text-[20px] font-bold tracking-tight text-[#14181c]">{t("Left/right gap to review", "Munur vinstri/hægri til yfirferðar")}</h2>
      <p className="mt-1.5 flex items-start gap-2.5 text-[14px] font-medium text-[#14181c]">
        <span aria-hidden className={`mt-[6px] h-2 w-2 shrink-0 rounded-full ${waiting > 0 ? "bg-[#de9328]" : "bg-[#1c7a4a]"}`} />
        <span>
        {waiting > 0
          ? t(
              `${waiting} player${waiting === 1 ? " has" : "s have"} a left/right gap of 10% or more. The lift stays two-leg until you confirm.`,
              `${waiting} ${waiting === 1 ? "leikmaður er" : "leikmenn eru"} með 10% mun eða meira á milli fóta. Lyftan helst á tveimur fótum þar til þú staðfestir.`,
            )
          : t("Every gap is reviewed. Decisions hold 28 days.", "Búið að fara yfir allan mun. Ákvarðanir gilda í 28 daga.")}
        </span>
      </p>
      <ul className="mt-4 divide-y divide-[#ece9e1] overflow-hidden rounded-xl border border-[#ece9e1]">
        {items.map((it) => (
          <li key={it.playerId} className="flex flex-wrap items-center gap-3 px-3.5 py-3">
            <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#e9ecfd] font-display text-[12px] font-bold text-[#2740e6]">
              {it.name.trim().split(/\s+/).filter(Boolean).map((w, i, a) => (i === 0 || i === a.length - 1 ? w[0] : "")).join("").toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="truncate text-[14px] font-semibold text-[#14181c]">{it.name}</span>
                <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${it.review ? "bg-[#f7f5f0] text-[#3c4047]" : "bg-[#fdf3e2] text-[#8a5a12]"}`}>{Math.round(it.pct)}%</span>
              </span>
              <span className="block text-[12px] text-[#5d6168]">
                {it.source === "VALD" ? t("strength test (VALD)", "styrkpróf (VALD)") : t("turns in training (GPS)", "snúningar á æfingu (GPS)")}
                {it.weaker ? ` · ${side(it.weaker)}` : ""}
              </span>
              {it.review && (
                <span className="mt-0.5 block text-[12px] text-[#3c4047]">
                  {it.review.decision === "swap"
                    ? t(`One leg at a time since ${it.review.decidedAt.slice(0, 10)}`, `Einn fótur í einu frá ${it.review.decidedAt.slice(0, 10)}`)
                    : t(`Kept two-leg on ${it.review.decidedAt.slice(0, 10)}`, `Haldið á tveimur fótum ${it.review.decidedAt.slice(0, 10)}`)}
                  {(() => {
                    const r = reasonLabel(it.review.decision === "swap" ? "asym_swap" : "asym_keep", it.review.reason, is);
                    return r ? ` · ${r}` : "";
                  })()}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy === it.playerId || it.review?.decision === "swap"}
                onClick={() => pick(it.playerId, "swap")}
                aria-pressed={pending?.playerId === it.playerId && pending.decision === "swap"}
                className="inline-flex h-10 items-center rounded-[10px] bg-[#2740e6] px-3.5 text-[13px] font-semibold text-white hover:bg-[#1f33c0] disabled:cursor-not-allowed disabled:bg-[#d9d5ca] disabled:text-[#5d6168]"
              >
                {t("One leg at a time", "Einn fótur í einu")}
              </button>
              <button
                type="button"
                disabled={busy === it.playerId || it.review?.decision === "keep"}
                onClick={() => pick(it.playerId, "keep")}
                aria-pressed={pending?.playerId === it.playerId && pending.decision === "keep"}
                className="inline-flex h-10 items-center rounded-[10px] border border-[#d9d5ca] bg-white px-3.5 text-[13px] font-medium text-[#14181c] hover:bg-[#f7f5f0] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t("Keep two-leg", "Halda tveimur fótum")}
              </button>
            </div>
            {pending?.playerId === it.playerId && (
              <div className="w-full space-y-2.5 rounded-xl bg-[#f7f5f0] p-3.5">
                <CoachReasonPicker
                  kind={pending.decision === "swap" ? "asym_swap" : "asym_keep"}
                  lang={lang}
                  value={reason}
                  onChange={setReason}
                  label={pending.decision === "swap"
                    ? t("Why one leg at a time? (one tap)", "Af hverju einn fótur í einu? (einn smellur)")
                    : t("Why keep two-leg? (one tap)", "Af hverju halda tveimur fótum? (einn smellur)")}
                />
                <div className="flex justify-end gap-3">
                  <button type="button" onClick={() => setPending(null)} className="inline-flex h-10 items-center rounded-[10px] border border-[#d9d5ca] bg-white px-3.5 text-[13px] font-medium text-[#14181c] hover:bg-[#f7f5f0]">
                    {t("Cancel", "Hætta við")}
                  </button>
                  <button
                    type="button"
                    disabled={busy === it.playerId || !isReasonReady(reason)}
                    onClick={() => decide(it, pending.decision)}
                    className="inline-flex h-10 items-center rounded-[10px] bg-[#2740e6] px-4 text-[13px] font-semibold text-white hover:bg-[#1f33c0] disabled:cursor-not-allowed disabled:bg-[#d9d5ca] disabled:text-[#5d6168]"
                  >
                    {t("Save", "Vista")}
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-[13px] text-[#a83e28]">{error}</p>}
      <button type="button" onClick={() => setDetails((d) => !d)} aria-expanded={details} className="mt-3 min-h-9 text-[13px] font-semibold text-[#2740e6] hover:underline">
        {details ? t("Hide details", "Fela nánar") : t("Show details", "Sýna nánar")} {details ? "▴" : "▾"}
      </button>
      {details && (
        <div className="mt-2 space-y-2 rounded-xl bg-[#f7f5f0] px-3.5 py-3 text-[13px] leading-relaxed text-[#3c4047]">
          <p>{t(
            "A gap can come from many things: the kicking leg, an old injury, a poor test. So the session does not change until you or the physio have looked. \"One leg at a time\" swaps the main lift to its one-leg version and starts with the weaker side; it holds 28 days, then the player is up for review again if the gap is still there.",
            "Munur getur komið af mörgu: sparkfæti, gömlum meiðslum, lélegu prófi. Því breytist æfingin ekki fyrr en þú eða sjúkraþjálfari hafið skoðað. „Einn fótur í einu“ skiptir aðallyftunni í einfóta útgáfu og byrjar á veikari hliðinni; það gildir í 28 daga og leikmaðurinn kemur aftur til yfirferðar ef munurinn er enn til staðar.",
          )}</p>
          <p>{t(
            "Where the % comes from: the larger of the NordBord / ForceFrame / jump test gap (last 120 days) and the turn-count gap in training (GPS, last 14 days). A 10–15% gap is a common flag line (Parkinson 2021), but a clear link to performance or injury is still missing (Bishop 2023). The 10% line and the 28 days are MicroPulse's rule.",
            "Hvaðan % kemur: stærri munurinn af NordBord / ForceFrame / stökkprófi (síðustu 120 dagar) og mun á snúningum á æfingu (GPS, síðustu 14 dagar). 10–15% munur er algeng flagglína (Parkinson 2021), en skýr tengsl við getu eða meiðsli hafa ekki fundist (Bishop 2023). 10% línan og 28 dagarnir eru regla MicroPulse.",
          )}</p>
        </div>
      )}
    </section>
  );
}
