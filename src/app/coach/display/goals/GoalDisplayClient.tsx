"use client";

/**
 * Gym TV by goal (2026-12-08): the squad in groups by 8-week goal (running plan, else the tests' suggestion, else the
 * team session), one shared session per group, for the MD day the coach picks. Cast to the gym screen; players read
 * their group's session from across the room.
 *
 * Layered read: (0) the header: team, day, MD day, "primer → power → strength · rules, not AI" → (1) per group: who,
 * the session in order (primer marked "1 · Primer", goal lifts marked), one line on how it differs from the team
 * session and why → (2) each player's own session (readiness, picks, safety rules) stays in the phone.
 *
 * URL: `?md=today|MD-4|MD-3|MD-2|MD-1|MD+2` (default today). Refreshes every 60 s while the tab is visible. Never the
 * readiness colour: the groups are a training emphasis, not a verdict. Rules, not AI.
 *
 * One screen (2026-12-08): on a wide screen all groups sit in one row and the group area shrinks (CSS zoom) until it
 * fits under the header, so nothing scrolls on the TV. The primer and the main lift show the phone's swap options in
 * small type ("or …").
 *
 * Shared once (2026-12-09): what every group does the same (warm-up, primer, the shared last blocks) sits once in a band
 * across the screen ("Everyone first" / "Everyone last"); the columns hold only each group's own work, numbered on from
 * the top band.
 */

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLang } from "@/lib/lang";
import { authFetch } from "@/lib/client/authFetch";
import { IntensityText } from "@/components/strength/IntensityText";
import type { DisplayBlock, DisplayGroup, DisplayItem, DisplayMdKey } from "@/lib/micropulse/strengthProgramming/goalDisplay";
import type { GoalDisplayPayload } from "@/lib/micropulse/strengthProgramming/goalDisplayLoader";

const REFRESH_MS = 60_000;
const WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WD_IS = ["sun", "mán", "þri", "mið", "fim", "fös", "lau"];
const MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MON_IS = ["jan", "feb", "mar", "apr", "maí", "jún", "júl", "ágú", "sep", "okt", "nóv", "des"];

function dayText(iso: string, isEN: boolean): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const w = (isEN ? WD_EN : WD_IS)[d.getUTCDay()], m = (isEN ? MON_EN : MON_IS)[d.getUTCMonth()];
  return isEN ? `${w} ${d.getUTCDate()} ${m}` : `${w} ${d.getUTCDate()}. ${m}`;
}

export default function GoalDisplayClient() {
  const sp = useSearchParams();
  const router = useRouter();
  const [langRaw, setLang] = useLang();
  const lang = langRaw === "IS" ? "IS" : "EN";
  const isEN = lang === "EN";
  const T = React.useCallback((en: string, is: string) => (isEN ? en : is), [isEN]);
  const mdKey = (sp.get("md") ?? "today") as DisplayMdKey;
  const [data, setData] = React.useState<GoalDisplayPayload | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  // A new read every 60 s while the tab is visible (a hidden tab reads nothing).
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    const id = window.setInterval(() => { if (document.visibilityState === "visible") setTick((t) => t + 1); }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, []);

  React.useEffect(() => {
    let off = false;
    (async () => {
      try {
        const res = await authFetch(`/api/coach/display/goals?md=${encodeURIComponent(mdKey)}&lang=${lang}`, { cache: "no-store" });
        const json = (await res.json().catch(() => null)) as (GoalDisplayPayload & { ok?: boolean; error?: string }) | null;
        if (off) return;
        if (!res.ok || !json?.ok) { setErr(json?.error ?? T("Could not read the sessions.", "Gat ekki lesið loturnar.")); return; }
        setErr(null);
        setData(json);
      } catch {
        if (!off) setErr(T("Could not read the sessions.", "Gat ekki lesið loturnar."));
      }
    })();
    return () => { off = true; };
  }, [mdKey, lang, tick, T]);

  const pick = (k: DisplayMdKey) => {
    setData(null);
    const p = new URLSearchParams(sp.toString());
    if (k === "today") p.delete("md"); else p.set("md", k);
    const q = p.toString();
    router.replace(`/coach/display/goals${q ? `?${q}` : ""}`);
  };

  return <GoalDisplayView data={data} err={err} mdKey={mdKey} isEN={isEN} onPick={pick} onLang={() => setLang(isEN ? "IS" : "EN")} />;
}

