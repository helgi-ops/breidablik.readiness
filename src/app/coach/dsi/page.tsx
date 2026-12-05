"use client";

/**
 * Coach view — DSI on one page (Strength Training → Jump vs strength).
 *
 * Every active player's jump ÷ strength-test ratio (Dynamic Strength Index: CMJ peak force ÷ IMTP peak force), their
 * third in the team and what the daily session does with it on a heavy day. Same read as the session (dsiOverview →
 * dsiRule), so this page can never disagree with the heavy lift a player got. Layered read
 * (docs/explainability-first.md): verdict + confidence → three plain facts and the ladder → raw forces, dates and the
 * method behind "Behind the numbers". Rules only, no AI; descriptive — nothing here changes a session.
 */

export const dynamic = "force-dynamic";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import PagePurpose from "@/components/coach/PagePurpose";
import { testAgeDays, type DsiOverview, type DsiOverviewPlayer, type DsiPlayerStatus } from "@/lib/micropulse/strengthProgramming/dsiOverview";
import type { DsiSessionTier } from "@/lib/micropulse/strengthProgramming/dsiRule";
import { DSI_TIER_STYLE } from "@/components/coach/dsiTierStyle";

type Bi = { en: string; is: string };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Not a readiness colour: the thirds are a training emphasis, so they use the cobalt family, never green/amber/red.
const TIER = DSI_TIER_STYLE;
const MISSING: Record<Exclude<DsiPlayerStatus, "read">, Bi> = {
  no_tests: { en: "No jump or strength test", is: "Ekkert stökk- eða styrkpróf" },
  no_imtp: { en: "No strength test (IMTP)", is: "Ekkert styrkpróf (IMTP)" },
  no_cmj: { en: "Jump test without peak force (CMJ)", is: "Stökkpróf án hámarkskrafts (CMJ)" },
  old_test: { en: "A test is older than 12 months", is: "Próf eldra en 12 mánaða" },
};

