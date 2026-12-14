"use client";

/**
 * Unmatched periods — Catapult periods of the last days that are not tied to a drill, so their load cannot
 * be read per drill. Verdict first (share of training minutes tied to a drill vs the 95% goal), then the
 * periods to fix, each with "Tie to drill"; every period and how it was matched behind "Show details".
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";

type Period = {
  date: string;
  periodNorm: string;
  periodName: string;
  minutes: number | null;
  players: number;
  drillId: string | null;
  drillName: string | null;
  drillCode: string | null;
  matchedBy: string | null;
  warmup: boolean;
  unknownCode: string | null;
};
type Kpi = { matchedMin: number; totalMin: number; pct: number | null; targetPct: number; unmatchedCount: number };
type LibDrill = { id: string; drill_name: string; drill_code: string | null; drill_format: string | null };

const COPY = {
  EN: {
    loading: "Loading…",
    noData: "No Catapult periods in the last 7 days.",
    verdict: (pct: number, target: number) => `${pct}% of this week's training time is tied to a drill — goal ${target}%.`,
    verdictOk: (pct: number) => `${pct}% of this week's training time is tied to a drill — on goal.`,
    factUnmatched: (n: number) => (n === 1 ? "1 period is not tied to a drill." : `${n} periods are not tied to a drill.`),
    factMinutes: (m: number, t: number) => `${m} of ${t} min tied (warm-up not counted).`,
    factHow: "Name periods with the drill code (e.g. “S04 4v4+2 30x25 L2”) and they tie themselves.",
    unknownCode: (c: string) => `Code ${c} is not in the library`,
    codeTaken: (c: string, name: string, pitch: string | null) => `Code ${c} is already "${name}"${pitch ? ` (${pitch})` : ""} in the library, and this period names another pitch or format - tie it to the right drill, or add the drill to the library with a free code and rename the periods`,
    allTied: "Every training period is tied to a drill.",
    tie: "Tie to drill",
    untie: "Remove",
    search: "Search by code or name…",
    cancel: "Cancel",
    players: "players",
    min: "min",
    showDetails: "Show details",
    hideDetails: "Hide details",
    warmup: "warm-up",
    how: { code: "code", name: "name", order: "order (guess)", manual: "manual" } as Record<string, string>,
    notTied: "not tied",
    err: "Could not load the periods.",
  },
  IS: {
    loading: "Hleð…",
    noData: "Engir Catapult-kaflar síðustu 7 daga.",
    verdict: (pct: number, target: number) => `${pct}% af æfingatíma vikunnar er tengt æfingu — markmið ${target}%.`,
    verdictOk: (pct: number) => `${pct}% af æfingatíma vikunnar er tengt æfingu — markmiði náð.`,
    factUnmatched: (n: number) => (n === 1 ? "1 kafli er ekki tengdur æfingu." : `${n} kaflar eru ekki tengdir æfingu.`),
    factMinutes: (m: number, t: number) => `${m} af ${t} mín tengdar (upphitun ekki talin).`,
    factHow: "Nefndu kafla með kóða æfingar (t.d. „S04 4v4+2 30x25 L2“) og þeir tengjast sjálfir.",
    unknownCode: (c: string) => `Kóðinn ${c} er ekki í safninu`,
    codeTaken: (c: string, name: string, pitch: string | null) => `Kóðinn ${c} er þegar „${name}“${pitch ? ` (${pitch})` : ""} í safninu og þessi kafli nefnir annan völl eða leikform - tengdu hann við rétta drillið, eða settu drillið í safnið með lausum kóða og endurnefndu kaflana`,
    allTied: "Allir æfingakaflar eru tengdir æfingu.",
    tie: "Tengja við æfingu",
    untie: "Taka af",
    search: "Leita eftir kóða eða nafni…",
    cancel: "Hætta við",
    players: "leikm.",
    min: "mín",
    showDetails: "Sýna nánar",
    hideDetails: "Fela nánar",
    warmup: "upphitun",
    how: { code: "kóði", name: "nafn", order: "röð (gisk)", manual: "handvirkt" } as Record<string, string>,
    notTied: "ekki tengt",
    err: "Gat ekki sótt kaflana.",
  },
} as const;

async function token(): Promise<string | null> {
  const { data } = await getSupabaseClient().auth.getSession();
  return data?.session?.access_token ?? null;
}

type CodeCards = Record<string, { name: string; pitch: string | null }>;

async function fetchPeriods(teamId: string): Promise<{ periods: Period[]; kpi: Kpi; codeCards: CodeCards } | null> {
  const tok = await token();
  if (!tok) return null;
  const res = await fetch(`/api/coach/drill-periods/unmatched?team_id=${encodeURIComponent(teamId)}&days=7`, { headers: { Authorization: `Bearer ${tok}` } });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.ok) return null;
  return { periods: j.periods as Period[], kpi: j.kpi as Kpi, codeCards: (j.codeCards ?? {}) as CodeCards };
}

const fmtDate = (iso: string, is: boolean) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString(is ? "is-IS" : "en-GB", { weekday: "short", day: "numeric", month: "short" });

export default function UnmatchedPeriods({ teamId }: { teamId: string }) {
  const [lang] = useLang();
  const t = COPY[lang];
  const is = lang === "IS";
  const [periods, setPeriods] = useState<Period[] | null>(null);
  const [kpi, setKpi] = useState<Kpi | null>(null);
  const [codeCards, setCodeCards] = useState<CodeCards>({});
  const [error, setError] = useState<string | null>(null);
  const [drills, setDrills] = useState<LibDrill[]>([]);
  const [picking, setPicking] = useState<string | null>(null); // date::norm
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const apply = useCallback((r: { periods: Period[]; kpi: Kpi; codeCards: CodeCards } | null) => {
    if (!r) { setError(t.err); return; }
    setError(null);
    setPeriods(r.periods);
    setKpi(r.kpi);
    setCodeCards(r.codeCards);
  }, [t.err]);
  const load = useCallback(async () => apply(await fetchPeriods(teamId)), [apply, teamId]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const r = await fetchPeriods(teamId);
      if (alive) apply(r);
    })();
    return () => { alive = false; };
  }, [apply, teamId]);

  // The library to pick from (codes first), loaded once.
  useEffect(() => {
    let alive = true;
    (async () => {
      const tok = await token();
      if (!tok) return;
      const res = await fetch(`/api/coach/drill-library?team_id=${encodeURIComponent(teamId)}&scope=all`, { headers: { Authorization: `Bearer ${tok}` } });
      const j = await res.json().catch(() => null);
      if (alive && res.ok && j?.ok) setDrills((j.drills ?? []) as LibDrill[]);
    })();
    return () => { alive = false; };
  }, [teamId]);

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    return drills
      .filter((d) => !q || `${d.drill_code ?? ""} ${d.drill_name} ${d.drill_format ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => (a.drill_code ? 0 : 1) - (b.drill_code ? 0 : 1) || String(a.drill_code ?? a.drill_name).localeCompare(String(b.drill_code ?? b.drill_name)))
      .slice(0, 12);
  }, [drills, query]);

  async function assign(p: Period, drillId: string | null) {
    setBusy(true);
    try {
      const tok = await token();
      if (!tok) return;
      const res = await fetch("/api/coach/drill-periods/assign", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${tok}` },
        body: JSON.stringify({ team_id: teamId, date: p.date, period_norm: p.periodNorm, drill_id: drillId }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok || !j?.ok) { setError(j?.error ?? t.err); return; }
      setPicking(null);
      setQuery("");
      await load();
    } finally { setBusy(false); }
  }

  if (error && !periods) return <p className="rounded border border-[#a83e28]/40 bg-[#a83e28]/10 px-3 py-2 text-sm text-[#a83e28]">{error}</p>;
  if (!periods || !kpi) return <p className="text-sm text-slate-500">{t.loading}</p>;
  if (!periods.length) return <p className="rounded border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">{t.noData}</p>;

  const onGoal = kpi.pct != null && kpi.pct >= kpi.targetPct;
  const tone = kpi.pct == null ? "#14181c" : onGoal ? "#1c7a4a" : kpi.pct >= 80 ? "#de9328" : "#a83e28";
  const todo = periods.filter((p) => !p.drillId && !p.warmup);
  const unknown = [...new Set(todo.map((p) => p.unknownCode).filter((c): c is string => !!c))];
  const codeText = (c: string) => (codeCards[c] ? t.codeTaken(c, codeCards[c].name, codeCards[c].pitch) : t.unknownCode(c));
  const byDate = new Map<string, Period[]>();
  for (const p of showAll ? periods : todo) byDate.set(p.date, [...(byDate.get(p.date) ?? []), p]);

  return (
    <div className="space-y-4">
      {/* Verdict + the plain why */}
      <div className="rounded-xl border bg-white p-4" style={{ borderColor: `${tone}55` }}>
        <p className="text-base font-semibold" style={{ color: tone }}>
          {kpi.pct == null ? t.factHow : onGoal ? t.verdictOk(kpi.pct) : t.verdict(kpi.pct, kpi.targetPct)}
        </p>
        <ul className="mt-2 space-y-0.5 text-sm text-slate-700">
          <li>{kpi.unmatchedCount ? t.factUnmatched(kpi.unmatchedCount) : t.allTied}</li>
          {kpi.totalMin > 0 && <li>{t.factMinutes(kpi.matchedMin, kpi.totalMin)}</li>}
          {unknown.length > 0 && <li className="text-[#8a5a14]">{unknown.map((c) => codeText(c)).join(" · ")}</li>}
          <li className="text-slate-500">{t.factHow}</li>
        </ul>
      </div>

      {error && <p className="rounded border border-[#a83e28]/40 bg-[#a83e28]/10 px-3 py-2 text-xs text-[#a83e28]">{error}</p>}

      {[...byDate.entries()].map(([date, list]) => (
        <div key={date} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-2 text-xs font-semibold text-slate-600">{fmtDate(date, is)}</div>
          {list.map((p) => {
            const key = `${p.date}::${p.periodNorm}`;
            return (
              <div key={key} className="border-b border-slate-100 px-4 py-2.5 last:border-b-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[#14181c]">{p.periodName}</div>
                    <div className="text-[11px] text-slate-500">
                      {p.minutes != null ? `${p.minutes} ${t.min} · ` : ""}{p.players} {t.players}
                      {p.warmup && ` · ${t.warmup}`}
                      {p.unknownCode && ` · ${codeText(p.unknownCode)}`}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-[11px]">
                    {p.drillId ? (
                      <>
                        <span className={`rounded px-1.5 py-0.5 font-semibold ${p.matchedBy === "order" ? "bg-amber-50 text-amber-700" : p.matchedBy === "manual" ? "bg-blue-50 text-blue-700" : "bg-emerald-50 text-emerald-700"}`}>
                          {t.how[p.matchedBy ?? ""] ?? p.matchedBy}
                        </span>
                        <span className="text-slate-600">{p.drillCode ? `${p.drillCode} · ` : ""}{p.drillName}</span>
                        {p.matchedBy === "manual" && (
                          <button type="button" disabled={busy} onClick={() => void assign(p, null)} className="rounded border px-1.5 py-0.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50">{t.untie}</button>
                        )}
                      </>
                    ) : (
                      <>
                        {!p.warmup && <span className="rounded bg-[#a83e28]/10 px-1.5 py-0.5 font-semibold text-[#a83e28]">{t.notTied}</span>}
                        <button
                          type="button"
                          onClick={() => { setPicking(picking === key ? null : key); setQuery(p.unknownCode ?? ""); }}
                          className="rounded border border-[#2740e6]/40 bg-white px-2 py-0.5 font-semibold text-[#2740e6] hover:bg-[#2740e6]/10"
                        >
                          {t.tie}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {picking === key && (
                  <div className="mt-2 rounded border border-slate-200 bg-slate-50 p-2">
                    <input
                      autoFocus
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={t.search}
                      className="w-full rounded border px-2 py-1 text-sm"
                    />
                    <div className="mt-1.5 max-h-56 space-y-0.5 overflow-y-auto">
                      {options.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          disabled={busy}
                          onClick={() => void assign(p, d.id)}
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm hover:bg-white disabled:opacity-50"
                        >
                          {d.drill_code && <span className="rounded bg-[#14181c] px-1 font-mono text-[10px] font-semibold text-white">{d.drill_code}</span>}
                          <span className="truncate">{d.drill_name}</span>
                          {d.drill_format && <span className="shrink-0 text-[11px] text-slate-500">{d.drill_format}</span>}
                        </button>
                      ))}
                    </div>
                    <button type="button" onClick={() => setPicking(null)} className="mt-1 text-[11px] text-slate-500 underline">{t.cancel}</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}

      <button type="button" onClick={() => setShowAll((v) => !v)} className="text-xs font-medium text-[#2740e6] underline">
        {showAll ? t.hideDetails : t.showDetails}
      </button>
    </div>
  );
}