/** The screen, given the read (split out so it can be rendered without a login). */
export function GoalDisplayView({ data, err, mdKey, isEN, onPick, onLang }: {
  data: GoalDisplayPayload | null;
  err: string | null;
  mdKey: DisplayMdKey;
  isEN: boolean;
  onPick: (k: DisplayMdKey) => void;
  onLang: () => void;
}) {
  const T = (en: string, is: string) => (isEN ? en : is);
  const groups = data?.display?.groups ?? [];
  const before = data?.display?.shared?.before ?? [];
  const after = data?.display?.shared?.after ?? [];
  // The columns number on from the top band (its warm-up has no number).
  const startAt = before.filter((b) => !b.prep).length;
  const { boxRef, gridRef } = useFitToBox([data, isEN]);

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 px-6 py-4 text-slate-100 lg:h-screen lg:overflow-hidden lg:px-8">
      {/* (0) Header */}
      <header className="flex shrink-0 flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold uppercase tracking-[0.3em] text-slate-400">
            {data?.teamName ?? "MicroPulse"} · {T("Gym by goal", "Ræktin eftir markmiði")}
          </div>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-4xl font-extrabold leading-tight text-white lg:text-5xl">
            {data ? (
              data.md === "OFF"
                ? T("Match day: no gym session", "Leikdagur: engin rækt")
                : `${data.md} · ${data.typical ? T("typical week", "dæmigerð vika") : dayText(data.date, isEN)}`
            ) : T("Loading…", "Hleð…")}
          </h1>
          <p className="mt-1 text-[15px] text-slate-300">
            {data?.display?.orderLine ?? T("Primer → power → strength · rules, not AI", "Primer → power → styrkur · reglur, ekki AI")}
            {data?.typical ? ` · ${T("match on Saturday", "leikur á laugardegi")}` : ""}
            {data && !data.typical && data.noMatchNearby ? ` · ${T("no match near: the MD-3 default", "enginn leikur nálægt: MD-3 sjálfgefið")}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={T("MD day", "MD-dagur")}>
          <MdButton active={mdKey === "today"} onClick={() => onPick("today")}>
            {T("Today", "Í dag")}{data?.todayMd && data.todayMd !== "OFF" ? ` · ${data.todayMd}` : ""}
          </MdButton>
          {(data?.options ?? []).map((m) => (
            <MdButton key={m} active={mdKey === m} onClick={() => onPick(m)}>{m}</MdButton>
          ))}
          <button
            type="button"
            onClick={onLang}
            className="ml-2 rounded-full border border-white/20 px-3 py-2 text-[13px] font-semibold text-slate-300 hover:bg-white/10"
          >
            {isEN ? "IS" : "EN"}
          </button>
        </div>
      </header>

      {err ? <p className="mt-6 text-xl text-rose-300">{err}</p> : null}

      {/* (1) What everyone does once across the screen, then one column per group (all in one row on a wide screen),
          then what everyone does last; shrunk together to fit */}
      <div ref={boxRef} className="mt-4 min-h-0 flex-1">
        {data?.display ? (
          <div ref={gridRef} className="space-y-4">
            {before.length ? <SharedBand blocks={before} label={T("Everyone first", "Allir fyrst")} isEN={isEN} numbered /> : null}
            <main
              className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]"
              style={{ "--cols": Math.max(1, groups.length) } as React.CSSProperties}
            >
              {groups.map((g) => <GroupColumn key={g.key} g={g} isEN={isEN} startAt={startAt} />)}
            </main>
            {after.length ? <SharedBand blocks={after} label={T("Everyone last", "Allir í lokin")} isEN={isEN} /> : null}
          </div>
        ) : null}
      </div>

      {/* (2) Footer: what the phone adds */}
      {data?.display ? (
        <footer className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-2 text-[13px] text-slate-400">
          <span>
            {T("Yellow day = one set fewer; the phone shows each player's own session.", "Gulur dagur = einu setti færra; síminn sýnir lotu hvers og eins.")}
            {data.notListed > 0 ? ` ${T(`${data.notListed} not listed today: their own plan in the phone.`, `${data.notListed} ekki á listanum í dag: eigin áætlun í símanum.`)}` : ""}
            {[...data.display.groups.flatMap((g) => g.blocks), ...before, ...after].some((b) => b.items.some((i) => i.loads.length || i.loadsNoNumber))
              ? ` ${T("Weights (kg): from each player's own bar speed (rules); * = start weight, measured more than 8 weeks ago, check it with the first set.", "Þyngdir (kg): úr eigin stangarhraða hvers leikmanns (reglur); * = upphafsþyngd, mæld fyrir meira en 8 vikum, staðfest með fyrsta setti.")}`
              : ""}
          </span>
          <span>{T("Group: running 8-week goal, else the tests' suggestion", "Hópur: 8 vikna markmið í gangi, annars tillaga út frá prófum")}</span>
        </footer>
      ) : null}
    </div>
  );
}

/**
 * Shrinks the group grid (CSS zoom) until it fits in its box, on a wide screen only (a phone scrolls). Re-fits when the
 * data or the window changes. Writes the style directly (no state), so nothing renders twice.
 */
function useFitToBox(deps: unknown[]) {
  const boxRef = React.useRef<HTMLDivElement>(null);
  const gridRef = React.useRef<HTMLDivElement>(null);
  const fit = React.useCallback(() => {
    const box = boxRef.current, grid = gridRef.current;
    if (!box || !grid) return;
    grid.style.zoom = "1";
    if (window.innerWidth < 1024) return;
    const room = box.getBoundingClientRect().height;
    const fits = (z: number) => { grid.style.zoom = String(z); return grid.getBoundingClientRect().height <= room; };
    if (fits(1)) return;
    // The largest zoom that fits (columns re-wrap as they zoom, so search rather than divide).
    let lo = 0.4, hi = 1;
    for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
    grid.style.zoom = String(lo);
  }, []);
  React.useLayoutEffect(() => {
    fit();
    // Fonts load late: fit again once they are in.
    void document.fonts?.ready.then(fit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  React.useEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [fit]);
  return { boxRef, gridRef };
}

function MdButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full px-4 py-2 font-[family-name:var(--font-display)] text-[16px] font-bold tabular-nums ${active ? "bg-primary text-primary-foreground" : "border border-white/20 text-slate-200 hover:bg-white/10"}`}
    >
      {children}
    </button>
  );
}

