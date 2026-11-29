"use client";

/**
 * Coach view — Movement Profile (Load Intelligence tab; coach asked 2026-11-28).
 *
 * "How was the day, and how is the week going?" on Catapult's Football Movement Profile: fast running in a line,
 * moderate-pace running in a line, sharp and moderate speed changes / turns — each vs the player's own match.
 * This file only loads the data and handles the states; the look lives in MovementProfileView.
 * Shown, never judged (no study gives a target for these bands); never the readiness colour.
 */

export const dynamic = "force-dynamic";

import * as React from "react";
import MovementProfileView, { MovementProfileHeader } from "@/components/coach/MovementProfileView";
import { useLang } from "@/lib/lang";
import { getSupabaseClient } from "@/lib/supabaseClient";
import type { MovementPage } from "@/lib/micropulse/fmpWeek";

type Bi = { en: string; is: string };

export default function MovementProfilePage() {
  const [lang] = useLang();
  const IS = lang === "IS";
  const L = (b: Bi) => (IS ? b.is : b.en);

  const [date, setDateRaw] = React.useState<string | null>(null);
  const [page, setPage] = React.useState<MovementPage | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [teamName, setTeamName] = React.useState("");
  const [pdfBusy, setPdfBusy] = React.useState(false);
  const [loading, setLoading] = React.useState(true);

  const downloadPdf = async () => {
    if (!page || page.state !== "ok") return;
    setPdfBusy(true);
    try {
      // react-pdf is heavy — load it only when the coach asks for the PDF.
      const { downloadMovementProfilePdf } = await import("@/components/coach/MovementProfilePdf");
      await downloadMovementProfilePdf(page, teamName, IS ? "IS" : "EN");
    } finally { setPdfBusy(false); }
  };

  const setDate = (next: string | null) => {
    if (next === date) return;
    setLoading(true);
    setError(null);
    setDateRaw(next);
  };

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const { data: sess } = await sb.auth.getSession();
        const token = sess?.session?.access_token;
        if (!token) { if (alive) { setError(IS ? "Ekki innskráður." : "Not signed in."); setLoading(false); } return; }
        const res = await fetch(`/api/coach/movement-profile${date ? `?date=${date}` : ""}`, { headers: { Authorization: `Bearer ${token}` } });
        const json = await res.json().catch(() => ({}));
        if (!alive) return;
        if (!res.ok) { setError(json.error ?? (IS ? "Tókst ekki að sækja gögn." : "Could not load data.")); setLoading(false); return; }
        setPage(json.page as MovementPage);
        setTeamName(String(json.teamName ?? ""));
        setLoading(false);
      } catch {
        if (alive) { setError(IS ? "Tókst ekki að sækja gögn." : "Could not load data."); setLoading(false); }
      }
    })();
    return () => { alive = false; };
  }, [date, IS]);

  const mpLang = IS ? "IS" : "EN";
  const wrap = (body: React.ReactNode) => (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4 sm:px-6">
      <MovementProfileHeader lang={mpLang} page={page} onPickDate={setDate} onPdf={() => void downloadPdf()} pdfBusy={pdfBusy} />
      {body}
    </div>
  );
  const note = (text: string) => <p className="rounded-2xl border border-[#e3e0d8] bg-white px-5 py-4 text-[14px] text-slate-600">{text}</p>;

  if (loading && !page) return wrap(<p className="text-[14px] text-slate-500">{L({ en: "Loading…", is: "Hleð…" })}</p>);
  if (error) return wrap(<p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[14px] text-rose-800">{error}</p>);
  if (!page || page.state === "not_available") {
    return wrap(note(L({ en: "The Movement Profile comes from Catapult Vector Pro (football). This team doesn't have it.", is: "Movement Profile kemur frá Catapult Vector Pro (fótbolta). Þetta lið er ekki með það." })));
  }
  if (page.state === "no_data" || !page.day || !page.week || !page.date) {
    return wrap(note(L({ en: "No Movement Profile readings in this week yet.", is: "Engar Movement Profile mælingar í þessari viku enn." })));
  }

  return wrap(<MovementProfileView page={page} lang={mpLang} onPickDate={setDate} />);
}
