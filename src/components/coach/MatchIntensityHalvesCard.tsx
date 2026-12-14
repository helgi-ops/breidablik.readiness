"use client";

/**
 * Match Intensity — 1st vs 2nd half (IMA fade across the match).
 *
 * How a player's high-intensity movement fades from the first half to the
 * second, per minute (unequal halves/subs/stoppage confound raw totals), from
 * the per-period rows already in `player_drill_load`. A match-context / rotation
 * CONTEXT signal (Akenhead 2013; Mohr 2003) — NOT a readiness verdict and NOT
 * injury prediction; it never touches the readiness colour or the daily
 * decision. Layered read: verdict → plain why → confidence → per-match detail.
 *
 * Player-linked: the default (Player) view follows the player selected in the
 * Match Movement comparison above and reads him against the squad's typical
 * fade (personal-norm). The Team view keeps the squad scan — every player's
 * fade, sorted biggest-drop-first — for rotation/substitution planning.
 */

import * as React from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import ShowDetails from "@/components/common/ShowDetails";
import CoachTutorialButton from "@/components/coach/tutorials/CoachTutorialButton";
import MatchIntensityPlayerModal from "@/components/coach/MatchIntensityPlayerModal";
import type { PlayerFade, TeamFade } from "@/lib/micropulse/matchIntensityHalves";

// Descriptive severity colour for a fade %, by magnitude of the drop. This is a
// context read, not a verdict — the colour just aids scanning.
function fadeTone(pct: number | null): { dot: string; text: string } {
  if (pct == null) return { dot: "#94a3b8", text: "text-slate-400" };
  if (pct <= -40) return { dot: "#a83e28", text: "text-rose-700" };
  if (pct <= -25) return { dot: "#de9328", text: "text-amber-700" };
  return { dot: "#1c7a4a", text: "text-emerald-700" };
}

function pctStr(p: number | null, is: boolean): string {
  if (p == null) return "–";
  const sign = p > 0 ? "+" : "";
  return `${sign}${Math.round(p)}%${is ? "" : ""}`;
}

// Two small bars comparing h1 vs h2 per-minute for one metric.
function HalfBars({ h1, h2, is }: { h1: number; h2: number; is: boolean }) {
  const max = Math.max(h1, h2, 0.0001);
  const row = (label: string, v: number, color: string) => (
    <div className="flex items-center gap-2">
      <span className="w-6 shrink-0 text-[10px] text-slate-500">{label}</span>
      <div className="h-2.5 flex-1 overflow-hidden rounded bg-slate-100">
        <div className="h-full rounded" style={{ width: `${(v / max) * 100}%`, backgroundColor: color }} />
      </div>
      <span className="w-12 shrink-0 text-right text-[10px] tabular-nums text-slate-600">{v.toFixed(2)}</span>
    </div>
  );
  return (
    <div className="space-y-1">
      {row(is ? "1.hl" : "H1", h1, "#2740e6")}
      {row(is ? "2.hl" : "H2", h2, "#7a5cc4")}
    </div>
  );
}