/** Blocks every group does the same, once across the screen: each block's exercises side by side. */
function SharedBand({ blocks, label, isEN, numbered = false }: { blocks: DisplayBlock[]; label: string; isEN: boolean; numbered?: boolean }) {
  const T = (en: string, is: string) => (isEN ? en : is);
  // Each block's number (the warm-up has none).
  const nums = blocks.map((_, i) => blocks.slice(0, i + 1).filter((x) => !x.prep).length);
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
      <div className="text-[13px] font-bold uppercase tracking-[0.3em] text-slate-300">{label}</div>
      <div className="mt-2 flex flex-wrap items-stretch gap-3">
        {blocks.map((b, bi) => {
          const n = nums[bi];
          const title = b.prep ? T("Warm-up", "Upphitun") : b.primer ? `${numbered ? `${n} · ` : ""}Primer` : `${numbered ? `${n} · ` : ""}${b.title}`;
          return (
            <div key={bi} className={`min-w-0 rounded-xl px-3 py-2 ${b.primer ? "bg-[color:var(--chart-2)]/15 ring-1 ring-[color:var(--chart-2)]/50" : "bg-white/[0.03]"} ${b.prep ? "flex-[3_1_0%]" : "flex-[1_1_0%]"}`}>
              <div className={`text-[12px] font-bold uppercase tracking-[0.2em] ${b.primer ? "text-[color:var(--chart-2)]" : "text-slate-400"}`}>{title}</div>
              <RoundsLine text={b.rounds} />
              <ul className="mt-1 flex flex-wrap gap-x-8 gap-y-1.5">
                {b.items.map((it, ii) => <ItemRow key={ii} it={it} isEN={isEN} />)}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function GroupColumn({ g, isEN, startAt = 0 }: { g: DisplayGroup; isEN: boolean; startAt?: number }) {
  const T = (en: string, is: string) => (isEN ? en : is);
  let n = startAt;
  return (
    <section className="flex min-w-0 flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <h2 className="font-[family-name:var(--font-display)] text-3xl font-extrabold leading-tight text-white">{g.label}</h2>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {g.members.map((m, i) => (
          <li key={i} className="rounded-full bg-white/10 px-2.5 py-1 text-[15px] font-semibold text-slate-100">
            {m.name}
            {m.source === "plan" && m.week ? <span className="ml-1.5 text-[12px] font-medium text-slate-400">{T(`wk ${m.week}`, `vika ${m.week}`)}</span> : null}
            {m.source === "suggestion" ? <span className="ml-1.5 text-[12px] font-medium text-slate-400">{T("suggested", "tillaga")}</span> : null}
          </li>
        ))}
      </ul>

      <ol className="mt-3 flex-1 space-y-2">
        {g.blocks.length === 0 ? (
          <li className="text-lg text-slate-400">{T("No gym session on this day.", "Engin ræktarlota þennan dag.")}</li>
        ) : g.blocks.map((b, bi) => {
          const prep = b.prep;
          if (!prep) n += 1;
          return (
            <li key={bi} className={`rounded-xl px-3 py-2 ${b.primer ? "bg-[color:var(--chart-2)]/15 ring-1 ring-[color:var(--chart-2)]/50" : "bg-white/[0.03]"}`}>
              <div className={`text-[12px] font-bold uppercase tracking-[0.2em] ${b.primer ? "text-[color:var(--chart-2)]" : "text-slate-400"}`}>
                {prep ? T("Warm-up", "Upphitun") : b.primer ? `${n} · Primer` : `${n} · ${b.title}`}
              </div>
              <RoundsLine text={b.rounds} />
              <ul className="mt-1 space-y-1.5">
                {b.items.map((it, ii) => <ItemRow key={ii} it={it} isEN={isEN} />)}
              </ul>
            </li>
          );
        })}
      </ol>

      <div className="mt-3 space-y-1 border-t border-white/10 pt-2 text-[14px] leading-snug text-slate-300">
        <p><IntensityText text={g.why} dark /></p>
        {g.weekNote ? <p className="text-slate-400">{g.weekNote}</p> : null}
        {g.suggestedNote ? <p className="text-slate-400">{g.suggestedNote}</p> : null}
      </div>
    </section>
  );
}

const kgText = (kg: number, isEN: boolean) => (isEN ? String(kg) : String(kg).replace(".", ","));

/** How a block done in rounds runs: rounds, the rest between its exercises and between rounds. */
function RoundsLine({ text }: { text?: string | null }) {
  if (!text) return null;
  return <div className="mt-0.5 text-[15px] font-semibold text-amber-300">⏱ {text}</div>;
}

function ItemRow({ it, isEN }: { it: DisplayItem; isEN: boolean }) {
  // One dose for every one-leg option: said once, before the names (keeps the line short on the TV).
  const oneLegShared = it.oneLeg.length > 1 && it.oneLeg.every((o) => o.dose === it.oneLeg[0].dose) ? it.oneLeg[0].dose : null;
  return (
    <li className="leading-tight">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-[19px] font-bold text-white">{it.name}</span>
        {it.goal ? <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-primary-foreground">{isEN ? "goal" : "markmið"}</span> : null}
      </div>
      <div className="font-[family-name:var(--font-display)] text-[17px] font-semibold tabular-nums text-slate-200">
        {it.dose ?? `${it.sets} × ${it.reps}`}
        {it.load ? <span className="ml-2 font-[family-name:var(--font-geist-sans)] text-[14px] font-medium text-slate-400"><IntensityText text={it.load} dark /></span> : null}
        {it.restText ? <span className="ml-2 font-[family-name:var(--font-geist-sans)] text-[14px] font-semibold text-amber-300">⏱ {it.restText}</span> : null}
      </div>
      {it.loads.length || it.loadsNoNumber ? (
        <div className="mt-0.5 text-[14px] leading-snug text-slate-300">
          {it.loads.filter((w) => w.kind !== "last").map((w, i) => (
            <React.Fragment key={`${w.name}-${i}`}>
              {i > 0 ? " · " : null}
              {w.name} <span className="font-[family-name:var(--font-display)] font-bold tabular-nums text-white">{kgText(w.kg, isEN)}{w.kind === "start" ? "*" : ""}</span>
            </React.Fragment>
          ))}
          {it.loads.some((w) => w.kind !== "last") ? " kg" : null}
          {it.loads.some((w) => w.kind === "last") ? (
            <div className="text-[13px] text-slate-400">
              {isEN ? "Last time: " : "Síðast: "}
              {it.loads.filter((w) => w.kind === "last").map((w) => `${w.name} ${kgText(w.kg, isEN)}`).join(" · ")} kg
            </div>
          ) : null}
          {it.loadsNoNumber ? (
            <div className="text-[13px] text-slate-400">
              {isEN ? `${it.loadsNoNumber} with no number yet: find the weight with the first set.` : `${it.loadsNoNumber} án tölu: finna þyngdina með fyrsta setti.`}
            </div>
          ) : null}
        </div>
      ) : null}
      {it.alternatives.length ? (
        <div className="mt-0.5 text-[13px] leading-snug text-slate-400">
          {isEN ? "or " : "eða "}
          {it.alternatives.map((a, i) => (
            <React.Fragment key={a.name}>
              {i > 0 ? " · " : null}
              {a.name}
              {a.target ? <span className="font-semibold tabular-nums text-slate-300"> <IntensityText text={a.target} dark /></span> : null}
            </React.Fragment>
          ))}
        </div>
      ) : null}
      {it.oneLeg.length ? (
        <div className="mt-0.5 text-[13px] leading-snug text-slate-400" data-testid="one-leg-options">
          {isEN ? "or one leg" : "eða einn fótur"}
          {oneLegShared ? <span className="font-semibold tabular-nums text-slate-300"> {oneLegShared}</span> : null}
          {": "}
          {it.oneLeg.map((o, i) => (
            <React.Fragment key={o.name}>
              {i > 0 ? " · " : null}
              {o.name}
              {!oneLegShared ? <span className="font-semibold tabular-nums text-slate-300"> {o.dose}</span> : null}
              {o.zone ? <>{oneLegShared ? " " : ", "}<span className="font-semibold tabular-nums text-slate-300"><IntensityText text={o.zone} dark /></span></> : null}
            </React.Fragment>
          ))}
        </div>
      ) : null}
    </li>
  );
}
