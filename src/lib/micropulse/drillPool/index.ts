/**
 * The shared drill library between clubs (roadmap 2027 item 10). Pure.
 *
 * A club that shares (switched on by a MicroPulse admin after the club's written consent, terms version and date kept)
 * puts the FORM and the MEASURED DOSE of its drills into a pool that the other sharing clubs can read. The user's
 * choices (2026-12-18): form + measured dose only (no name, no diagram, no description, no code, no club, no players);
 * consent = admin after written consent. Who can read: only clubs that share themselves (give to get) — the user left
 * that question open, so the stricter choice; `POOL_OPEN_TO_ALL` is the one switch to change it.
 *
 * Anonymity (MicroPulse's choices):
 *  - The pool opens for a reader only when MIN_CLUBS OTHER clubs share drills that qualify (the reader is never one of
 *    the three, so the smallest crowd hiding a club is three); before that, nothing from any club is shown.
 *  - A drill qualifies with MIN_RUNS runs read against the players' own match level (the dose is % of their own match
 *    per minute, so clubs of any level compare).
 *  - Only the form: kind (small-sided / possession / running), players ("5v5+1" only when the format text is exactly
 *    that shape), pitch rounded to 5 m, m² per player rounded to 10, size class (Herzig 2026), minutes and sets.
 *  - Entries are sorted by form, never by club; the club is never named, coded or counted per entry. The reader's own
 *    drills are marked "yours".
 * Shown only: never a plan, never the readiness colour. Rules, not AI.
 */
import type { IntensityDrill } from "@/lib/micropulse/drillIntensity";

export type Bi = { en: string; is: string };

export const MIN_CLUBS = 3;
export const MIN_RUNS = 2;
export const POOL_OPEN_TO_ALL = false;
export const POOL_KINDS = ["ssg", "possession", "running"] as const;
export type PoolKind = (typeof POOL_KINDS)[number];

/** The terms a club agrees to in writing. A draft until checked by a lawyer; the version is stored with each consent. */
export const DRILL_SHARE_TERMS_VERSION = "2026-12-18-draft";
export const DRILL_SHARE_TERMS: Bi = {
  en: "What is shared: for each drill run with GPS, its form (kind, players, pitch size, m² per player, minutes, sets) and the measured dose as a share of the players' own match level. What is never shared: the drill's name, code, picture or description, the club's name, any player, any raw GPS number, any test or health data. Who sees it: other clubs that share too. A club sees the pool only when at least 3 other clubs share. Withdrawing: the club can stop at any time by telling MicroPulse; its drills leave the pool at once (the pool is computed on each read, nothing is copied). Draft terms — to be checked before the first club signs.",
  is: "Hverju er deilt: fyrir hverja drillu sem keyrð er með GPS, forminu (tegund, leikmenn, vallarstærð, m² á leikmann, mínútur, sett) og mældum skammti sem hlutfalli af eigin leikjastigi leikmannanna. Aldrei deilt: nafni drillunnar, kóða, mynd eða lýsingu, nafni félagsins, neinum leikmanni, neinum hráum GPS-tölum, prófum eða heilsufarsgögnum. Hverjir sjá: önnur félög sem deila líka. Félag sér safnið aðeins þegar minnst 3 önnur félög deila. Að hætta: félagið getur hætt hvenær sem er með því að láta MicroPulse vita; drillur þess fara strax úr safninu (safnið er reiknað við hvern lestur, engu er afritað). Drög að skilmálum — yfirfarin áður en fyrsta félagið skrifar undir.",
};

export type PoolSource = { teamId: string; drills: IntensityDrill[] };

export type PoolEntry = {
  kind: PoolKind;
  sizeClass: "S" | "M" | "L" | null;
  players: string | null;
  pitch: string | null;
  areaPerPlayer: number | null;
  transferAreas: number | null;
  minPerRun: number | null;
  sets: number | null;
  runs: number;
  type: "mechanical" | "mixed" | "locomotive" | "light" | null;
  /** High-speed running per minute, % of the players' own match. */
  hsrPct: number | null;
  /** Hard movements per minute, % of own match (null for GPS without hard-movement data). */
  imaPct: number | null;
  yours: boolean;
};

export type PoolRead = {
  status: "not_sharing" | "too_few_clubs" | "open";
  verdict: Bi;
  facts: Bi[];
  confidence: Bi;
  clubs: number;
  entries: PoolEntry[];
  method: Bi;
  terms: Bi;
  termsVersion: string;
  citations: readonly string[];
};

export const KIND_LABEL: Record<PoolKind, Bi> = {
  ssg: { en: "Small-sided game", is: "Spil" },
  possession: { en: "Possession game", is: "Possession-spil" },
  running: { en: "Running drill", is: "Hlaupaæfing" },
};
export const TYPE_LABEL: Record<NonNullable<PoolEntry["type"]>, Bi> = {
  mechanical: { en: "Mechanical", is: "Mechanical" },
  mixed: { en: "Mixed", is: "Mixed" },
  locomotive: { en: "Locomotive", is: "Locomotive" },
  light: { en: "Light", is: "Létt" },
};
export const POOL_CITATIONS = ["Herzig 2026", "Riboli 2020", "Clubb 2022"] as const;

