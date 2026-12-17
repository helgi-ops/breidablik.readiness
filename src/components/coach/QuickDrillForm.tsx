"use client";

/**
 * New drill in four answers: kind, players, pitch, sets. The system gives the code (S15, M26, P12 …), works out the players
 * and m² per player, and shows the names to give the sets in OpenField. A drill that already exists is shown, not made
 * again. Everything is worked out by rules (drillSpec), not AI.
 */
import { useEffect, useMemo, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import { CATEGORY_LABEL } from "@/lib/micropulse/drillCatalogue";
import { suggestStimulusFromArea } from "@/lib/micropulse/pitchSession/ssgPitch";
import {
  cleanFormat, codeFor, DRILL_KINDS, drillPlayers, findKeeperTwin, findSameDrill, FULL_PITCH, KIND_LABEL, setNames, specArea, specLetter, specProblem,
  SPEC_LIMITS, type DrillKind, type DrillSpec, type LibraryCard,
} from "@/lib/micropulse/drillSpec";

/** Sent on window when a drill was made, so an open library or session builder reads its list again. */
export const DRILL_LIBRARY_CHANGED = "mp:drill-library-changed";

export type QuickDrillPrefill = { kind: DrillKind | null; format: string | null; lengthM: number | null; widthM: number | null; sets: number; date?: string; periodNorms?: string[]; periodName?: string };

const C = {
  EN: {
    title: "New drill: the system gives it a code", intro: "Say what it is, how many play, how big the pitch is and how many sets. The rest is worked out.",
    kind: "Kind", players: "Players", playersHint: "e.g. 6v6, 10v7+1, 5v5+GK", pitch: "Pitch (m)", full: "Full pitch", sets: "Sets",
    make: "Make the drill", use: (c: string) => `Use ${c}`, saving: "Saving…", cancel: "Close", again: "Make another",
    facts: (o: number, f: number, gk: boolean, a: number) => `${o} outfield players${f ? ` + ${f} floater${f === 1 ? "" : "s"}` : ""}${gk ? " + 2 goalkeepers (not counted in the area)" : ""} · ${a} m² per player`,
    code: (c: string, what: string) => `Gets the code ${c} · ${what}`, load: "Expected from the pitch size:",
    exists: (c: string, n: string) => `This drill is already in the library: ${c} · ${n}. No second one is made.`,
    twin: (c: string, n: string, gk: boolean) => `${c} · ${n} is the same game and pitch ${gk ? "with" : "without"} goalkeepers. ${gk ? "If keepers play, add +GK to the players and that one is used." : "If no keepers play, remove +GK and that one is used."}`,
    made: (c: string) => `${c} is ready`, was: (c: string) => `${c} was already in the library`, tied: (n: number) => (n === 1 ? "1 Catapult period is tied to it." : `${n} Catapult periods are tied to it.`),
    names: "Name the sets like this in OpenField and they tie themselves:", copy: "Copy the names", copied: "Copied", forPeriods: (p: string, n: number) => `For "${p}"${n > 1 ? ` (${n} sets)` : ""}`,
    err: "Could not make the drill.", stim: { mechanical: "accelerations and stops", locomotive: "running and high-speed running", mixed: "a mix of running and accelerations", technical: "low load" },
  },
  IS: {
    title: "Ný æfing: kerfið gefur henni númer", intro: "Segðu hvað þetta er, hve margir spila, hve stór völlurinn er og hve mörg sett. Kerfið reiknar rest.",
    kind: "Gerð", players: "Leikmenn", playersHint: "t.d. 6v6, 10v7+1, 5v5+GK", pitch: "Völlur (m)", full: "Heill völlur", sets: "Sett",
    make: "Búa æfinguna til", use: (c: string) => `Nota ${c}`, saving: "Vista…", cancel: "Loka", again: "Búa til aðra",
    facts: (o: number, f: number, gk: boolean, a: number) => `${o} útileikmenn${f ? ` + ${f} fljótandi` : ""}${gk ? " + 2 markverðir (ekki taldir í svæðinu)" : ""} · ${a} m² á leikmann`,
    code: (c: string, what: string) => `Fær númerið ${c} · ${what}`, load: "Við er að búast út frá stærð vallar:",
    exists: (c: string, n: string) => `Þessi æfing er þegar í safninu: ${c} · ${n}. Önnur eins er ekki búin til.`,
    twin: (c: string, n: string, gk: boolean) => `${c} · ${n} er sami leikur á sama velli ${gk ? "með markvörðum" : "án markvarða"}. ${gk ? "Ef markverðir spila með, bættu +GK við leikmennina og þá er hún notuð." : "Ef engir markverðir eru með, taktu +GK af og þá er hún notuð."}`,
    made: (c: string) => `${c} er tilbúin`, was: (c: string) => `${c} var þegar í safninu`, tied: (n: number) => (n === 1 ? "1 Catapult-kafli er tengdur við hana." : `${n} Catapult-kaflar eru tengdir við hana.`),
    names: "Skírðu settin svona í OpenField og þá tengjast þau sjálf:", copy: "Afrita nöfnin", copied: "Afritað", forPeriods: (p: string, n: number) => `Fyrir „${p}“${n > 1 ? ` (${n} sett)` : ""}`,
    err: "Ekki tókst að búa æfinguna til.", stim: { mechanical: "hraðanir og stopp", locomotive: "hlaup og hraðahlaup", mixed: "bland af hlaupum og hröðunum", technical: "lágt álag" },
  },
} as const;

async function call(path: string, init?: RequestInit): Promise<{ ok: boolean; json: Record<string, unknown> | null }> {
  const { data } = await getSupabaseClient().auth.getSession();
  const tok = data?.session?.access_token;
  if (!tok) return { ok: false, json: null };
  const res = await fetch(path, { ...init, headers: { "content-type": "application/json", Authorization: `Bearer ${tok}` } });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return { ok: res.ok && json?.ok === true, json };
}

type Done = { created: boolean; drill: { id: string; code: string | null; name: string }; names: string[]; tied: number };
const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal text-[#14181c] focus:border-[#2740e6] focus:outline-none focus:ring-1 focus:ring-[#2740e6]";
const label = "block text-[12px] font-semibold text-slate-700";

export default function QuickDrillForm({ teamId, prefill, onDone, onClose }: { teamId: string; prefill?: QuickDrillPrefill | null; onDone?: () => void; onClose: () => void }) {
  const [lang] = useLang();
  const t = C[lang];
  const is = lang === "IS";
  const [kind, setKind] = useState<DrillKind | null>(prefill ? prefill.kind : "ssg");
  const [format, setFormat] = useState(prefill?.format ?? "");
  const [len, setLen] = useState(prefill?.lengthM != null ? String(prefill.lengthM) : "");
  const [wid, setWid] = useState(prefill?.widthM != null ? String(prefill.widthM) : "");
  const [sets, setSets] = useState(String(prefill?.sets ?? 4));
  const [cards, setCards] = useState<LibraryCard[]>([]);
  const [usedCodes, setUsedCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const r = await call(`/api/coach/drill-library/quick?team_id=${encodeURIComponent(teamId)}`);
      if (!alive || !r.ok) return; // without the list the form still works; only the preview of the code is missing
      setCards((r.json!.cards ?? []) as LibraryCard[]);
      setUsedCodes((r.json!.usedCodes ?? []) as string[]);
    })();
    return () => { alive = false; };
  }, [teamId, done]);

  const lengthM = Number(len.replace(",", ".")), widthM = Number(wid.replace(",", "."));
  const filled = !!kind && !!format.trim() && lengthM > 0 && widthM > 0;
  const read = useMemo(() => {
    if (!filled || !kind) return null;
    const spec: DrillSpec = { kind, format: cleanFormat(format), lengthM, widthM };
    const problem = specProblem(spec);
    if (problem) return { problem } as const;
    const p = drillPlayers(spec.kind, spec.format)!;
    const area = specArea(spec)!;
    const same = findSameDrill(spec, cards);
    return {
      problem: null, p, area, same, twin: same ? null : findKeeperTwin(spec, cards), letter: specLetter(spec)!,
      code: usedCodes ? codeFor(spec, usedCodes) : null,
      stim: suggestStimulusFromArea({ category: spec.kind, areaPerPlayer: area, format: p.goalkeepers ? `${p.teams.join("v")}+GK` : spec.format })?.type ?? null,
    } as const;
  }, [filled, kind, format, lengthM, widthM, cards, usedCodes]);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const r = await call("/api/coach/drill-library/quick", {
        method: "POST",
        body: JSON.stringify({ team_id: teamId, kind, format, length_m: lengthM, width_m: widthM, sets: Number(sets) || 1, date: prefill?.date, period_norms: prefill?.periodNorms }),
      });
      if (!r.ok) { setError(String((is ? r.json?.error_is : null) ?? r.json?.error ?? t.err)); return; }
      setDone(r.json as unknown as Done);
      window.dispatchEvent(new Event(DRILL_LIBRARY_CHANGED));
    } finally { setBusy(false); }
  }

  if (done) {
    const code = done.drill.code ?? done.drill.name;
    return (
      <div className="rounded-xl border border-[#1c7a4a]/40 bg-white p-4" aria-live="polite">
        <p className="text-base font-semibold text-[#1c7a4a]">{done.created ? t.made(code) : t.was(code)} · {done.drill.name}</p>
        {prefill?.periodNorms?.length ? <p className="mt-1 text-sm text-slate-700">{t.tied(prefill.periodNorms.length)}</p> : null}
        <p className="mt-2 text-sm text-slate-700">{t.names}</p>
        <ul className="mt-1 space-y-0.5 font-mono text-[13px] text-[#14181c]">{setNames(done.drill.code, done.drill.name, Number(sets) || 1).map((n) => <li key={n}>{n}</li>)}</ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(done.names.join("\n")); setCopied(true); } catch { /* the names are on the screen */ } }} className="rounded-lg border border-[#2740e6]/40 px-3 py-1.5 text-sm font-semibold text-[#2740e6] hover:bg-[#2740e6]/10">{copied ? t.copied : t.copy}</button>
          {!prefill && <button type="button" onClick={() => { setDone(null); setFormat(""); setCopied(false); }} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">{t.again}</button>}
          <button type="button" onClick={() => { onDone?.(); onClose(); }} className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50">{t.cancel}</button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (filled && !read?.problem && !busy) void save(); }} className="rounded-xl border border-[#2740e6]/30 bg-white p-4">
      <p className="text-base font-semibold text-[#14181c]">{t.title}</p>
      <p className="mt-0.5 text-sm text-slate-600">{prefill?.periodName ? t.forPeriods(prefill.periodName, prefill.periodNorms?.length ?? 1) : t.intro}</p>

      <fieldset className="mt-3">
        <legend className={label}>{t.kind}</legend>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {DRILL_KINDS.map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${kind === k ? "border-[#2740e6] bg-[#2740e6] text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>{is ? KIND_LABEL[k].is : KIND_LABEL[k].en}</button>
          ))}
        </div>
      </fieldset>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-[1.4fr_2fr_0.8fr]">
        <label className={label}>{t.players}
          <input value={format} onChange={(e) => setFormat(e.target.value)} placeholder="6v6" autoCapitalize="off" autoCorrect="off" className={input} />
          <span className="mt-1 block text-[11px] font-normal text-slate-500">{t.playersHint}</span>
        </label>
        <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
          <span className={label}>{t.pitch}</span>
          <div className="flex items-center gap-1.5">
            <input aria-label={is ? "Lengd (m)" : "Length (m)"} inputMode="decimal" value={len} onChange={(e) => setLen(e.target.value)} placeholder="40" className={input} />
            <span className="mt-1 text-slate-500">×</span>
            <input aria-label={is ? "Breidd (m)" : "Width (m)"} inputMode="decimal" value={wid} onChange={(e) => setWid(e.target.value)} placeholder="30" className={input} />
          </div>
          <button type="button" onClick={() => { setLen(String(FULL_PITCH.lengthM)); setWid(String(FULL_PITCH.widthM)); }} className="mt-1 text-[11px] font-medium text-[#2740e6] underline">{t.full} ({FULL_PITCH.lengthM} × {FULL_PITCH.widthM})</button>
        </div>
        <label className={label}>{t.sets}
          <input type="number" min={1} max={SPEC_LIMITS.setsMax} value={sets} onChange={(e) => setSets(e.target.value)} className={input} />
        </label>
      </div>

      {read && (
        <div className="mt-3 space-y-1 rounded-lg bg-slate-50 p-3 text-sm text-slate-700" aria-live="polite">
          {read.problem ? <p className="text-[#8a5a14]">{is ? read.problem.is : read.problem.en}</p> : (
            <>
              {read.same
                ? <p className="font-semibold text-[#14181c]">{t.exists(read.same.drill_code ?? "–", read.same.drill_name ?? "")}</p>
                : read.code && <p className="font-semibold text-[#14181c]">{t.code(read.code, is ? CATEGORY_LABEL[read.letter].is : CATEGORY_LABEL[read.letter].en)}</p>}
              <p>{t.facts(read.p.outfield, read.p.floaters, read.p.goalkeepers > 0, Math.round(read.area))}</p>
              {read.stim && <p>{t.load} {t.stim[read.stim]}. <span className="text-slate-500">(Riboli 2020)</span></p>}
              {read.twin && <p className="text-[#8a5a14]">{t.twin(read.twin.drill_code ?? "–", read.twin.drill_name ?? "", !!drillPlayers("ssg", read.twin.drill_format ?? "")?.goalkeepers)}</p>}
            </>
          )}
        </div>
      )}
      {error && <p className="mt-2 text-sm text-[#a83e28]">{error}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" disabled={!filled || !!read?.problem || busy} className="rounded-lg bg-[#2740e6] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2740e6]/90 disabled:opacity-50">
          {busy ? t.saving : read && !read.problem && read.same?.drill_code ? t.use(read.same.drill_code) : t.make}
        </button>
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">{t.cancel}</button>
      </div>
    </form>
  );
}