export default function DsiPage() {
  const [lang] = useLang();
  const IS = lang === "IS";
  const L = (b: Bi) => (IS ? b.is : b.en);
  const T = (en: string, is: string) => (IS ? is : en);
  const dm = (iso: string | null) => { if (!iso) return "—"; const [, m, d] = iso.split("-").map(Number); return IS ? `${d}.${m}.` : `${d} ${MON[m - 1]}`; };
  const n2 = (x: number | null | undefined) => (x == null ? "—" : IS ? x.toFixed(2).replace(".", ",") : x.toFixed(2));
  const first = (name: string) => name.split(" ")[0];
  const nN = (x: number | null | undefined) => (x == null ? "—" : x.toLocaleString(IS ? "is-IS" : "en-GB"));
  const n1 = (x: number | null | undefined) => (x == null ? "—" : IS ? x.toFixed(1).replace(".", ",") : x.toFixed(1));
  const rfdLine = (p: DsiOverviewPlayer) => p.imtpRfd100Ns == null ? null
    : T(`Force rise 0–0.1 s (RFD): ${nN(p.imtpRfd100Ns)} N/s`, `Kraftaukning 0–0,1 s (RFD): ${nN(p.imtpRfd100Ns)} N/s`);

  const [state, setState] = React.useState<{ o: DsiOverview | null; err: string | null } | null>(null);
  const [open, setOpen] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      let o: DsiOverview | null = null; let err: string | null = null;
      try {
        const sb = getSupabaseClient();
        const { data: { session } } = await sb.auth.getSession();
        const res = await fetch("/api/coach/dsi", { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } });
        const j = await res.json();
        if (!res.ok) err = j.error ?? "Failed"; else o = j.overview as DsiOverview;
      } catch (e) { err = e instanceof Error ? e.message : "Network error"; }
      if (!cancelled) setState({ o, err });
    })();
    return () => { cancelled = true; };
  }, []);

  const header = (
    <div className="min-w-0 space-y-1.5">
      <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{T("Jump vs strength (DSI)", "Stökk vs styrkur (DSI)")}</h2>
      <PagePurpose en="see who should move the heavy lift faster and who should lift heavier, from the jump and strength tests" is="sjá hver á að hreyfa þungu lyftuna hraðar og hver á að lyfta þyngra, út frá stökk- og styrkprófum" />
    </div>
  );
  const shell = (body: React.ReactNode) => <div className="space-y-5 px-4 py-6 sm:px-6">{header}{body}</div>;

  if (!state) return shell(<div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">{T("Loading…", "Sæki…")}</div>);
  if (state.err) return shell(<div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">{state.err}</div>);
  const o = state.o;
  if (!o) return null;

  const read = o.players.filter((p) => p.tier);
  const missing = o.players.filter((p) => !p.tier);
  const byTier = (t: DsiSessionTier) => read.filter((p) => p.tier === t);
  const total = o.players.length;
  const rfdRows = o.players.filter((p) => p.imtpRfd100Ns != null && p.imtpRfd100Ns > 0).sort((a, b) => b.imtpRfd100Ns! - a.imtpRfd100Ns!);
  const rfdMax = Math.max(1, ...rfdRows.map((p) => p.imtpRfd100Ns!));

  const verdict = o.active
    ? T(
        `${o.squadN} of ${total} players have a read. Heavy lift today: ${o.effects.lighter} lighter and fast, ${o.effects.heavier} heavier, the rest unchanged.`,
        `${o.squadN} af ${total} leikmönnum eru með mælingu. Þunga lyftan í dag: ${o.effects.lighter} léttari og hröð, ${o.effects.heavier} þyngri, hinir óbreyttir.`,
      )
    : T(
        `Not enough tests yet: ${o.squadN} of the ${o.minSquad} players needed have both tests from the last 12 months, so every session is unchanged.`,
        `Ekki nógu mörg próf enn: ${o.squadN} af ${o.minSquad} leikmönnum sem þarf eru með bæði prófin síðustu 12 mánuði, svo allar æfingar eru óbreyttar.`,
      );
  const confLevel = !o.active ? T("Low", "Lág") : o.squadN >= 12 ? T("High", "Há") : T("Moderate", "Miðlungs");

  // Ladder geometry: ratios on one axis, the two cut-offs as lines.
  const ratios = read.map((p) => p.ratio!);
  const lo = Math.min(...ratios, o.cutoffs?.lower ?? Infinity) - 0.03;
  const hi = Math.max(...ratios, o.cutoffs?.upper ?? -Infinity) + 0.03;
  const pos = (x: number) => `${((x - lo) / Math.max(0.01, hi - lo)) * 100}%`;

  // What the session really does (same order as the session: pull per kg first, then DSI, then the fast-RFD exception).
  const doesWhat = (p: DsiOverviewPlayer): string => {
    if (p.heavyLift === "lighter") return T(`${Math.abs(o.shifts.ballistic)} points lighter, moved fast`, `${Math.abs(o.shifts.ballistic)} prósentustigum léttari, hreyfð hratt`);
    if (p.heavyLift === "heavier") return T(`${o.shifts.maxStrength} points heavier (top ${o.shifts.maxStrengthTop}%)`, `${o.shifts.maxStrength} prósentustigum þyngri (mest ${o.shifts.maxStrengthTop}%)`);
    if (p.heavyLift === "heavier_strength_first") return T(`${o.shifts.maxStrength} points heavier (top ${o.shifts.maxStrengthTop}%): pull per kg in the team's lowest third is read first`, `${o.shifts.maxStrength} prósentustigum þyngri (mest ${o.shifts.maxStrengthTop}%): tog á kg í neðsta þriðjungi liðsins er lesið fyrst`);
    if (p.heavyLift === "kept_fast_rfd") return T(`Unchanged: early force (RFD 0–0.1 s) ${nN(p.fastRfd?.rfd100 ?? null)} N/s is in the team's upper third — a very strong pull, not a slow one`, `Óbreytt: snemmkraftur (RFD 0–0,1 s) ${nN(p.fastRfd?.rfd100 ?? null)} N/s er í efsta þriðjungi liðsins — mjög sterkt tog, ekki hægt`);
    return T("Unchanged", "Óbreytt");
  };
  const counterfactual = (p: DsiOverviewPlayer): string | null => {
    if (p.middleFrom == null || p.heavyLift === "kept_fast_rfd" || p.heavyLift === "heavier_strength_first") return null;
    return p.tier === "ballistic"
      ? T(`At ${n2(p.middleFrom)} or above → unchanged`, `Við ${n2(p.middleFrom)} eða hærra → óbreytt`)
      : T(`At ${n2(p.middleFrom)} or below → unchanged`, `Við ${n2(p.middleFrom)} eða lægra → óbreytt`);
  };

  // Players in this DSI third whose heavy lift does something else today (strength first / fast RFD).
  const exceptions = (t: DsiSessionTier) => byTier(t).filter((p) =>
    p.heavyLift === "kept_fast_rfd" || (p.heavyLift === "heavier_strength_first" && t !== "max_strength"));
  const exceptionWord = (p: DsiOverviewPlayer) => p.heavyLift === "kept_fast_rfd"
    ? T("unchanged — fast early force", "óbreytt — hraður snemmkraftur")
    : T(`${o.shifts.maxStrength} points heavier — strength first`, `${o.shifts.maxStrength} prósentustigum þyngri — styrkur fyrst`);
  const factCard = (t: DsiSessionTier, title: string, body: string) => {
    const ex = exceptions(t);
    const ps = byTier(t).filter((p) => !ex.includes(p));
    return (
      <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2"><span aria-hidden="true" className={`h-3 w-3 rounded-full ${TIER[t].dot}`} /><span className="font-display text-[32px] font-extrabold leading-none text-slate-900">{ps.length}</span></div>
        <div className="font-semibold text-slate-900">{title}</div>
        <div className="text-[13px] text-slate-500">{body}</div>
        {ps.length > 0 && <div className="text-[13px] text-slate-700">{ps.map((p) => first(p.name)).join(" · ")}</div>}
        {ex.length > 0 && <div className="text-[12px] text-slate-500">{T("In this third but today: ", "Í þessum þriðjungi en í dag: ")}{ex.map((p) => `${first(p.name)} (${exceptionWord(p)})`).join(" · ")}</div>}
      </div>
    );
  };
  const missingHeavier = missing.filter((p) => p.heavyLift === "heavier_strength_first");

  const panels: { id: string; title: string; hint: string; body: React.ReactNode }[] = [
    {
      id: "tests", title: T("The tests", "Prófin"), hint: T("Peak forces, RFD, test dates and trials per player", "Hámarkskraftur, RFD, prófdagar og tilraunir á leikmann"),
      body: (
        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full min-w-[1400px] text-[13px]">
            <thead className="bg-slate-50 text-slate-500"><tr className="text-right">
              <th scope="col" className="px-3 py-2.5 text-left font-semibold">{T("Player", "Leikmaður")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Jump peak force (CMJ)", "Hámarkskraftur í stökki (CMJ)")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Jump test", "Stökkpróf")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Pull peak force (IMTP)", "Hámarkskraftur í togi (IMTP)")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Pull per kg", "Tog á kg")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Strength test", "Styrkpróf")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">IMTP RFD 0–50 ms</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">IMTP RFD 0–100 ms</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">IMTP RFD 0–200 ms</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">IMTP RFD 0–250 ms</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Force at 100 ms", "Kraftur við 100 ms")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">{T("Force at 200 ms", "Kraftur við 200 ms")}</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">DSI</th>
            </tr></thead>
            <tbody>
              {o.players.map((p) => (
                <tr key={p.playerId} className="border-t border-slate-100 text-right tabular-nums text-slate-700">
                  <th scope="row" className="px-3 py-2 text-left font-semibold text-slate-900">{p.name}</th>
                  <td className="px-3 py-2">{p.cmjPeakForceN != null ? `${p.cmjPeakForceN} N` : "—"}</td>
                  <td className="px-3 py-2">{dm(p.cmjTestDate)}{p.cmjTrials ? <span className="text-slate-400"> · {p.cmjTrials} {T("trials", "tilr.")}</span> : null}</td>
                  <td className="px-3 py-2">{p.imtpPeakForceN != null ? `${p.imtpPeakForceN} N` : "—"}</td>
                  <td className="px-3 py-2">{p.imtpRelNkg != null ? `${n1(p.imtpRelNkg)} N/kg` : "—"}</td>
                  <td className="px-3 py-2">{dm(p.imtpTestDate)}{p.imtpTrials ? <span className="text-slate-400"> · {p.imtpTrials} {T("trials", "tilr.")}</span> : null}{p.imtpTrialsLeftOut > 0 ? <span className="text-[#a83e28]" title={T("Under 70 % of the best pull of the test — a failed pull, left out", "Undir 70 % af besta togi prófsins — misheppnað tog, sleppt")}> · {p.imtpTrialsLeftOut} {T("left out", "sleppt")}</span> : null}</td>
                  <td className="px-3 py-2">{p.imtpRfd50Ns != null ? `${nN(p.imtpRfd50Ns)} N/s` : "—"}</td>
                  <td className="px-3 py-2">{p.imtpRfd100Ns != null ? `${nN(p.imtpRfd100Ns)} N/s` : "—"}</td>
                  <td className="px-3 py-2">{p.imtpRfd200Ns != null ? `${nN(p.imtpRfd200Ns)} N/s` : "—"}</td>
                  <td className="px-3 py-2">{p.imtpRfd250Ns != null ? `${nN(p.imtpRfd250Ns)} N/s` : "—"}</td>
                  <td className="px-3 py-2">{p.imtpForce100N != null ? `${nN(p.imtpForce100N)} N` : "—"}</td>
                  <td className="px-3 py-2">{p.imtpForce200N != null ? `${nN(p.imtpForce200N)} N` : "—"}</td>
                  <td className="px-3 py-2 font-semibold text-slate-900">{n2(p.ratio)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: "method", title: T("How it is worked out", "Hvernig þetta er reiknað"), hint: T("The rule, its limits and where it comes from", "Reglan, takmörk hennar og uppruni"),
      body: (
        <div className="space-y-3 text-sm text-slate-700">
          <p>{T(
            `DSI = jump (CMJ) peak force ÷ mid-thigh pull (IMTP) peak force, each the mean of the latest test's trials. A pull under 70 % of the best pull of the same test is a failed trial (false start, slipped grip) and is left out of every pull value — MicroPulse's rule; Comfort 2019 asks testers to repeat pulls until they are within 250 N of each other. Only players with both tests from the last ${o.maxTestAgeDays} days count, and the team needs at least ${o.minSquad} of them. The team is split in thirds at ${n2(o.cutoffs?.lower)} and ${n2(o.cutoffs?.upper)}.`,
            `DSI = hámarkskraftur í stökki (CMJ) ÷ hámarkskraftur í togi á miðju læri (IMTP), hvort um sig meðaltal tilrauna í nýjasta prófi. Tog undir 70 % af besta togi sama prófs er misheppnuð tilraun (þjófstart, grip rann) og er sleppt úr öllum togtölum — regla MicroPulse; Comfort 2019 biður prófara að endurtaka tog þar til þau eru innan 250 N hvert frá öðru. Aðeins leikmenn með bæði próf frá síðustu ${o.maxTestAgeDays} dögum teljast með og liðið þarf a.m.k. ${o.minSquad}. Liðinu er skipt í þriðjunga við ${n2(o.cutoffs?.lower)} og ${n2(o.cutoffs?.upper)}.`,
          )}</p>
          <p>{T(
            `On a heavy day only, and only the heavy two-leg lift: lower third ${Math.abs(o.shifts.ballistic)} points lighter with "move the bar fast"; upper third ${o.shifts.maxStrength} points heavier (top ${o.shifts.maxStrengthTop}%), only when a set is 4 reps or fewer. Two exceptions, read before the third: pull per kg in the team's lowest third → ${o.shifts.maxStrength} points heavier whatever the DSI (strength first); lower third but early force (RFD 0–0.1 s) in the team's upper third → unchanged (the low ratio comes from a very strong pull). Never a goal-plan lift, never close to a match, never a light or technique day. Sets, reps, readiness and every safety rule stay as they were.`,
            `Aðeins á þungum degi og aðeins þunga tveggja fóta lyftan: neðsti þriðjungur ${Math.abs(o.shifts.ballistic)} prósentustigum léttari með „hreyfðu stöngina hratt“; efsti þriðjungur ${o.shifts.maxStrength} prósentustigum þyngri (mest ${o.shifts.maxStrengthTop}%), aðeins þegar sett er 4 endurtekningar eða færri. Tvær undantekningar, lesnar á undan þriðjungnum: tog á kg í neðsta þriðjungi liðsins → ${o.shifts.maxStrength} prósentustigum þyngri óháð DSI (styrkur fyrst); neðsti þriðjungur en snemmkraftur (RFD 0–0,1 s) í efsta þriðjungi liðsins → óbreytt (lága hlutfallið kemur af mjög sterku togi). Aldrei lyfta úr markmiðsplani, aldrei nálægt leik, aldrei léttur dagur eða tæknidagur. Sett, endurtekningar, dagsform og allar öryggisreglur haldast óbreytt.`,
          )}</p>
          <p className="rounded-lg bg-slate-50 p-3 text-[13px] text-slate-600"><span className="font-semibold text-slate-800">{T("Evidence", "Heimildir")}: </span>{o.evidence}</p>
        </div>
      ),
    },
  ];

  return shell(
    <>
      {/* (0) Verdict + confidence */}
      <section aria-labelledby="dsi-verdict" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap">
          <div className="min-w-0 flex-[999_1_520px] space-y-3 p-6">
            <h3 id="dsi-verdict" className="font-display text-2xl font-bold leading-snug tracking-tight text-slate-900">{verdict}</h3>
            <p className="text-sm text-slate-500">{T("Changes only the heavy two-leg lift on heavy days. Same read as the daily session.", "Breytir aðeins þungu tveggja fóta lyftunni á þungum dögum. Sama lestur og æfing dagsins.")}</p>
          </div>
          <div className="flex flex-[1_1_240px] flex-col gap-2 border-t border-slate-100 bg-slate-50/60 p-6 text-[13px] sm:border-l sm:border-t-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">{T("Confidence", "Vissa")}</div>
            <div className="font-display text-2xl font-extrabold text-slate-900">{confLevel}</div>
            <p className="text-slate-600">{T(
              `${o.squadN} of ${total} tested · latest strength test ${dm(o.latestImtpDate)} · thirds need ${o.minSquad}`,
              `${o.squadN} af ${total} prófaðir · nýjasta styrkpróf ${dm(o.latestImtpDate)} · þriðjungar þurfa ${o.minSquad}`,
            )}</p>
          </div>
        </div>
      </section>

      {/* (1) Facts */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
        {factCard("ballistic", T("Move the heavy lift faster", "Hreyfa þungu lyftuna hraðar"), T("Strong, slower to use it: lighter and fast", "Sterkir, hægari að nýta það: léttara og hratt"))}
        {factCard("max_strength", T("Lift heavier", "Lyfta þyngra"), T("Already use their strength fast: more strength", "Nýta styrkinn þegar hratt: meiri styrkur"))}
        {factCard("concurrent", T("Unchanged", "Óbreytt"), T("Middle third of the team", "Miðjuþriðjungur liðsins"))}
        <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4">
          <div className="font-display text-[32px] font-extrabold leading-none text-slate-900">{missing.length}</div>
          <div className="font-semibold text-slate-900">{T("No read yet", "Engin mæling enn")}</div>
          <div className="text-[13px] text-slate-500">{T("No DSI change until both tests are in", "Engin DSI-breyting þar til bæði prófin eru komin")}</div>
          {missing.length > 0 && <div className="text-[13px] text-slate-700">{missing.map((p) => first(p.name)).join(" · ")}</div>}
          {missingHeavier.length > 0 && <div className="text-[12px] text-slate-500">{T("Heavier anyway (pull per kg in the lowest third): ", "Samt þyngri (tog á kg í neðsta þriðjungi): ")}{missingHeavier.map((p) => first(p.name)).join(" · ")}</div>}
        </div>
      </div>

      {/* (1) Ladder: every read player on one axis, with the thirds */}
      {o.active && read.length > 0 && (
        <section aria-labelledby="dsi-ladder" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="dsi-ladder" className="font-display text-xl font-bold text-slate-900">{T("The team, low to high", "Liðið, frá lægsta til hæsta")}</h3>
            <span className="text-xs text-slate-500">{T(`Lines = the thirds (${n2(o.cutoffs?.lower)} · ${n2(o.cutoffs?.upper)})`, `Línur = þriðjungarnir (${n2(o.cutoffs?.lower)} · ${n2(o.cutoffs?.upper)})`)}</span>
          </div>
          <ul className="space-y-1.5">
            {read.map((p) => (
              <li key={p.playerId} className="grid grid-cols-[minmax(96px,150px)_minmax(0,1fr)_auto] items-center gap-3 text-[13px] sm:grid-cols-[minmax(120px,180px)_minmax(0,1fr)_52px_minmax(170px,240px)]">
                <span className="truncate font-semibold text-slate-900" title={p.name}>{p.name}</span>
                <span className="relative h-6 rounded bg-slate-50">
                  {o.cutoffs && <span aria-hidden="true" className="absolute inset-y-0 border-l border-dashed border-slate-300" style={{ left: pos(o.cutoffs.lower) }} />}
                  {o.cutoffs && <span aria-hidden="true" className="absolute inset-y-0 border-l border-dashed border-slate-300" style={{ left: pos(o.cutoffs.upper) }} />}
                  <span aria-hidden="true" className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white ${TIER[p.tier!].dot}`} style={{ left: pos(p.ratio!) }} />
                </span>
                <span className="text-right font-display font-bold tabular-nums text-slate-900">{n2(p.ratio)}</span>
                <span className="col-span-3 flex flex-col sm:col-span-1">
                  <span className={`inline-flex w-fit rounded-full px-2 py-0.5 text-[11px] font-bold ${TIER[p.tier!].chip}`}>{L(TIER[p.tier!].word)}</span>
                  <span className="text-slate-600">{doesWhat(p)}</span>
                  {counterfactual(p) && <span className="text-[12px] text-slate-400">{counterfactual(p)}</span>}
                  {rfdLine(p) && <span className="text-[12px] text-slate-500">{rfdLine(p)}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* (1) Strength per kg: the pull's lowest third → the max-strength emphasis (imtpTeamThirds). */}
      {o.relCut && (
        <section aria-labelledby="dsi-rel" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 id="dsi-rel" className="font-display text-xl font-bold text-slate-900">{T("Strength per kg of body weight", "Styrkur á hvert kg líkamsþyngdar")}</h3>
          <p className="text-[13px] font-semibold text-slate-800">{T(
            `What it does: the lowest third of the team in pull peak force per kg (under ${n1(o.relCut.lower)} N/kg, ${o.relCut.n} tested) is offered the "More strength" goal, and the strength test is read before DSI: the heavy lift is never made lighter for them — it gets 3 points heavier (top 90%, sets of 4 reps or fewer), on MD-4 and MD-3, with or without a goal. Sets and reps stay the week rule's; no extra heavy lift is added. Pull test at most ${Math.round(o.rfdSessionMaxAgeDays / 7)} weeks old for the session.`,
            `Það sem þetta gerir: neðsta þriðjungi liðsins í hámarkskrafti í togi á kg (undir ${n1(o.relCut.lower)} N/kg, ${o.relCut.n} prófaðir) er boðið markmiðið „Meiri styrkur“, og styrkprófið er lesið á undan DSI: þunga lyftan er aldrei gerð léttari hjá þeim — hún verður 3 prósentustigum þyngri (mest 90%, sett með 4 endurtekningum eða færri), á MD-4 og MD-3, með eða án markmiðs. Sett og endurtekningar koma frá vikureglunni; engri aukaþungri lyftu er bætt við. Togpróf í mesta lagi ${Math.round(o.rfdSessionMaxAgeDays / 7)} vikna gamalt fyrir æfinguna.`,
          )}</p>
          {(() => {
            const low = o.players.filter((p) => p.relLowThird).sort((a, b) => (a.imtpRelNkg ?? 0) - (b.imtpRelNkg ?? 0));
            return low.length === 0 ? <p className="text-[13px] text-slate-500">{T("Nobody is in the lowest third today.", "Enginn er í neðsta þriðjungi í dag.")}</p> : (
              <ul className="flex flex-wrap gap-2 text-[13px]">
                {low.map((p) => (
                  <li key={p.playerId} className={`rounded-full border px-3 py-1 ${p.relLowThird!.inSession ? "border-[#de9328]/40 bg-[#de9328]/10 text-slate-900" : "border-slate-200 text-slate-500"}`}>
                    <span className="font-semibold">{p.name}</span> · <span className="tabular-nums">{n1(p.imtpRelNkg)} N/kg</span>
                    {!p.relLowThird!.inSession && <span> · {T("test too old for the session", "prófið of gamalt fyrir æfinguna")}</span>}
                  </li>
                ))}
              </ul>
            );
          })()}
          <p className="text-[12px] text-slate-500">{T("The thirds are MicroPulse's rule (no fixed number from a study); pull tests from the last 12 months, at least 4 players.", "Þriðjungarnir eru regla MicroPulse (engin föst tala úr rannsókn); togpróf frá síðustu 12 mánuðum, a.m.k. 4 leikmenn.")}</p>
        </section>
      )}

      {/* (1) How fast the force comes (RFD). RFD 0–100 ms in the team's lowest third → the reactive emphasis (imtpTeamThirds). */}
      {rfdRows.length > 0 && (
        <section aria-labelledby="dsi-rfd" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="space-y-1">
            <h3 id="dsi-rfd" className="font-display text-xl font-bold text-slate-900">{T("How fast the force comes (RFD)", "Hve hratt krafturinn kemur (RFD)")}</h3>
            <p className="text-[13px] text-slate-500">{T(
              "Force gained per second in the first 0.1 s of the mid-thigh pull (the bar), highest first; the line also gives 0–0.05, 0–0.2 and 0–0.25 s and the force reached at 0.1 and 0.2 s. Early RFD depends a lot on how the pull starts, so read a player's own trend more than the order.",
              "Kraftur sem bætist við á sekúndu fyrstu 0,1 s í toginu (súlan), hæsta fyrst; línan sýnir líka 0–0,05, 0–0,2 og 0–0,25 s og kraftinn við 0,1 og 0,2 s. Snemm-RFD fer mikið eftir því hvernig togið byrjar, svo lestu þróun leikmannsins frekar en röðina.",
            )}</p>
            <p className="text-[13px] font-semibold text-slate-800">{o.rfdCut
              ? T(`What the session does: the lowest third of the team in RFD 0–0.1 s (under ${nN(o.rfdCut.lower)} N/s, ${o.rfdCut.n} tested) gets reactive jump work on MD-4 and MD-3 — the session's own jump when it has one, else a lateral bound is added — while their pull test is at most ${Math.round(o.rfdSessionMaxAgeDays / 7)} weeks old.${o.rfdUpper != null ? ` The upper third (above ${nN(o.rfdUpper)} N/s, same pool and same ${Math.round(o.rfdSessionMaxAgeDays / 7)}-week rule) keeps the heavy lift unchanged when DSI is in the lower third — the low ratio then comes from a very strong pull.` : ""}`,
                  `Það sem æfingin gerir: neðsti þriðjungur liðsins í RFD 0–0,1 s (undir ${nN(o.rfdCut.lower)} N/s, ${o.rfdCut.n} prófaðir) fær viðbragðsstökk á MD-4 og MD-3 — stökk æfingarinnar ef hún hefur eitt, annars er hliðarhoppi bætt við — meðan togprófið er í mesta lagi ${Math.round(o.rfdSessionMaxAgeDays / 7)} vikna gamalt.${o.rfdUpper != null ? ` Efsti þriðjungurinn (yfir ${nN(o.rfdUpper)} N/s, sami hópur og sama ${Math.round(o.rfdSessionMaxAgeDays / 7)} vikna regla) heldur þungu lyftunni óbreyttri þegar DSI er í neðsta þriðjungi — lága hlutfallið kemur þá af mjög sterku togi.` : ""}`)
              : T(`Fewer than ${o.minSquad} players have a pull test from the last 12 months, so RFD changes no session yet.`, `Færri en ${o.minSquad} leikmenn eiga togpróf frá síðustu 12 mánuðum, svo RFD breytir engri æfingu enn.`)}</p>
          </div>
          <ul className="space-y-1.5">
            {rfdRows.map((p) => {
              const old = (testAgeDays(p.imtpTestDate, o.today) ?? 0) > o.maxTestAgeDays;
              return (
                <li key={p.playerId} className="grid grid-cols-[minmax(96px,150px)_minmax(0,1fr)_auto] items-center gap-3 text-[13px] sm:grid-cols-[minmax(120px,180px)_minmax(0,1fr)_110px_minmax(220px,320px)]">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-slate-900" title={p.name}>{p.name}</span>
                    {p.rfdLowThird && (
                      <span className={`block text-[11px] font-semibold ${p.rfdLowThird.inSession ? "text-[#de9328]" : "text-slate-400"}`}>
                        {p.rfdLowThird.inSession
                          ? T("Lowest third → lateral bound", "Neðsti þriðjungur → hliðarhopp")
                          : T("Lowest third · test too old for the session", "Neðsti þriðjungur · prófið of gamalt fyrir æfinguna")}
                      </span>
                    )}
                    {p.heavyLift === "kept_fast_rfd" && (
                      <span className="block text-[11px] font-semibold text-[#1c7a4a]">{T("Upper third → low DSI keeps the heavy lift", "Efsti þriðjungur → lágt DSI heldur þungu lyftunni")}</span>
                    )}
                  </span>
                  <span className="relative h-3 rounded bg-slate-50">
                    <span aria-hidden="true" className={`absolute inset-y-0 left-0 rounded ${p.tier ? TIER[p.tier].dot : "bg-slate-300"}`} style={{ width: `${Math.max(2, (p.imtpRfd100Ns! / rfdMax) * 100)}%` }} />
                    {o.rfdUpper != null && <span aria-hidden="true" title={T("Upper-third edge", "Mörk efsta þriðjungs")} className="absolute inset-y-[-3px] border-l border-dashed border-slate-900" style={{ left: `${Math.min(100, (o.rfdUpper / rfdMax) * 100)}%` }} />}
                    {o.rfdCut && <span aria-hidden="true" title={T("Lowest-third edge", "Mörk neðsta þriðjungs")} className="absolute inset-y-[-3px] w-px bg-slate-900" style={{ left: `${Math.min(100, (o.rfdCut.lower / rfdMax) * 100)}%` }} />}
                  </span>
                  <span className="text-right font-display font-bold tabular-nums text-slate-900">{nN(p.imtpRfd100Ns)} N/s</span>
                  <span className="col-span-3 text-slate-500 sm:col-span-1">
                    {T(`0–0.05 s ${nN(p.imtpRfd50Ns)} · 0–0.2 s ${nN(p.imtpRfd200Ns)} · 0–0.25 s ${nN(p.imtpRfd250Ns)}`, `0–0,05 s ${nN(p.imtpRfd50Ns)} · 0–0,2 s ${nN(p.imtpRfd200Ns)} · 0–0,25 s ${nN(p.imtpRfd250Ns)}`)}
                    <br />{T(`Force at 0.1 s ${nN(p.imtpForce100N)} N · 0.2 s ${nN(p.imtpForce200N)} N`, `Kraftur við 0,1 s ${nN(p.imtpForce100N)} N · 0,2 s ${nN(p.imtpForce200N)} N`)} · {dm(p.imtpTestDate)}
                    {old && <span className="text-[#a83e28]"> · {T("older than 12 months", "eldra en 12 mán.")}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-[12px] text-slate-500">{T("Bar colour = the player's DSI third above (grey = no DSI read); the black line = the lowest-third edge, the dashed line = the upper-third edge. The thirds are MicroPulse's rule; reference values: ", "Litur súlu = DSI-þriðjungur leikmannsins hér að ofan (grátt = engin DSI-mæling); svarta strikið = mörk neðsta þriðjungs, brotna strikið = mörk efsta þriðjungs. Þriðjungarnir eru regla MicroPulse; viðmið: ")}{o.rfdEvidence}</p>
        </section>
      )}

      {missing.length > 0 && (
        <section aria-labelledby="dsi-missing" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 id="dsi-missing" className="font-display text-xl font-bold text-slate-900">{T("What is missing", "Hvað vantar")}</h3>
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-x-6 gap-y-1.5 text-[13px]">
            {missing.map((p) => (
              <li key={p.playerId} className="flex justify-between gap-3 border-b border-slate-100 py-1.5">
                <span className="font-semibold text-slate-900">{p.name}</span>
                <span className="text-right text-slate-600">{L(MISSING[p.status as Exclude<DsiPlayerStatus, "read">])}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* (2) Behind the numbers */}
      <section aria-labelledby="dsi-details" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-6 py-4"><h3 id="dsi-details" className="font-display text-xl font-bold text-slate-900">{T("Behind the numbers", "Á bak við tölurnar")}</h3></div>
        {panels.map((p) => {
          const isOpen = open === p.id;
          return (
            <div key={p.id} className="border-b border-slate-100 last:border-b-0">
              <button type="button" onClick={() => setOpen(isOpen ? null : p.id)} aria-expanded={isOpen} aria-controls={`dsi-panel-${p.id}`} className="flex min-h-14 w-full items-center justify-between gap-3 px-6 py-3 text-left hover:bg-slate-50/60">
                <span className="flex flex-col gap-0.5"><span className="text-[15px] font-semibold text-slate-900">{p.title}</span><span className="text-[13px] text-slate-500">{p.hint}</span></span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-[#2740e6]">{isOpen ? T("Hide", "Fela") : T("Show", "Sýna")}<ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" /></span>
              </button>
              {isOpen && <div id={`dsi-panel-${p.id}`} className="px-6 pb-6">{p.body}</div>}
            </div>
          );
        })}
      </section>
    </>,
  );
}