const r5 = (x: number) => Math.round(x / 5) * 5;
const FORMAT = /^\s*(\d{1,2})\s*v\s*(\d{1,2})(\s*\+\s*\d{1,2})?\s*$/i;
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** One drill's form and dose, with nothing that names it. Null when it does not qualify. */
export function poolEntry(d: IntensityDrill, yours: boolean): PoolEntry | null {
  if (!(POOL_KINDS as readonly string[]).includes(d.kind)) return null;
  const read = d.runs.filter((r) => r.stimulus && r.stimulus.players > 0);
  if (read.length < MIN_RUNS) return null;
  const mean = (xs: Array<number | null | undefined>) => { const v = xs.filter((x): x is number => x != null && Number.isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const hsr = mean(read.map((r) => r.stimulus!.hsrPct));
  const ima = mean(read.map((r) => r.stimulus!.imaPct));
  const fm = FORMAT.exec(d.drillFormat ?? "");
  const area = d.areaPerPlayer != null && d.areaPerPlayer > 0 ? d.areaPerPlayer : null;
  const sets = median(read.map((r) => r.sets).filter((x) => x > 0));
  return {
    kind: d.kind as PoolKind,
    sizeClass: area == null || d.kind === "running" ? null : area < 100 ? "S" : area <= 200 ? "M" : "L",
    players: fm ? `${Number(fm[1])}v${Number(fm[2])}${fm[3] ? `+${Number(fm[3].replace(/\D/g, ""))}` : ""}` : null,
    pitch: d.lengthM && d.widthM ? `${r5(d.lengthM)} × ${r5(d.widthM)} m` : null,
    areaPerPlayer: area == null ? null : Math.round(area / 10) * 10,
    transferAreas: d.transferAreas ?? null,
    minPerRun: d.minPerRun == null ? null : Math.round(d.minPerRun),
    sets: sets == null ? null : Math.round(sets),
    runs: read.length,
    type: d.measured?.type ?? null,
    hsrPct: hsr == null ? null : Math.round(hsr),
    imaPct: ima == null ? null : Math.round(ima),
    yours,
  };
}

const KIND_ORDER: PoolKind[] = ["ssg", "possession", "running"];
const SIZE_ORDER = ["S", "M", "L", null];

export function buildDrillPool(args: { viewerTeamId: string; viewerShares: boolean; sources: PoolSource[] }): PoolRead {
  const base = {
    terms: DRILL_SHARE_TERMS, termsVersion: DRILL_SHARE_TERMS_VERSION, citations: POOL_CITATIONS,
    method: {
      en: `Each sharing club's drills run with GPS, read the same way as your own drill table: per player per minute against his own match level, so clubs of any level compare. A drill enters with ${MIN_RUNS}+ runs read that way. Only its form goes in — kind, players, pitch rounded to 5 m, m² per player rounded to 10, size class (Herzig 2026: under 100, 100–200, over 200 m² per player), minutes and sets — and its measured dose: high-speed running and hard movements per minute as a % of the players' own match, and the type it played as. Never the name, code, picture, the club or any player. The pool opens with ${MIN_CLUBS}+ other sharing clubs. The same game varies from run to run (Clubb 2022), and a pitch size shifts the dose (Riboli 2020): read an entry as a starting point for your own runs. Shown only.`,
      is: `Drillur hvers félags sem deilir, keyrðar með GPS, lesnar eins og þín eigin drillutafla: á leikmann á mínútu miðað við eigið leikjastig hans, svo félög á hvaða getustigi sem er séu sambærileg. Drilla fer inn með ${MIN_RUNS}+ keyrslur lesnar þannig. Aðeins formið fer inn — tegund, leikmenn, völlur rúnaður að 5 m, m² á leikmann rúnað að 10, stærðarflokkur (Herzig 2026: undir 100, 100–200, yfir 200 m² á leikmann), mínútur og sett — og mældi skammturinn: háhraðahlaup og harðar hreyfingar á mínútu sem % af eigin leik leikmannanna, og tegundin sem hún spilaðist sem. Aldrei nafn, kóði, mynd, félagið eða leikmaður. Safnið opnast með ${MIN_CLUBS}+ öðrum félögum sem deila. Sama spilið sveiflast milli keyrslna (Clubb 2022) og vallarstærð breytir skammtinum (Riboli 2020): lestu færslu sem upphafspunkt fyrir eigin keyrslur. Aðeins sýnt.`,
    },
  };
  const perClub = args.sources.map((s) => ({ teamId: s.teamId, entries: s.drills.map((d) => poolEntry(d, s.teamId === args.viewerTeamId)).filter((e): e is PoolEntry => !!e) }));
  const clubs = perClub.filter((c) => c.entries.length > 0).length;
  /** Other clubs with drills in the pool (the reader never counts toward the minimum). */
  const otherClubs = perClub.filter((c) => c.teamId !== args.viewerTeamId && c.entries.length > 0).length;
  if (!args.viewerShares && !POOL_OPEN_TO_ALL) {
    return { ...base, status: "not_sharing", clubs, entries: [],
      verdict: { en: "Your club does not share its drills, so the pool is closed to you.", is: "Félagið þitt deilir ekki drillum sínum, svo safnið er lokað fyrir þig." },
      facts: [
        { en: "Clubs that share see the form and measured dose of each other's drills — never names, pictures, the club or any player.", is: "Félög sem deila sjá form og mældan skammt af drillum hvers annars — aldrei nöfn, myndir, félagið eða leikmenn." },
        { en: "Sharing is switched on by MicroPulse after the club agrees in writing. Ask MicroPulse if you want to join.", is: "MicroPulse kveikir á deilingu eftir að félagið samþykkir skriflega. Hafðu samband við MicroPulse ef þið viljið vera með." },
      ],
      confidence: { en: "No read: the pool is not open to your club.", is: "Enginn lestur: safnið er ekki opið félaginu þínu." } };
  }
  if (otherClubs < MIN_CLUBS) {
    const mine = perClub.find((c) => c.teamId === args.viewerTeamId)?.entries.length ?? 0;
    return { ...base, status: "too_few_clubs", clubs, entries: [],
      verdict: { en: `The pool opens when ${MIN_CLUBS} other clubs share drills (${otherClubs} now). Nothing is shown before, so no club can be picked out.`, is: `Safnið opnast þegar ${MIN_CLUBS} önnur félög deila drillum (${otherClubs} núna). Ekkert er sýnt fyrr, svo ekki sé hægt að greina eitt félag.` },
      facts: [
        args.viewerShares
          ? { en: `Your club shares: ${mine} drill${mine === 1 ? "" : "s"} of yours qualif${mine === 1 ? "ies" : "y"} (${MIN_RUNS}+ runs read against the players' own match).`, is: `Félagið þitt deilir: ${mine} ${mine === 1 ? "drilla" : "drillur"} frá ykkur ${mine === 1 ? "uppfyllir" : "uppfylla"} skilyrðin (${MIN_RUNS}+ keyrslur lesnar miðað við eigin leik leikmanna).` }
          : { en: "Your club does not share its drills.", is: "Félagið þitt deilir ekki drillum sínum." },
        { en: "Only the form and the measured dose go in — never names, pictures, the club or any player.", is: "Aðeins formið og mældi skammturinn fara inn — aldrei nöfn, myndir, félagið eða leikmenn." },
      ],
      confidence: { en: "No read until the pool opens.", is: "Enginn lestur fyrr en safnið opnast." } };
  }
  const entries = perClub.flatMap((c) => c.entries).sort((a, b) =>
    KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || SIZE_ORDER.indexOf(a.sizeClass) - SIZE_ORDER.indexOf(b.sizeClass)
    || (a.areaPerPlayer ?? 0) - (b.areaPerPlayer ?? 0) || (a.minPerRun ?? 0) - (b.minPerRun ?? 0) || (a.hsrPct ?? 0) - (b.hsrPct ?? 0)
    // Last, every field: equal-looking entries never keep the clubs' load order.
    || JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const others = entries.filter((e) => !e.yours);
  const byType = (t: PoolEntry["type"]) => others.filter((e) => e.type === t).length;
  const runs = others.reduce((s, e) => s + e.runs, 0);
  return { ...base, status: "open", clubs, entries,
    verdict: { en: `${others.length} drill${others.length === 1 ? "" : "s"} from ${otherClubs} other clubs, each with its measured dose in match units.`, is: `${others.length} ${others.length === 1 ? "drilla" : "drillur"} frá ${otherClubs} öðrum félögum, hver með mældan skammt í leikjaeiningum.` },
    facts: [
      { en: `Played as: mechanical ${byType("mechanical")}, mixed ${byType("mixed")}, locomotive ${byType("locomotive")}, light ${byType("light")}.`, is: `Spilaðist sem: mechanical ${byType("mechanical")}, mixed ${byType("mixed")}, locomotive ${byType("locomotive")}, létt ${byType("light")}.` },
      { en: `${runs} runs behind them, at least ${MIN_RUNS} each. Your own drills are marked "yours".`, is: `${runs} keyrslur að baki, minnst ${MIN_RUNS} á hverja. Þínar eigin drillur eru merktar „þín“.` },
    ],
    confidence: { en: `Each entry rests on its own runs (${MIN_RUNS}+). Fewer runs = read it as a first guess; the dose of your version depends on your pitch, players and coaching.`, is: `Hver færsla byggir á eigin keyrslum (${MIN_RUNS}+). Færri keyrslur = lestu hana sem fyrstu ágiskun; skammturinn hjá ykkur fer eftir velli, leikmönnum og þjálfun.` } };
}
