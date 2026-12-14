"use client";

/**
 * Player quick strength log — log a working set (weight × reps, optional mean bar speed in m/s) for a main lift.
 * The sets become e1RM / working-1RM (server side) → %1RM prescriptions turn into kg; the trap bar and the Bulgarian
 * split squat use the bar-speed lifts' ids, so their m/s feeds the suggested weight (vbtLoad). Every team, VBT or not
 * (2026-12-14, the coach: players log kg and speed; no RPE). Descriptive — never the readiness colour or the daily
 * decision (session load stays on the gym sRPE path).
 *
 * Fast: pick a lift, enter weight / reps (/ m/s), Add set. Set index continues after today's logged sets for that lift
 * (fetched once) so re-opening doesn't overwrite. Bilingual.
 */

import * as React from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";

// Main barbell lifts (names chosen so canonicalLift resolves them server-side). The bar-speed lifts keep the ids the
// session walkthrough and the suggested weight read (VBT_LOAD_LIFTS).
const MAIN_LIFTS = ["Trap-bar deadlift", "Back Squat", "Front Squat", "Bulgarian split squat", "Bench Press", "Deadlift", "Romanian Deadlift", "Overhead Press", "Hip Thrust", "Power Clean", "Pull-up", "Row"] as const;
const LIFT_ID: Partial<Record<(typeof MAIN_LIFTS)[number], string>> = { "Trap-bar deadlift": "ex_trap_bar_dl", "Bulgarian split squat": "ex_bulgarian_ss", "Bench Press": "ex_bb_bench_press" };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_");
const liftId = (l: (typeof MAIN_LIFTS)[number]) => LIFT_ID[l] ?? slug(l);

export default function PlayerStrengthLogCard() {
  const [lang] = useLang();
  const is = lang === "IS";
  const [lift, setLift] = React.useState<(typeof MAIN_LIFTS)[number]>(MAIN_LIFTS[0]);
  const [weight, setWeight] = React.useState("");
  const [reps, setReps] = React.useState("");
  const [speed, setSpeed] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [nextIndex, setNextIndex] = React.useState<Record<string, number>>({});

  const today = new Date().toISOString().slice(0, 10);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      const tok = (await getSupabaseClient().auth.getSession()).data.session?.access_token ?? null;
      if (!tok) return;
      const res = await fetch("/api/player/strength-log?days=1", { headers: { Authorization: `Bearer ${tok}` }, cache: "no-store" });
      const j = await res.json().catch(() => null);
      if (!alive || !j?.ok) return;
      const counts: Record<string, number> = {};
      for (const s of (j.sets ?? []) as Array<{ session_date: string; exercise_id: string; set_index: number }>) {
        if (s.session_date !== today) continue;
        counts[s.exercise_id] = Math.max(counts[s.exercise_id] ?? -1, s.set_index);
      }
      setNextIndex(Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v + 1])));
    })();
    return () => { alive = false; };
  }, [today]);

  async function addSet() {
    const w = Number(weight.replace(",", ".")), r = Number(reps), v = speed.trim() ? Number(speed.replace(",", ".")) : null;
    if (!Number.isFinite(w) || w <= 0) { setMsg(is ? "Sláðu inn þyngd." : "Enter a weight."); return; }
    if (!Number.isFinite(r) || r <= 0) { setMsg(is ? "Sláðu inn endurtekningar." : "Enter reps."); return; }
    if (v != null && (!Number.isFinite(v) || v <= 0 || v > 3)) { setMsg(is ? "Hraði 0–3 m/s." : "Speed 0–3 m/s."); return; }
    setBusy(true); setMsg(null);
    try {
      const tok = (await getSupabaseClient().auth.getSession()).data.session?.access_token ?? null;
      if (!tok) { setMsg(is ? "Ekki innskráður — skráðu þig inn aftur." : "Not signed in — sign in again."); return; }
      const exId = liftId(lift);
      const setIndex = nextIndex[exId] ?? 0;
      const res = await fetch("/api/player/strength-log", {
        method: "POST", headers: { Authorization: `Bearer ${tok}`, "content-type": "application/json" },
        body: JSON.stringify({ session_date: today, exercise_id: exId, exercise_name: lift, set_index: setIndex, weight_kg: w, reps: r, mean_velocity: v }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) { setMsg(j.error ?? (is ? "Settið vistaðist ekki." : "The set was not saved.")); return; }
      setNextIndex((p) => ({ ...p, [exId]: setIndex + 1 }));
      setMsg(is ? `✓ Sett ${setIndex + 1} skráð` : `✓ Set ${setIndex + 1} logged`);
      setReps(""); setSpeed(""); // the weight stays for the next set
    } catch {
      setMsg(is ? "Settið vistaðist ekki. Athugaðu nettenginguna." : "The set was not saved. Check your connection.");
    } finally { setBusy(false); }
  }

  const inputCls = "w-16 rounded border border-slate-300 px-2 py-1 text-[13px] tabular-nums";
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{is ? "Skrá styrktarsett" : "Log a strength set"}</div>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <label className="text-[11px] text-slate-500">{is ? "Æfing" : "Lift"}
          <select value={lift} onChange={(e) => setLift(e.target.value as (typeof MAIN_LIFTS)[number])} className="mt-0.5 block rounded border border-slate-300 px-2 py-1 text-[13px]">
            {MAIN_LIFTS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </label>
        <label className="text-[11px] text-slate-500">{is ? "kg" : "kg"}
          <input value={weight} onChange={(e) => setWeight(e.target.value)} inputMode="decimal" className={`mt-0.5 block ${inputCls}`} />
        </label>
        <label className="text-[11px] text-slate-500">{is ? "endurt." : "reps"}
          <input value={reps} onChange={(e) => setReps(e.target.value)} inputMode="numeric" className={`mt-0.5 block ${inputCls}`} />
        </label>
        <label className="text-[11px] text-slate-500">m/s
          <input value={speed} onChange={(e) => setSpeed(e.target.value)} inputMode="decimal" placeholder="0.65" className={`mt-0.5 block ${inputCls}`} />
        </label>
        <button onClick={() => void addSet()} disabled={busy} className="rounded-lg bg-[#2740e6] px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40">
          {busy ? "…" : (is ? "+ Sett" : "+ Set")}
        </button>
        {msg ? <span className={`text-[11px] font-medium ${msg.startsWith("✓") ? "text-emerald-600" : "text-red-700"}`}>{msg}</span> : null}
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
        {is
          ? "Skráðu vinnusett (þyngd × endurt.) svo kerfið meti 1RM og breyti %1RM í kg. m/s er valfrjálst (meðalhraði af skjánum). Lýsandi — hefur ekki áhrif á readiness."
          : "Log working sets (weight × reps) so the system estimates your 1RM and turns %1RM into kg. m/s is optional (mean speed from the screen). Descriptive — no effect on readiness."}
      </p>
    </div>
  );
}
