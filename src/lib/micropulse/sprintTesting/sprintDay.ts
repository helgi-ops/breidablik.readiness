/**
 * Sprint testing (2026-12-08): the whole squad's 30 m sprint with its 10 m split on one test day, and one player's
 * sprint history. Pure and client-safe. Descriptive only: it never steers a plan, a goal suggestion or the readiness
 * colour (the coach's call, 2026-12-08). Rules, not AI.
 *
 * - The 10 m and the 10 → 30 m stretch come from the SAME run: the 30 m row's own split (`split10`, SmartSpeed's
 *   middle gate, assumed at 10 m). The day's fastest 10 m can come from another run, so it is shown beside, never
 *   subtracted from the 30 m.
 * - A change between two tests counts as real at 3% or more (Altmann 2019: gate times of the same player usually vary
 *   by under 3%), the same mark as My profile and Retests (`GATE_CHANGE`).
 * - Profile, acceleration or speed: each stretch against the squad's median the same day, in %; a gap of 3 points or
 *   more between the two names the relatively weaker one. MicroPulse's description (the 3 borrows the test-noise
 *   mark), shown only when 8 or more ran that day. It describes the player in this squad on this day, nothing more.
 * - Position (2026-12-08): the player's 30 m (else 10 m) against the median of the OTHER players in his position group
 *   who ran that day (needs 2 or more of them), with the same 3% mark. Plus each group's medians. Research shows only a
 *   pattern, not position targets: in Serie A full backs and forwards had the highest top speed, centre backs and
 *   central midfielders the lowest (Manzi 2025, n = 195); several studies find no positional gap at 10–30 m.
 * - The squad is compared with ONE cited reference group (`SPRINT_REFERENCE`), never graded: no published bands exist
 *   for adult football 10 / 30 m.
 */
import { SPRINT_REFERENCE, SPRINT_SETUP_CAVEAT, compareToReference } from "@/lib/integrations/vald/smartspeedRead";
import { GATE_CHANGE } from "@/lib/micropulse/playerProfile/adapters";
import type { PopKey } from "@/lib/micropulse/vald/benchmarks";
import { positionGroup, positionGroupsForSport } from "@/lib/micropulse/positionStyle";

export type Bi = { en: string; is: string };

export type SprintRow = {
  playerId: string;
  date: string;
  type: "sprint_10m" | "sprint_30m";
  seconds: number;
  /** On a 30 m row: the 10 m split of the same run, when timed. */
  split10: number | null;
  source: string | null;
  notes: string | null;
};

export type RosterPlayer = { id: string; name: string; position?: string | null };

export const PROFILE_GAP_PCT = 3;
export const PROFILE_MIN_RUNNERS = 8;
export const REAL_CHANGE_PCT = GATE_CHANGE.pct;
/** Position comparison: at least this many OTHER players of the group ran that day; a gap of 3% or more counts. */
export const POSITION_MIN_OTHERS = 2;
export const POSITION_GAP_PCT = 3;
export const POSITION_RESEARCH: Bi = {
  en: "Research: in Serie A full backs and forwards had the highest top speed, centre backs and central midfielders the lowest, about 4–5% apart (Manzi 2025, 195 players). Other studies find no positional gap at 10 or 30 m. A pattern, not a target.",
  is: "Rannsóknir: í Serie A höfðu bakverðir og framherjar mestan hámarkshraða, miðverðir og miðjumenn minnstan, um 4–5% munur (Manzi 2025, 195 leikmenn). Aðrar rannsóknir finna engan mun milli staða á 10 eða 30 m. Mynstur, ekki markmið.",
};

export type SprintProfile = "acceleration" | "speed" | "even";

export type SprintDayPlayer = {
  playerId: string;
  name: string;
  /** 10 m split of the best 30 m run (same run), else the day's best 10 m when no 30 m was run. */
  ten: number | null;
  /** 10 → 30 m of the same run, and its average speed. */
  flying: number | null;
  flyingKmh: number | null;
  thirty: number | null;
  /** The day's fastest 10 m when it came from another run than the 30 m shown. */
  fastestTenOtherRun: number | null;
  /** 30 m (else 10 m) against the player's own earlier tests. */
  vsOwn: { status: "first" | "best" | "slower"; previous: number | null; previousDate: string | null; bestBefore: number | null; changePct: number | null; real: boolean };
  rank: { thirty: number | null; ten: number | null; flying: number | null };
  /** Position group key (positionStyle) and its label; null when the player has no position. */
  position: { key: string; label: Bi } | null;
  /** 30 m (else 10 m) vs the median of the other players in the group that day (+ = slower); null under 2 others. */
  vsPosition: { metric: "30 m" | "10 m"; pct: number; others: number; kind: "faster" | "slower" | "same" } | null;
  /** Each stretch vs the squad median the same day (+ = slower), and the profile read; null under 8 runners. */
  profile: { kind: SprintProfile; tenPct: number; flyingPct: number } | null;
  source: string;
  notes: string | null;
};

