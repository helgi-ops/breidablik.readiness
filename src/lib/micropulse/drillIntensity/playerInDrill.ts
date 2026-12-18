/**
 * The player in the drill (roadmap 2027 item 8): who keeps coming out short in the same kind of drill — e.g. a
 * defender in small-sided games — and about how much a top-up would give him.
 *
 * Each run is read per player against his OWN match level per minute (stimulus.ts), so a centre-back is never judged
 * for running less than a winger. He is then set against his teammates in the same run (their median %): the drill,
 * the day and the pitch are the same for all of them, so what is left is his share of it.
 *
 * MicroPulse's choices (said in the method text, the coach can ask to change them):
 *  - A drill's kind is its size class: small / medium / large games (S/M/L, Herzig 2026 m² per player) and possession
 *    games (P). From the drill code's letter, else from the library's category and m² per player.
 *  - "Short in a run" = his % is at most 75% of his teammates' median % (a quarter less of his match than they get of
 *    theirs). Needs 4+ players with their own match level in the run, and he played 3+ minutes of it.
 *  - "Comes out short in a kind" = 3+ runs of that kind, short in at least two thirds of them, and his median across
 *    runs is at most 75%.
 *  - The top-up = the median of what he was short in those runs, in metres of high-speed running or in hard
 *    movements, against what his teammates' share would have given him.
 * Shown only: never the readiness colour, never a plan change. Rules, not AI.
 */

import { indexMatchRates, stimulusPlayers, MIXED_HSR_PCT, SHORT_SET_MINUTES, type MatchRateRow } from "./stimulus";
import type { IntensityLib, IntensityRow } from "./index";

export type Bi = { en: string; is: string };
export type DrillClass = "S" | "M" | "L" | "P";
export type PidMetric = "hsr" | "ima";

export const SHORT_RATIO = 0.75;
export const MIN_RUNS = 3;
export const SHORT_SHARE = 2 / 3;
export const MIN_TEAMMATES = 4;
/** A measure is judged in a run only when it is a real part of the drill: the teammates' median is at least this % of
 *  their match level (the same mark that makes a drill "mixed" in stimulus.ts). In a possession game with almost no
 *  high-speed running, "less than his teammates" is noise. */
export const REAL_PART_PCT = MIXED_HSR_PCT;

export const CLASS_LABEL: Record<DrillClass, Bi> = {
  S: { en: "small-sided games", is: "lítil spil" },
  M: { en: "medium-sided games", is: "miðlungsstór spil" },
  L: { en: "large-sided games", is: "stór spil" },
  P: { en: "possession games", is: "possession-spil" },
};
/** Icelandic needs the dative after "í": "í litlum spilum". */
const CLASS_DAT_IS: Record<DrillClass, string> = { S: "litlum spilum", M: "miðlungsstórum spilum", L: "stórum spilum", P: "possession-spilum" };
const METRIC_SHORT: Record<PidMetric, { en: string; isDat: string; isOf: string }> = {
  hsr: { en: "high-speed running", isDat: "háhraðahlaupi", isOf: "því háhraðahlaupi" },
  ima: { en: "hard movements", isDat: "hörðum hreyfingum", isOf: "þeim hörðu hreyfingum" },
};
export const METRIC_LABEL: Record<PidMetric, Bi> = {
  hsr: { en: "high-speed running", is: "háhraðahlaup" },
  ima: { en: "hard movements (starts, stops, turns)", is: "harðar hreyfingar (hraðanir, stopp, snúningar)" },
};
export const PID_CITATIONS = ["Herzig 2026", "Clubb 2022"] as const;

/** A drill's kind: its code letter, else possession by category, else the size class from m² per player. */
export function drillClass(d: Pick<IntensityLib, "drill_code" | "category" | "area_per_player_m2">): DrillClass | null {
  const m = /^([SMLP])\d{2,3}$/.exec((d.drill_code ?? "").trim().toUpperCase());
  if (m) return m[1] as DrillClass;
  if (d.category === "possession") return "P";
  if (d.category !== "ssg") return null;
  const a = Number(d.area_per_player_m2);
  if (!Number.isFinite(a) || a <= 0) return null;
  return a < 100 ? "S" : a <= 200 ? "M" : "L";
}

