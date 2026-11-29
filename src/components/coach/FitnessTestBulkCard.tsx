"use client";

/**
 * Team test day — record one fitness test for the whole squad in one table instead of one player at a
 * time. Pick the test and the date, type each player's result (blank = did not test), check the live
 * preview (derived MAS / VO₂max and the reference band), then save everything in one request to
 * /api/coach/fitness-test/bulk. Same derivation and upsert as the single-player card, so the per-player
 * history, trends, MAS prescription and coach signals pick the results up unchanged.
 * Descriptive — never the readiness colour. Bilingual.
 */

import * as React from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import { FITNESS_TESTS, FITNESS_TEST_TYPES, deriveFitnessTest, formatFitnessResult, parseFitnessResult, type FitnessTestType } from "@/lib/micropulse/load/fitnessTests";
import { classifyFitnessResult, BAND_LABEL, type FitnessBand } from "@/lib/micropulse/load/fitnessTestBenchmarks";

const BAND_CHIP: Record<FitnessBand, string> = {
  below: "bg-red-50 text-red-700",
  developing: "bg-amber-50 text-amber-700",
  good: "bg-emerald-50 text-emerald-700",
  elite: "bg-[#2740e6]/10 text-[#2740e6]",
};

const todayIso = () => new Date().toISOString().slice(0, 10);
/** Same reading as the single-player card: time tests take min:sec ("3:45") or seconds ("225"). */
const parse = (type: FitnessTestType, s: string): number | null => {
  const n = parseFitnessResult(type, s);
  return n != null && n > 0 ? n : null;
};