export type SprintDay = {
  present: boolean;
  date: string | null;
  testDays: string[];
  rosterCount: number;
  tested: number;
  verdict: Bi;
  facts: Bi[];
  confidence: Bi;
  medians: { ten: number | null; flying: number | null; thirty: number | null };
  /** Each position group that ran that day: count and medians (squad order of groups). */
  byPosition: Array<{ key: string; label: Bi; n: number; ten: number | null; flying: number | null; thirty: number | null }>;
  players: SprintDayPlayer[];
  untested: string[];
  method: Bi[];
};

// Sprint times keep three decimals (the gates time to the millisecond; 2026-12-09).
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const r1 = (n: number) => Math.round(n * 10) / 10;
const s3 = (n: number, is = false) => `${is ? n.toFixed(3).replace(".", ",") : n.toFixed(3)} s`;
const isGates = (src: string | null) => (src ?? "").startsWith("vald_smartspeed");
const sourceLabel = (src: string | null) => (isGates(src) ? "SmartSpeed" : src === "manual" || !src ? "Typed in" : src);
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_IS = ["jan.", "feb.", "mar.", "apr.", "maí", "jún.", "júl.", "ág.", "sep.", "okt.", "nóv.", "des."];
export function sprintDate(iso: string, is = false): string {
  const [, m, d] = iso.split("-").map(Number);
  return is ? `${d}. ${MONTHS_IS[m - 1]}` : `${d} ${MONTHS_EN[m - 1]}`;
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** One player's best run of a day: the fastest 30 m with its own split, else the fastest 10 m alone. */
type DayRun = { date: string; ten: number | null; thirty: number | null; flying: number | null; fastestTen: number | null; source: string | null; notes: string | null };

function dayRuns(rows: SprintRow[]): DayRun[] {
  const by = new Map<string, SprintRow[]>();
  for (const r of rows) {
    if (!(r.seconds > 0)) continue;
    (by.get(r.date) ?? by.set(r.date, []).get(r.date)!).push(r);
  }
  const out: DayRun[] = [];
  for (const [date, rs] of by) {
    const thirty = rs.filter((r) => r.type === "sprint_30m").sort((a, b) => a.seconds - b.seconds)[0] ?? null;
    const tens = rs.filter((r) => r.type === "sprint_10m").sort((a, b) => a.seconds - b.seconds);
    const fastestTen = tens[0]?.seconds ?? null;
    const own = thirty?.split10 != null && thirty.split10 > 0 && thirty.split10 < thirty.seconds ? thirty.split10 : null;
    const ten = thirty ? own : fastestTen;
    out.push({
      date,
      ten: ten != null ? r3(ten) : null,
      thirty: thirty ? r3(thirty.seconds) : null,
      flying: thirty && own != null ? r3(thirty.seconds - own) : null,
      fastestTen: fastestTen != null ? r3(fastestTen) : null,
      source: (thirty ?? tens[0])?.source ?? null,
      notes: (thirty ?? tens[0])?.notes ?? null,
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

function vsOwn(runs: DayRun[], date: string): SprintDayPlayer["vsOwn"] {
  const today = runs.find((r) => r.date === date)!;
  const key: "thirty" | "ten" = today.thirty != null ? "thirty" : "ten";
  const value = today[key]!;
  const earlier = runs.filter((r) => r.date < date && r[key] != null);
  if (!earlier.length) return { status: "first", previous: null, previousDate: null, bestBefore: null, changePct: null, real: false };
  const prev = earlier[0];
  const bestBefore = Math.min(...earlier.map((r) => r[key]!));
  const changePct = r1(((value - prev[key]!) / prev[key]!) * 100);
  return { status: value < bestBefore ? "best" : "slower", previous: prev[key], previousDate: prev.date, bestBefore, changePct, real: Math.abs(changePct) >= REAL_CHANGE_PCT };
}

function ranks(values: (number | null)[]): (number | null)[] {
  const sorted = values.filter((v): v is number => v != null).sort((a, b) => a - b);
  return values.map((v) => (v == null ? null : sorted.indexOf(v) + 1));
}

export function buildSprintDay(rows: SprintRow[], roster: RosterPlayer[], askedDate: string | null, pop: PopKey | null, sport: string | null = null): SprintDay {
  const names = new Map(roster.map((p) => [p.id, p.name]));
  const groups = positionGroupsForSport(sport);
  const groupOf = new Map(roster.map((p) => {
    const key = p.position ? positionGroup(p.position, sport) : null;
    const g = key && key !== "OTHER" ? groups.find((x) => x.key === key) : undefined;
    return [p.id, g ? { key: g.key, label: { en: g.en, is: g.is } } : null] as const;
  }));
  const mine = rows.filter((r) => names.has(r.playerId));
  const testDays = [...new Set(mine.filter((r) => r.seconds > 0).map((r) => r.date))].sort((a, b) => b.localeCompare(a));
  const empty: SprintDay = {
    present: false, date: null, testDays, rosterCount: roster.length, tested: 0,
    verdict: { en: "No sprint test yet", is: "Ekkert sprettpróf enn" }, facts: [],
    confidence: { en: "", is: "" }, medians: { ten: null, flying: null, thirty: null }, byPosition: [], players: [], untested: [], method: METHOD,
  };
  if (!testDays.length) return empty;
  const date = askedDate && testDays.includes(askedDate) ? askedDate : testDays[0];

  const byPlayer = new Map<string, SprintRow[]>();
  for (const r of mine) (byPlayer.get(r.playerId) ?? byPlayer.set(r.playerId, []).get(r.playerId)!).push(r);

  const base: Omit<SprintDayPlayer, "rank" | "profile" | "vsPosition">[] = [];
  for (const [playerId, rs] of byPlayer) {
    const runs = dayRuns(rs);
    const today = runs.find((r) => r.date === date);
    if (!today) continue;
    base.push({
      playerId, name: names.get(playerId) ?? "",
      ten: today.ten, flying: today.flying, flyingKmh: today.flying ? r1((20 / today.flying) * 3.6) : null, thirty: today.thirty,
      fastestTenOtherRun: today.fastestTen != null && today.thirty != null && today.ten != null && today.fastestTen < today.ten - 0.005 ? today.fastestTen : null,
      vsOwn: vsOwn(runs, date),
      position: groupOf.get(playerId) ?? null,
      source: sourceLabel(today.source), notes: today.notes,
    });
  }

  const medians = {
    ten: median(base.map((p) => p.ten).filter((v): v is number => v != null)),
    flying: median(base.map((p) => p.flying).filter((v): v is number => v != null)),
    thirty: median(base.map((p) => p.thirty).filter((v): v is number => v != null)),
  };
  const rThirty = ranks(base.map((p) => p.thirty));
  const rTen = ranks(base.map((p) => p.ten));
  const rFly = ranks(base.map((p) => p.flying));
  const runners = base.filter((p) => p.ten != null && p.flying != null).length;
  const players: SprintDayPlayer[] = base.map((p, i) => {
    let profile: SprintDayPlayer["profile"] = null;
    if (runners >= PROFILE_MIN_RUNNERS && p.ten != null && p.flying != null && medians.ten && medians.flying) {
      const tenPct = r1(((p.ten - medians.ten) / medians.ten) * 100);
      const flyingPct = r1(((p.flying - medians.flying) / medians.flying) * 100);
      const gap = tenPct - flyingPct;
      profile = { kind: gap >= PROFILE_GAP_PCT ? "acceleration" : gap <= -PROFILE_GAP_PCT ? "speed" : "even", tenPct, flyingPct };
    }
    return { ...p, rank: { thirty: rThirty[i], ten: rTen[i], flying: rFly[i] }, profile, vsPosition: vsPositionOf(p, base) };
  }).sort((a, b) => (a.thirty ?? a.ten ?? 99) - (b.thirty ?? b.ten ?? 99));

  const byPosition = groups.flatMap((g) => {
    const ps = base.filter((p) => p.position?.key === g.key);
    if (!ps.length) return [];
    const med = (k: "ten" | "flying" | "thirty") => { const m = median(ps.map((p) => p[k]).filter((v): v is number => v != null)); return m != null ? r3(m) : null; };
    return [{ key: g.key, label: { en: g.en, is: g.is }, n: ps.length, ten: med("ten"), flying: med("flying"), thirty: med("thirty") }];
  });

  const tested = players.length;
  const untested = roster.filter((p) => !players.some((x) => x.playerId === p.id)).map((p) => p.name);
  const d = { en: sprintDate(date), is: sprintDate(date, true) };

  const verdict: Bi = medians.thirty != null
    ? {
      en: `${tested} of ${roster.length} ran the 30 m on ${d.en}: squad median ${s3(medians.thirty)}${medians.ten != null && medians.flying != null ? ` (10 m ${s3(medians.ten)}, 10–30 m ${s3(medians.flying)})` : ""}`,
      is: `${tested} af ${roster.length} hlupu 30 m ${d.is}: miðgildi hópsins ${s3(medians.thirty, true)}${medians.ten != null && medians.flying != null ? ` (10 m ${s3(medians.ten, true)}, 10–30 m ${s3(medians.flying, true)})` : ""}`,
    }
    : { en: `${tested} of ${roster.length} ran the 10 m on ${d.en}: squad median ${s3(medians.ten ?? 0)}`, is: `${tested} af ${roster.length} hlupu 10 m ${d.is}: miðgildi hópsins ${s3(medians.ten ?? 0, true)}` };

  const facts: Bi[] = [];
  const ref = pop ? SPRINT_REFERENCE[pop] : undefined;
  const refParts: Bi[] = [];
  if (ref?.sprint_30m && medians.thirty != null) refParts.push(refLine("30 m", medians.thirty, ref.sprint_30m));
  if (ref?.sprint_10m && medians.ten != null) refParts.push(refLine("10 m", medians.ten, ref.sprint_10m));
  if (refParts.length) {
    const cite = ref?.sprint_30m?.citation ?? ref?.sprint_10m?.citation ?? "";
    facts.push({ en: `Squad median: ${refParts.map((p) => p.en).join("; ")} (${cite}). Set-ups differ, so this is a guide, not a grade.`, is: `Miðgildi hópsins: ${refParts.map((p) => p.is).join("; ")} (${cite}). Uppsetning er ólík, svo þetta er viðmið, ekki einkunn.` });
  }
  const first = players.filter((p) => p.vsOwn.status === "first").length;
  const best = players.filter((p) => p.vsOwn.status === "best");
  const realBest = best.filter((p) => p.vsOwn.real).length;
  const realSlower = players.filter((p) => p.vsOwn.status === "slower" && p.vsOwn.real && (p.vsOwn.changePct ?? 0) > 0).length;
  if (first === tested) facts.push({ en: `First sprint test for all ${tested}: the next test shows who got faster.`, is: `Fyrsta sprettpróf hjá öllum ${tested}: næsta próf sýnir hverjir urðu hraðari.` });
  else {
    const en = [`${best.length} ran a new own best${best.length ? ` (${realBest} by 3% or more)` : ""}`, realSlower ? `${realSlower} slower by 3% or more` : "", first ? `${first} on their first test` : ""].filter(Boolean).join(" · ");
    const is = [`${best.length} bættu eigið besta${best.length ? ` (${realBest} um 3% eða meira)` : ""}`, realSlower ? `${realSlower} hægari um 3% eða meira` : "", first ? `${first} í fyrsta prófi` : ""].filter(Boolean).join(" · ");
    facts.push({ en: `${en}.`, is: `${is}.` });
  }
  const prof = players.filter((p) => p.profile);
  if (prof.length) {
    const acc = prof.filter((p) => p.profile!.kind === "acceleration").length;
    const spd = prof.filter((p) => p.profile!.kind === "speed").length;
    facts.push({
      en: `Against the squad: ${acc} relatively weaker in acceleration (0–10 m), ${spd} in speed (10–30 m), ${prof.length - acc - spd} even.`,
      is: `Miðað við hópinn: ${acc} hlutfallslega veikari í hröðun (0–10 m), ${spd} í hraða (10–30 m), ${prof.length - acc - spd} jafnir.`,
    });
  }

  const sameRun = players.filter((p) => p.flying != null).length;
  const confidence: Bi = {
    en: `${tested} of ${roster.length} on the roster tested${sameRun ? ` · 10 m from the middle gate of the same run (assumed at 10 m) for ${sameRun}` : ""}${runners < PROFILE_MIN_RUNNERS ? ` · profile shown from ${PROFILE_MIN_RUNNERS} runners` : ""}`,
    is: `${tested} af ${roster.length} á hópnum prófaðir${sameRun ? ` · 10 m frá miðhliði sama hlaups (talið á 10 m) hjá ${sameRun}` : ""}${runners < PROFILE_MIN_RUNNERS ? ` · snið sýnt frá ${PROFILE_MIN_RUNNERS} hlaupurum` : ""}`,
  };

  return { present: true, date, testDays, rosterCount: roster.length, tested, verdict, facts: facts.slice(0, 3), confidence, medians: { ten: medians.ten != null ? r3(medians.ten) : null, flying: medians.flying != null ? r3(medians.flying) : null, thirty: medians.thirty != null ? r3(medians.thirty) : null }, byPosition, players, untested, method: METHOD };
}

/** The player's 30 m (else 10 m) against the median of the other players of his position group that day. */
function vsPositionOf(p: Omit<SprintDayPlayer, "rank" | "profile" | "vsPosition">, all: Omit<SprintDayPlayer, "rank" | "profile" | "vsPosition">[]): SprintDayPlayer["vsPosition"] {
  if (!p.position) return null;
  const key: "thirty" | "ten" = p.thirty != null ? "thirty" : "ten";
  const mine = p[key];
  if (mine == null) return null;
  const others = all.filter((o) => o.playerId !== p.playerId && o.position?.key === p.position!.key && o[key] != null).map((o) => o[key]!);
  if (others.length < POSITION_MIN_OTHERS) return null;
  const m = median(others)!;
  const pct = r1(((mine - m) / m) * 100);
  return { metric: key === "thirty" ? "30 m" : "10 m", pct, others: others.length, kind: pct <= -POSITION_GAP_PCT ? "faster" : pct >= POSITION_GAP_PCT ? "slower" : "same" };
}

/** "Centre backs: −3.4% (faster)", "Full backs: +1.2% (same)", "Full backs: too few", "No position". */
export function vsPositionText(p: Pick<SprintDayPlayer, "position" | "vsPosition">, is = false): string {
  if (!p.position) return is ? "Engin staða" : "No position";
  const g = is ? p.position.label.is : p.position.label.en;
  const v = p.vsPosition;
  if (!v) return is ? `${g}: of fáir` : `${g}: too few`;
  const pct = `${v.pct > 0 ? "+" : ""}${is ? String(v.pct).replace(".", ",") : v.pct}%`;
  const word = v.kind === "faster" ? (is ? "hraðari" : "faster") : v.kind === "slower" ? (is ? "hægari" : "slower") : is ? "eins" : "same";
  return `${g}: ${pct} (${word})`;
}

function refLine(label: string, v: number, ref: NonNullable<NonNullable<(typeof SPRINT_REFERENCE)[PopKey]>["sprint_30m"]>): Bi {
  const en = compareToReference(v, ref);
  const is = en
    .replace(/ s faster than the reference \((.+)\)$/, " s hraðari en viðmiðið ($1)")
    .replace(/ s slower than the reference \((.+)\)$/, " s hægari en viðmiðið ($1)")
    .replace(/^same as the reference \((.+)\)$/, "sama og viðmiðið ($1)")
    .replace(/^inside the reference range \((.+)\)$/, "innan viðmiðsbilsins ($1)")
    .replace(/(\d)\.(\d)/g, "$1,$2");
  return { en: `${label} ${s3(v)}, ${en}`, is: `${label} ${s3(v, true)}, ${is}` };
}

const METHOD: Bi[] = [
  { en: "Times from VALD SmartSpeed gates (best valid run per player and day) or typed in by the coach. The 10 m is the middle gate of the same 30 m run (assumed at 10 m: VALD sends no gate distances); 10–30 m = 30 m − that split.", is: "Tímar úr VALD SmartSpeed hliðum (besta gilda hlaup hvers leikmanns á dag) eða skráðir af þjálfara. 10 m er miðhlið sama 30 m hlaups (talið á 10 m: VALD sendir ekki fjarlægðir hliða); 10–30 m = 30 m − sá millitími." },
  { en: `A change of ${REAL_CHANGE_PCT}% or more between two tests is more than test noise (${GATE_CHANGE.by}).`, is: `Breyting um ${REAL_CHANGE_PCT}% eða meira milli prófa er meiri en prófskekkja (${GATE_CHANGE.by}).` },
  { en: `Profile (MicroPulse's description): each stretch against the squad median that day; a gap of ${PROFILE_GAP_PCT} points or more names the relatively weaker one. Shown from ${PROFILE_MIN_RUNNERS} runners. Descriptive: it steers nothing.`, is: `Snið (lýsing MicroPulse): hvor kafli borinn saman við miðgildi hópsins þann dag; ${PROFILE_GAP_PCT} prósentustiga munur eða meira nefnir þann sem er hlutfallslega veikari. Sýnt frá ${PROFILE_MIN_RUNNERS} hlaupurum. Lýsing: stýrir engu.` },
  { en: `Position (MicroPulse's description): the player's 30 m (else 10 m) against the median of the other players in his position group that day, shown when ${POSITION_MIN_OTHERS} or more of them ran; ${POSITION_GAP_PCT}% or more counts as faster or slower (the test-noise mark), less is "same". Groups: centre backs, full backs, central mids, attack & wide, forwards, goalkeepers. ${POSITION_RESEARCH.en}`, is: `Leikstaða (lýsing MicroPulse): 30 m (annars 10 m) leikmanns borin saman við miðgildi hinna í sama leikstöðuhópi þann dag, sýnt þegar ${POSITION_MIN_OTHERS} eða fleiri þeirra hlupu; ${POSITION_GAP_PCT}% eða meira telst hraðari eða hægari (mark prófskekkju), minna „eins“. Hópar: miðverðir, bakverðir, miðjumenn, sóknarmiðja & kantar, framherjar, markverðir. ${POSITION_RESEARCH.is}` },
  { en: SPRINT_SETUP_CAVEAT, is: "Uppsetning ræsingar breytir tímanum: ræsing 1 m í stað 0,3 m fyrir aftan fyrsta hlið gaf um 0,10 s hraðari 10 m (Bezuglov 2025). Berðu aðeins saman eins uppsetningu." },
];

export type SprintHistoryDay = { date: string; ten: number | null; flying: number | null; thirty: number | null; fastestTenOtherRun: number | null; changePct: number | null; real: boolean; best: boolean; source: string; notes: string | null };

/** One player's sprint test days, newest first, with the change in 30 m (else 10 m) from the previous test. */
export function buildSprintHistory(rows: SprintRow[]): SprintHistoryDay[] {
  const runs = dayRuns(rows);
  return runs.map((r, i) => {
    const key: "thirty" | "ten" = r.thirty != null ? "thirty" : "ten";
    const prev = runs.slice(i + 1).find((x) => x[key] != null);
    const changePct = prev && r[key] != null ? r1(((r[key]! - prev[key]!) / prev[key]!) * 100) : null;
    const best = r[key] != null && runs.every((x) => x[key] == null || x[key]! >= r[key]!);
    return {
      date: r.date, ten: r.ten, flying: r.flying, thirty: r.thirty,
      fastestTenOtherRun: r.fastestTen != null && r.thirty != null && r.ten != null && r.fastestTen < r.ten - 0.005 ? r.fastestTen : null,
      changePct, real: changePct != null && Math.abs(changePct) >= REAL_CHANGE_PCT, best, source: sourceLabel(r.source), notes: r.notes,
    };
  });
}

/** Words for the screen and the PDF (one source). */
export const PROFILE_LABEL: Record<SprintProfile, Bi> = {
  acceleration: { en: "Acceleration weaker", is: "Hröðun veikari" },
  speed: { en: "Speed weaker", is: "Hraði veikari" },
  even: { en: "Even", is: "Jafnt" },
};

/** "New best −3.5%", "+1.2% (within test noise)", "First test". */
export function vsOwnText(v: SprintDayPlayer["vsOwn"], is = false): string {
  if (v.status === "first") return is ? "Fyrsta próf" : "First test";
  const pct = `${v.changePct! > 0 ? "+" : ""}${is ? String(v.changePct).replace(".", ",") : v.changePct}%`;
  const noise = v.real ? "" : is ? " (innan prófskekkju)" : " (within test noise)";
  if (v.status === "best") return `${is ? "Nýtt besta" : "New best"} ${pct}${noise}`;
  return `${pct}${noise}`;
}

export const fmtS = (n: number | null, is = false) => (n == null ? "–" : is ? n.toFixed(3).replace(".", ",") : n.toFixed(3));