export default function MatchIntensityHalvesCard() {
  const [lang] = useLang();
  const is = lang === "IS";
  const [loading, setLoading] = React.useState(true);
  const [err, setErr] = React.useState<string | null>(null);
  const [team, setTeam] = React.useState<TeamFade | null>(null);
  const [players, setPlayers] = React.useState<PlayerFade[]>([]);
  const [days, setDays] = React.useState<number>(180);
  // The player whose drill-down modal (individual matches + AI explanation) is open.
  const [modalPlayer, setModalPlayer] = React.useState<PlayerFade | null>(null);

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      try {
        const sb = getSupabaseClient();
        const { data: sess } = await sb.auth.getSession();
        const token = sess?.session?.access_token;
        if (!token) { if (alive) setErr(is ? "Ekki innskráð(ur)." : "Not signed in."); return; }
        const res = await fetch(`/api/coach/team/match-intensity-halves?days=180`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        if (!res.ok) { if (alive) setErr(json.error ?? "Error"); return; }
        if (alive) {
          setTeam(json.team ?? null);
          setPlayers((json.players ?? []) as PlayerFade[]);
          setDays(json.days ?? 180);
        }
      } catch (e) {
        if (alive) setErr(e instanceof Error ? e.message : "Error");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [is]);

  const qualifying = players.filter((p) => p.nMatches > 0);
  // Biggest fade first (most negative), for the picker order.
  const byFade = [...qualifying].sort((a, b) => (a.typicalPctChangeHigh ?? 0) - (b.typicalPctChangeHigh ?? 0));
  const noHalfData = !loading && !err && players.length === 0;

  return (
    <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
            {is ? "Leikákefð — fyrri vs seinni hálfleikur" : "Match intensity — 1st vs 2nd half"}
          </h2>
          <p className="mt-0.5 max-w-2xl text-[11px] text-slate-500">
            {is
              ? "Hversu mikið háákefðar hreyfing dettur niður í seinni hálfleik, á mínútu (ekki hráar heildir). Samhengi leiksins og skiptingar — ekki mat á formi (hlaup í leik ráðast mest af taktík og stöðu leiks), ekki readiness-dómur eða meiðslaspá."
              : "How much high-intensity movement drops in the second half, per minute (not raw totals). A match-context / rotation read — not a fitness verdict (match running is driven mostly by tactics and game state), not a readiness verdict or injury prediction."}
          </p>
        </div>
        <CoachTutorialButton slug="match-intensity" label={{ en: "How to read", is: "Hvernig á að lesa" }} />
      </div>

      {loading && <div className="py-6 text-center text-sm text-slate-500">…</div>}
      {err && !loading && (
        <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800">{err}</div>
      )}

      {/* No half-period data anywhere → labelled, never zero */}
      {noHalfData && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] text-slate-600">
          <span aria-hidden>ℹ️</span>
          <span>
            {is
              ? "Engir hálfleikja-kaflar á síðustu mánuðum — þessi lestur birtist þegar leikur er tekinn upp með „Fyrri/Seinni hálfleikur“ (eða 1st/2nd half) köflum í Catapult."
              : "No match-half periods in the recent window — this read appears once a match is recorded with 1st/2nd-half periods (or Fyrri/Seinni hálfleikur) in Catapult."}
          </span>
        </div>
      )}

      {/* Squad summary — the context line both views read against */}
      {!loading && !err && team && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="text-[13px] text-slate-800">
              <b>
                {is ? "Liðið: seinni-hálfleikur háákefð " : "Squad: 2nd-half high-intensity "}
                <span className={fadeTone(team.pctChangeHigh).text}>{pctStr(team.pctChangeHigh, is)}</span>
              </b>
              <span className="ml-1 text-slate-500">
                ({team.h1HighPerMin.toFixed(2)} → {team.h2HighPerMin.toFixed(2)} {is ? "á mín" : "per min"})
              </span>
            </div>
            <span className="text-[10px] text-slate-400">
              {is ? "byggt á" : "based on"} {team.nMatches} {is ? "hálfleikja-pörum" : "match halves"} · {team.nPlayers} {is ? "leikmenn" : "players"}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {is ? "Heildar-IMA á mín " : "Total IMA per min "}
            {team.h1TotalPerMin.toFixed(2)} → {team.h2TotalPerMin.toFixed(2)} ({pctStr(team.pctChangeTotal, is)})
          </div>
        </div>
      )}

      {/* SQUAD VIEW — average signature + every player sorted by fade */}
      {!loading && !err && team && (
        <>
          <div className="mt-3 rounded-lg border border-slate-200 p-3">
            <div className="text-[10px] uppercase tracking-wide text-slate-400">
              {is ? "Háákefð IMA á mín — hópmeðaltal" : "High-intensity IMA per min — squad average"}
            </div>
            <div className="mt-1"><HalfBars h1={team.h1HighPerMin} h2={team.h2HighPerMin} is={is} /></div>
            <div className="mt-2 text-[11px] text-slate-500">
              {is
                ? "Dæmigert mynstur liðsins yfir hálfleiki. Veldu leikmann að neðan til að sjá hann nánar."
                : "The squad's typical pattern across halves. Pick a player below to see him in detail."}
            </div>
          </div>

          {byFade.length > 0 && (
            <div className="mt-3">
              <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{is ? "Leikmaður — raðað eftir mestu falli" : "Player — sorted by biggest fade"}</label>
              <select
                defaultValue=""
                onChange={(e) => { const p = byFade.find((q) => q.playerId === e.target.value); if (p) setModalPlayer(p); e.currentTarget.value = ""; }}
                className="mt-1 block w-full max-w-md rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
              >
                <option value="">{is ? "— veldu leikmann —" : "— choose a player —"}</option>
                {byFade.map((p) => (
                  <option key={p.playerId} value={p.playerId}>
                    {p.playerName}{p.position ? ` (${p.position})` : ""} · {pctStr(p.typicalPctChangeHigh, is)}{p.confidence === "building" ? (is ? " · í byggingu" : " · building") : ""}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">{is ? "Popup sýnir leik-fyrir-leik fall og AI-skýringu." : "The popup shows his match-by-match fade and AI explanation."}</p>
            </div>
          )}

          {/* One-half-only players (no delta) — shown as "–", never fabricated. */}
          {players.some((p) => p.nMatches === 0) && (
            <ShowDetails
              className="mt-3"
              label={{ EN: "Players with no full-match delta yet", IS: "Leikmenn án fulls leikja-mismunar enn" }}
            >
              <div className="flex flex-wrap gap-2">
                {players.filter((p) => p.nMatches === 0).map((p) => (
                  <span key={p.playerId} className="rounded-full border border-slate-200 px-2 py-0.5 text-[11px] text-slate-500">
                    {p.playerName} <span className="text-slate-400">–</span>
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[10px] text-slate-400">
                {is
                  ? "Þarf báða hálfleiki (≥20 mín hvorn) í sama leik. Skiptingar sem spiluðu einn hálfleik hafa engan mismun."
                  : "Needs both halves (≥20 min each) in the same match. Subs who played one half have no delta."}
              </p>
            </ShowDetails>
          )}
        </>
      )}

      {/* Citation / framing footer */}
      {!loading && !err && (team || noHalfData) && (
        <p className="mt-3 text-[10px] leading-snug text-slate-400">
          {is
            ? "Háákefðar hreyfing minnkar yfir hálfleiki (Akenhead 2013; Mohr o.fl. 2003). Þetta er innsæi um leikinn og skiptingar, ekki um form: það ræðst mest af stöðu leiks og taktík og sveiflast mikið milli leikja (Bok o.fl. 2026). Form er metið með prófum. Ekki meiðslaspá og hreyfir aldrei readiness-litinn."
            : "High-intensity output declines across match halves (Akenhead 2013; Mohr et al. 2003). A match-context / rotation insight, not a fitness one: it is driven mostly by game state and tactics and varies a lot between matches (Bok et al. 2026). Fitness is judged by the tests. Not injury prediction, and it never moves the readiness colour."}
          {days ? <span className="ml-1">· {is ? "gluggi" : "window"} {days}d</span> : null}
        </p>
      )}

      {/* Drill-down pop-up: individual matches + scoped AI explanation */}
      {modalPlayer && (
        <MatchIntensityPlayerModal
          player={modalPlayer}
          team={team}
          is={is}
          onClose={() => setModalPlayer(null)}
        />
      )}
    </div>
  );
}