export default function FitnessTestBulkCard({ players, onSaved }: {
  players: Array<{ id: string; name: string }>;
  /** Called after a successful save (the page refreshes the per-player cards). */
  onSaved?: () => void;
}) {
  const [lang] = useLang();
  const is = lang === "IS";
  const [open, setOpen] = React.useState(false);
  const [type, setType] = React.useState<FitnessTestType>("yo_yo_ir1");
  const [date, setDate] = React.useState(todayIso());
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);

  const def = FITNESS_TESTS[type];
  const entered = players.filter((p) => (values[p.id] ?? "").trim() !== "");
  const invalid = entered.filter((p) => parse(type, values[p.id] ?? "") == null);
  const ready = entered.length - invalid.length;

  async function save() {
    if (!ready || invalid.length) return;
    setBusy(true); setMsg(null);
    try {
      const tok = (await getSupabaseClient().auth.getSession()).data.session?.access_token;
      if (!tok) { setMsg({ ok: false, text: is ? "Ekki innskráður" : "Not signed in" }); return; }
      const results = entered.map((p) => ({ playerId: p.id, resultValue: parse(type, values[p.id] ?? "") }));
      const res = await fetch("/api/coach/fitness-test/bulk", {
        method: "POST", headers: { Authorization: `Bearer ${tok}`, "content-type": "application/json" },
        body: JSON.stringify({ testType: type, testDate: date || undefined, results }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) { setMsg({ ok: false, text: j.error ?? "Error" }); return; }
      const skipped = Array.isArray(j.skipped) ? j.skipped.length : 0;
      setMsg({
        ok: true,
        text: is
          ? `${j.saved} niðurstöður vistaðar${skipped ? `, ${skipped} sleppt` : ""}.`
          : `${j.saved} results saved${skipped ? `, ${skipped} skipped` : ""}.`,
      });
      setValues({});
      onSaved?.();
    } finally { setBusy(false); }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 text-left" aria-expanded={open}>
        <span className="text-sm font-bold text-slate-800">{is ? "Prófdagur liðsins" : "Team test day"}</span>
        <span className="text-[12px] text-slate-500">
          {is ? "Skráðu eitt próf fyrir allan hópinn í einni töflu" : "Record one test for the whole squad in one table"}
        </span>
        <span className="ml-auto text-slate-400">{open ? "▾" : "▸"}</span>
      </button>

      {open && (
        <div className="mt-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-[11px] text-slate-500">{is ? "Próf" : "Test"}
              <select value={type} onChange={(e) => { setType(e.target.value as FitnessTestType); setValues({}); setMsg(null); }} className="mt-0.5 block rounded border border-slate-300 px-2 py-1 text-[13px]">
                {FITNESS_TEST_TYPES.map((t) => <option key={t} value={t}>{is ? FITNESS_TESTS[t].label.is : FITNESS_TESTS[t].label.en}</option>)}
              </select>
            </label>
            <label className="text-[11px] text-slate-500">{is ? "Dagsetning" : "Date"}
              <input value={date} onChange={(e) => setDate(e.target.value)} type="date" className="mt-0.5 block rounded border border-slate-300 px-2 py-1 text-[13px]" />
            </label>
            <span className="pb-1 text-[11px] text-slate-500">{is ? def.hint.is : def.hint.en}</span>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-500">
                  <th className="px-2 py-1.5 font-medium">{is ? "Leikmaður" : "Player"}</th>
                  <th className="px-2 py-1.5 font-medium">{is ? def.resultLabel.is : def.resultLabel.en}</th>
                  <th className="px-2 py-1.5 font-medium">{is ? "Reiknað" : "Derived"}</th>
                  <th className="px-2 py-1.5 font-medium">{is ? "Viðmið" : "Band"}</th>
                </tr>
              </thead>
              <tbody>
                {players.map((p) => {
                  const raw = values[p.id] ?? "";
                  const v = parse(type, raw);
                  const bad = raw.trim() !== "" && v == null;
                  const d = v != null ? deriveFitnessTest(type, v) : null;
                  // No band for an approximate MAS (the 1000 m shuttle: no study behind it).
                  const band = v != null && !def.approx ? classifyFitnessResult(type, v) : null;
                  // A time trial echoes how the time was read (225 s → 3:45), so "2:25" vs "225" is visible.
                  const readAs = v != null && def.run?.kind === "trial" ? `${formatFitnessResult(type, v)} · ` : "";
                  const derived = d?.masKmh != null
                    ? `${readAs}MAS ${def.approx ? "≈ " : ""}${d.masKmh.toFixed(1)} km/h`
                    : d?.vo2maxEst != null ? `VO₂max ≈ ${d.vo2maxEst.toFixed(1)}` : "—";
                  return (
                    <tr key={p.id} className="border-b border-slate-100">
                      <td className="px-2 py-1 text-slate-800">{p.name}</td>
                      <td className="px-2 py-1">
                        <input
                          value={raw}
                          onChange={(e) => setValues((s) => ({ ...s, [p.id]: e.target.value }))}
                          inputMode="decimal"
                          placeholder={def.run?.kind === "trial" ? "3:45" : def.unit}
                          aria-label={`${p.name} ${is ? def.resultLabel.is : def.resultLabel.en}`}
                          className={`w-28 rounded border px-2 py-1 tabular-nums ${bad ? "border-red-400 bg-red-50" : "border-slate-300"}`}
                        />
                      </td>
                      <td className="px-2 py-1 tabular-nums text-slate-600">{v != null ? derived : ""}</td>
                      <td className="px-2 py-1">
                        {band ? <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${BAND_CHIP[band.band]}`}>{is ? BAND_LABEL[band.band].is : BAND_LABEL[band.band].en}</span> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button onClick={() => void save()} disabled={busy || ready === 0 || invalid.length > 0} className="rounded-lg bg-[#2740e6] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-40">
              {busy ? "…" : is ? `Vista ${ready} niðurstöður` : `Save ${ready} results`}
            </button>
            <span className="text-[12px] text-slate-500">
              {invalid.length
                ? (is ? `${invalid.length} ógild gildi; lagaðu þau fyrst.` : `${invalid.length} invalid values; fix them first.`)
                : (is ? "Autt = tók ekki prófið. Sama próf og dagur yfirskrifar fyrri skráningu." : "Blank = did not test. The same test and date replaces an earlier entry.")}
            </span>
            {msg ? <span className={`text-[12px] font-medium ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.text}</span> : null}
          </div>
        </div>
      )}
    </div>
  );
}