export type PidRun = { date: string; drillId: string; drillName: string; pct: number; teamPct: number; ratio: number; shortBy: number | null; min: number };

export type PidFinding = {
  playerId: string;
  name: string;
  positionLabel: Bi | null;
  cls: DrillClass;
  metric: PidMetric;
  runs: number;
  shortRuns: number;
  /** His median share of his teammates' share (0.6 = 60%). */
  ratio: number;
  /** The median shortfall per run, in metres (hsr) or hard movements (ima). */
  topUp: number | null;
  line: Bi;
  topUpText: Bi | null;
  confidence: "good" | "few_runs";
  detail: PidRun[];
};

export type PidRead = {
  verdict: Bi;
  facts: Bi[];
  confidence: Bi;
  findings: PidFinding[];
  /** Per kind: how many players have 3+ runs to read, and how many runs the kind has. */
  coverage: Array<{ cls: DrillClass; runs: number; readable: number; players: number }>;
  method: Bi;
  citations: readonly string[];
};

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pctStr = (r: number) => `${Math.round(r * 100)}%`;
const list = (xs: string[], is: boolean) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${is ? "og" : "and"} ${xs[xs.length - 1]}`);

export function buildPlayerInDrill(args: {
  drills: IntensityLib[];
  rows: IntensityRow[];
  rates: MatchRateRow[];
  /** The players to read (the active roster); anyone else in the rows is left out. */
  names: Record<string, string>;
  positions?: Record<string, Bi | null>;
}): PidRead {
  const lib = new Map(args.drills.map((d) => [d.id, d]));
  const idx = indexMatchRates(args.rates);
  // Runs = one drill on one day; periods tied by order (a guess) are left out.
  const runs = new Map<string, IntensityRow[]>();
  const guessed = new Set<string>();
  for (const r of args.rows) {
    if (!r.drill_id) continue;
    const k = `${r.session_date}::${r.drill_id}`;
    if (r.matched_by === "order") { guessed.add(k); continue; }
    (runs.get(k) ?? runs.set(k, []).get(k)!).push(r);
  }
  for (const k of guessed) runs.delete(k);

  type Acc = { cls: DrillClass; metric: PidMetric; runs: PidRun[] };
  const per = new Map<string, Acc>(); // player::cls::metric
  const classRuns = new Map<DrillClass, { runs: number; players: Map<string, number> }>();
  for (const [k, rows] of runs) {
    const [date, drillId] = k.split("::");
    const d = lib.get(drillId);
    const cls = d ? drillClass(d) : null;
    if (!d || !cls) continue;
    const players = stimulusPlayers(rows, date, idx).filter((p) => p.matchRef === "own" && (p.min ?? 0) >= SHORT_SET_MINUTES);
    const cr = classRuns.get(cls) ?? classRuns.set(cls, { runs: 0, players: new Map() }).get(cls)!;
    cr.runs++;
    const readHere = new Set<string>();
    for (const metric of ["hsr", "ima"] as PidMetric[]) {
      const pctOf = (p: (typeof players)[number]) => (metric === "hsr" ? p.hsrPct : p.imaPct);
      const withPct = players.filter((p) => pctOf(p) != null);
      if (withPct.length < MIN_TEAMMATES) continue;
      for (const p of withPct) {
        // Everyone counts as a teammate; only the active squad is read.
        if (!(p.playerId in args.names)) continue;
        const others = withPct.filter((o) => o.playerId !== p.playerId).map((o) => pctOf(o)!);
        const teamPct = median(others);
        if (teamPct == null || teamPct < REAL_PART_PCT) continue;
        const pct = pctOf(p)!;
        const ratio = pct / teamPct;
        // What his teammates' share would have given him, minus what he got, over the minutes he played.
        const matchRate = metric === "hsr" ? p.matchHsrPerMin : p.matchImaPerMin;
        const shortBy = matchRate != null && p.min != null ? Math.max(0, ((teamPct - pct) / 100) * matchRate * p.min) : null;
        const key = `${p.playerId}::${cls}::${metric}`;
        const acc = per.get(key) ?? per.set(key, { cls, metric, runs: [] }).get(key)!;
        acc.runs.push({ date, drillId, drillName: d.drill_code ? `${d.drill_code} ${d.drill_name}` : d.drill_name, pct, teamPct: Math.round(teamPct), ratio, shortBy, min: p.min ?? 0 });
        readHere.add(p.playerId);
      }
    }
    for (const id of readHere) cr.players.set(id, (cr.players.get(id) ?? 0) + 1);
  }

  const findings: PidFinding[] = [];
  for (const [key, acc] of per) {
    const playerId = key.split("::")[0];
    const n = acc.runs.length;
    if (n < MIN_RUNS) continue;
    const shortRuns = acc.runs.filter((r) => r.ratio <= SHORT_RATIO);
    const ratio = median(acc.runs.map((r) => r.ratio))!;
    if (shortRuns.length / n < SHORT_SHARE || ratio > SHORT_RATIO) continue;
    const gaps = shortRuns.map((r) => r.shortBy).filter((x): x is number => x != null);
    const raw = median(gaps);
    const topUp = raw == null ? null : acc.metric === "hsr" ? Math.max(10, Math.round(raw / 10) * 10) : Math.max(1, Math.round(raw));
    const name = (args.names[playerId] ?? "—").trim();
    const cl = CLASS_LABEL[acc.cls];
    findings.push({
      playerId, name, positionLabel: args.positions?.[playerId] ?? null, cls: acc.cls, metric: acc.metric,
      runs: n, shortRuns: shortRuns.length, ratio: Math.round(ratio * 100) / 100, topUp,
      line: {
        en: `Short in ${shortRuns.length} of ${n} ${cl.en}: gets about ${pctStr(ratio)} of the ${METRIC_SHORT[acc.metric].en} his teammates get, each against his own match.`,
        is: `Stuttur í ${shortRuns.length} af ${n} skiptum í ${CLASS_DAT_IS[acc.cls]}: fær um ${pctStr(ratio)} af ${METRIC_SHORT[acc.metric].isOf} sem liðsfélagarnir fá, hver miðað við eigin leik.`,
      },
      topUpText: topUp == null ? null : acc.metric === "hsr"
        ? { en: `Top-up after ${cl.en}: about ${topUp} m of high-speed running.`, is: `Viðbót eftir ${cl.is}: um ${topUp} m af háhraðahlaupi.` }
        : { en: `Top-up after ${cl.en}: about ${topUp} extra hard starts, stops or turns.`, is: `Viðbót eftir ${cl.is}: um ${topUp} harðar hraðanir, stopp eða snúningar til viðbótar.` },
      confidence: n >= 6 ? "good" : "few_runs",
      detail: [...acc.runs].sort((a, b) => b.date.localeCompare(a.date)),
    });
  }
  findings.sort((a, b) => a.ratio - b.ratio);

  const coverage = (["S", "M", "L", "P"] as DrillClass[]).flatMap((cls) => {
    const c = classRuns.get(cls);
    if (!c) return [];
    return [{ cls, runs: c.runs, players: c.players.size, readable: [...c.players.values()].filter((v) => v >= MIN_RUNS).length }];
  });
  const readable = new Set<string>();
  for (const [key, acc] of per) if (acc.runs.length >= MIN_RUNS) readable.add(key.split("::")[0]);

  const players = [...new Set(findings.map((f) => f.playerId))];
  const byName = (ids: string[]) => ids.map((id) => (args.names[id] ?? "—").trim());
  const verdict: Bi = !readable.size
    ? { en: `Not enough runs yet: a player needs ${MIN_RUNS} runs of the same kind of drill to be read.`, is: `Ekki nógu margar keyrslur ennþá: leikmaður þarf ${MIN_RUNS} keyrslur af sömu tegund drillu til að vera lesinn.` }
    : !players.length
      ? { en: `No player keeps coming out short in the same kind of drill (${readable.size} players with ${MIN_RUNS}+ runs of a kind).`, is: `Enginn leikmaður kemur ítrekað stuttur út úr sömu tegund drillu (${readable.size} leikmenn með ${MIN_RUNS}+ keyrslur af tegund).` }
      : players.length <= 3
        ? {
          en: `${players.length} player${players.length === 1 ? " keeps" : "s keep"} coming out short in the same kind of drill: ${list(byName(players), false)}.`,
          is: `${players.length} ${players.length === 1 ? "leikmaður kemur" : "leikmenn koma"} ítrekað ${players.length === 1 ? "stuttur" : "stuttir"} út úr sömu tegund drillu: ${list(byName(players), true)}.`,
        }
        : (() => {
          // Many names: the count and the kind most of them come out short in.
          const byCls = new Map<DrillClass, Set<string>>();
          for (const f of findings) (byCls.get(f.cls) ?? byCls.set(f.cls, new Set()).get(f.cls)!).add(f.playerId);
          const [top, set] = [...byCls.entries()].sort((x, y) => y[1].size - x[1].size)[0];
          return {
            en: `${players.length} players keep coming out short in the same kind of drill — most in ${CLASS_LABEL[top].en} (${set.size}).`,
            is: `${players.length} leikmenn koma ítrekað stuttir út úr sömu tegund drillu — flestir í ${CLASS_DAT_IS[top]} (${set.size}).`,
          };
        })();
  const facts: Bi[] = [];
  for (const f of findings.slice(0, 2)) {
    facts.push({ en: `${f.name} in ${CLASS_LABEL[f.cls].en}: about ${pctStr(f.ratio)} of his teammates' share of ${METRIC_SHORT[f.metric].en}${f.topUpText ? ` — ${f.topUpText.en.charAt(0).toLowerCase()}${f.topUpText.en.slice(1)}` : "."}`,
      is: `${f.name} í ${CLASS_DAT_IS[f.cls]}: um ${pctStr(f.ratio)} af hlut liðsfélaganna í ${METRIC_SHORT[f.metric].isDat}${f.topUpText ? ` — ${f.topUpText.is.charAt(0).toLowerCase()}${f.topUpText.is.slice(1)}` : "."}` });
  }
  // A position pattern: the same group short in the same kind (2+ players).
  const groups = new Map<string, { label: Bi; cls: DrillClass; names: string[] }>();
  for (const f of findings) {
    if (!f.positionLabel) continue;
    const k = `${f.positionLabel.en}::${f.cls}`;
    const g = groups.get(k) ?? groups.set(k, { label: f.positionLabel, cls: f.cls, names: [] }).get(k)!;
    if (!g.names.includes(f.name)) g.names.push(f.name);
  }
  for (const g of groups.values()) if (g.names.length >= 2 && facts.length < 3) {
    facts.push({ en: `${g.label.en} in ${CLASS_LABEL[g.cls].en}: ${g.names.length} come out short — worth a look at their role in the game.`, is: `${g.label.is} í ${CLASS_DAT_IS[g.cls]}: ${g.names.length} koma stuttir út — vert að skoða hlutverk þeirra í spilinu.` });
  }
  if (facts.length < 3 && coverage.length) {
    facts.push({ en: `Players with ${MIN_RUNS}+ runs: ${coverage.map((c) => `${CLASS_LABEL[c.cls].en} ${c.readable} of ${c.players}`).join(" · ")}.`,
      is: `Leikmenn með ${MIN_RUNS}+ keyrslur: ${coverage.map((c) => `${CLASS_LABEL[c.cls].is} ${c.readable} af ${c.players}`).join(" · ")}.` });
  }
  const few = findings.filter((f) => f.confidence === "few_runs").length;
  const confidence: Bi = !findings.length
    ? { en: `Reads grow with the season: each kind needs ${MIN_RUNS} runs per player. The same game reads quite differently from one run to the next (Clubb 2022), so one run says little.`, is: `Lesturinn vex með tímabilinu: hver tegund þarf ${MIN_RUNS} keyrslur á leikmann. Sama spilið les nokkuð ólíkt milli keyrslna (Clubb 2022), svo ein keyrsla segir lítið.` }
    : { en: `${findings.length - few} of ${findings.length} reads rest on 6+ runs; the rest on ${MIN_RUNS}–5 runs. The same game reads quite differently from one run to the next (Clubb 2022): read the pattern, not one day.`, is: `${findings.length - few} af ${findings.length} lestrum byggja á 6+ keyrslum; hinir á ${MIN_RUNS}–5. Sama spilið les nokkuð ólíkt milli keyrslna (Clubb 2022): lestu mynstrið, ekki einn dag.` };

  return {
    verdict, facts: facts.slice(0, 3), confidence, findings, coverage, citations: PID_CITATIONS,
    method: {
      en: `Each run of a drill is read per player against his own match level per minute (high-speed running, and hard movements where the GPS gives them), then set against his teammates in the same run (their median %): the drill, the day and the pitch are the same for all, so what is left is his share. A measure is judged in a run only when the teammates get at least ${REAL_PART_PCT}% of their match level of it (a real part of the drill). Short in a run = at most ${Math.round(SHORT_RATIO * 100)}% of the teammates' share; comes out short in a kind = ${MIN_RUNS}+ runs of that kind, short in two thirds of them, and his median at most ${Math.round(SHORT_RATIO * 100)}%. Kinds: small, medium and large games by m² per player (Herzig 2026: under 100, 100–200, over 200) and possession games. The top-up is the median of what he was short, in metres or movements. Needs ${MIN_TEAMMATES}+ players with their own match level in the run; only his own match level counts (new players are not read yet); runs tied by order (a guess) and goalkeepers are left out. Shown only — never the readiness colour, never a plan change; the coach decides.`,
      is: `Hver keyrsla drillu er lesin á leikmann miðað við eigið leikjastig hans á mínútu (háhraðahlaup, og harðar hreyfingar þar sem GPS gefur þær), síðan borin saman við liðsfélagana í sömu keyrslu (miðgildi þeirra %): drillan, dagurinn og völlurinn eru eins fyrir alla, svo eftir stendur hans hlutur. Mæling er aðeins dæmd í keyrslu þegar liðsfélagarnir fá minnst ${REAL_PART_PCT}% af leikjastigi sínu af henni (raunverulegur hluti drillunnar). Stuttur í keyrslu = mest ${Math.round(SHORT_RATIO * 100)}% af hlut liðsfélaganna; kemur stuttur út úr tegund = ${MIN_RUNS}+ keyrslur af henni, stuttur í tveimur þriðju þeirra og miðgildið mest ${Math.round(SHORT_RATIO * 100)}%. Tegundir: lítil, miðlungs og stór spil eftir m² á leikmann (Herzig 2026: undir 100, 100–200, yfir 200) og possession-spil. Viðbótin er miðgildi þess sem vantaði, í metrum eða hreyfingum. Þarf ${MIN_TEAMMATES}+ leikmenn með eigið leikjastig í keyrslunni; aðeins eigið leikjastig gildir (nýir leikmenn eru ekki lesnir enn); keyrslur tengdar eftir röð (ágiskun) og markmenn eru ekki með. Aðeins sýnt — aldrei litur dagsins, aldrei breyting á plani; þjálfarinn ræður.`,
    },
  };
}
