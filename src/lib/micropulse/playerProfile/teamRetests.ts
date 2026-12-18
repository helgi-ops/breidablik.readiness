/**
 * Retests (coach, 2026-12-07): after a player takes a test again, are they better, the same or worse than their last test?
 * Pure and client-safe. Rules only, no AI.
 *
 * One rule for both sides: `compareWithLast` from My profile. A change counts as better / worse only when it is bigger
 * than the test's "real change" mark (timing gates: under 3% between tests, Altmann 2019; jump height, quickness and
 * power per kg: Carroll 2019; groin squeeze: Ryan 2019; pull / Nordic / endurance: MicroPulse's own marks, said as
 * such). Inside the mark = the same. Every test on the page has a mark since 2026-12-08; a future test without one
 * shows the difference without calling it better or worse (coach's call, 2026-12-07).
 *
 * The layered read: (0) one sentence — how many retests in the window, how many better / same / worse → (1) who got
 * worse, who got better, how "the same" is decided → (2) one table per test: latest vs previous, change, days between.
 * Never the readiness colour, never a team ranking: each player is compared only with their own last test.
 */
import { dsiShortNames } from "@/lib/micropulse/strengthProgramming/dsiText";
import { FITNESS_TESTS, isFitnessTestType } from "@/lib/micropulse/load/fitnessTests";
import { compareWithLast, defaultFormat, noiseMark, type ProfileMetricInput, type RetestStatus } from "./buildPlayerProfile";
import { TEST_COPY } from "./testCopy";

export type RetestLang = "EN" | "IS";

export type RetestPlayerInput = { id: string; name: string; metrics: ProfileMetricInput[] };

export type RetestRow = {
  playerId: string;
  name: string;
  status: RetestStatus;
  latest: { date: string; value: string };
  previous: { date: string; value: string } | null;
  /** "2.1 cm higher" / "0.04 s faster"; null on a first test. */
  change: string | null;
  /** "+4%"-style share of the previous value; null on a first test. */
  pct: string | null;
  days: number | null;
};

export type RetestTest = {
  key: string;
  name: string;
  /** How "the same" is decided for this test, with who set the mark. */
  markLine: string;
  latestDate: string;
  rows: RetestRow[];
  counts: Record<RetestStatus, number>;
};

export type TeamRetests = {
  windowDays: number;
  verdict: string;
  facts: string[];
  tests: RetestTest[];
  /** Players with no test in the window. */
  notTested: number;
};

export const RETEST_WINDOWS = [30, 90, 365] as const;

const STATUS_ORDER: RetestStatus[] = ["worse", "likely_worse", "better", "likely_better", "same", "changed", "first"];

export { RETEST_LABEL } from "./retestLabel";

/** Icelandic test names for the coach (the player's My profile is English only). */
const NAME_IS: Record<string, string> = {
  sprint_10m: "10 m sprettur",
  sprint_30m: "30 m sprettur",
  sprint_10_30m: "10–30 m (sama 30 m hlaup)",
  sprint_max: "Hámarkshraðapróf",
  cmj_height: "Stökkhæð (CMJ)",
  cmj_rsi: "Stökksnerpa (RSI)",
  cmj_power: "Stökkafl á kg (CMJ)",
  imtp: "Togstyrkur (IMTP)",
  nordic: "Aftanlærisstyrkur (Nordic)",
  groin: "Nárastyrkur (ForceFrame)",
  cod_505_left: "505 snúningur, vinstri fótur",
  cod_505_right: "505 snúningur, hægri fótur",
};
const NAME_EN: Record<string, string> = {
  cmj_height: "Jump height (CMJ)",
  cmj_rsi: "Jump quickness (RSI)",
  cmj_power: "Jump power per kg (CMJ)",
  imtp: "Pull strength (IMTP)",
  nordic: "Hamstring strength (Nordic)",
  groin: "Groin squeeze (ForceFrame)",
  sprint_10_30m: "10–30 m (same 30 m run)",
};

function testName(m: ProfileMetricInput, lang: RetestLang): string {
  if (lang === "IS") {
    if (NAME_IS[m.key]) return NAME_IS[m.key];
    if (isFitnessTestType(m.key)) return FITNESS_TESTS[m.key].label.is;
  }
  return NAME_EN[m.key] ?? m.name ?? TEST_COPY[m.copyKey]?.name ?? m.key;
}

/** Decimal comma in Icelandic, only between digits (keeps "4:10" and units intact). */
const localNum = (s: string, lang: RetestLang) => (lang === "IS" ? s.replace(/(\d)\.(\d)/g, "$1,$2") : s);

function changeWords(diff: number, m: ProfileMetricInput, lang: RetestLang): string {
  const abs = localNum(defaultFormat(m)(Math.abs(diff)), lang);
  const IS = lang === "IS";
  if (m.unit === "s") return `${abs} ${diff < 0 ? (IS ? "hraðari" : "faster") : (IS ? "hægari" : "slower")}`;
  if (m.lowerIsBetter) return `${abs} ${diff < 0 ? (IS ? "betra" : "better") : (IS ? "verra" : "worse")}`;
  return `${abs} ${diff > 0 ? (IS ? "hærra" : "higher") : (IS ? "lægra" : "lower")}`;
}

function markLine(m: ProfileMetricInput, lang: RetestLang): string {
  const IS = lang === "IS";
  if (m.noiseMetric) {
    const mk = noiseMark(m.noiseMetric, m.pairs);
    const te = localNum(String(Math.round((mk.pct / 2) * 10) / 10), lang);
    const real = localNum(String(mk.pct), lang);
    return IS
      ? `Lesið á móti eðlilegri sveiflu prófsins (±${te}%): ${real}% eða meira = raunveruleg breyting, ${te}% = líkleg, minna = innan sveiflu (Hopkins 2000).`
      : `Read against the test's normal noise (±${te}%): ${real}% or more = a real change, ${te}% = likely, less = within noise (Hopkins 2000).`;
  }
  const mk = m.change;
  if (!mk) {
    return IS
      ? "Ekkert viðmið til um hvað er raunveruleg breyting í þessu prófi: munurinn er sýndur en ekki dæmdur betri eða verri."
      : "No mark exists for a real change in this test: the difference is shown, not called better or worse.";
  }
  const pct = localNum(String(mk.pct), lang);
  const abs = mk.abs != null ? localNum(defaultFormat(m)(mk.abs), lang) : null;
  const size = abs ? (IS ? `um meira en ${abs} og ${pct}%` : `more than ${abs} and ${pct}%`) : (IS ? `um meira en ${pct}%` : `more than ${pct}%`);
  const who = !mk.by || mk.by === "MicroPulse"
    ? (IS ? "viðmið MicroPulse, ekki birt rannsókn" : "MicroPulse's mark, not a published one")
    : mk.by;
  return IS
    ? `Betri eða verri = breyting ${size} frá síðasta prófi (${who}). Minna en það = eins.`
    : `Better or worse = a change of ${size} since the last test (${who}). Less than that = the same.`;
}

/** "2 real improvement, 1 within noise, 1 real drop": the real bands and noise always, the likely bands only when any. */
export function countWords(n: (s: RetestStatus) => number, lang: RetestLang): string {
  const IS = lang === "IS";
  const parts: Array<[RetestStatus, string, string, boolean]> = [
    ["better", "real improvement", "raunveruleg framför", true],
    ["likely_better", "likely better", "líklega betra", false],
    ["same", "within noise", "innan sveiflu", true],
    ["likely_worse", "likely worse", "líklega lakara", false],
    ["worse", "real drop", "raunveruleg lækkun", true],
  ];
  return parts.filter(([s, , , always]) => always || n(s) > 0).map(([s, en, is]) => `${n(s)} ${IS ? is : en}`).join(", ");
}

/** End a sentence once: "Anton E." already ends with a dot. */
const endDot = (x: string) => (x.endsWith(".") ? x : `${x}.`);

const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** "Jump height (CMJ): Anton E., Aron; 10 m sprint: Viktor" — grouped by test, at most `max` names in all. */
function nameList(items: Array<{ name: string; test: string }>, lang: RetestLang, max = 8): string {
  const byTest = new Map<string, string[]>();
  for (const i of items.slice(0, max)) byTest.set(i.test, [...(byTest.get(i.test) ?? []), i.name]);
  const more = items.length - Math.min(items.length, max);
  return [...byTest].map(([test, names]) => `${test}: ${names.join(", ")}`).join("; ")
    + (more > 0 ? (lang === "IS" ? ` og ${more} í viðbót` : ` and ${more} more`) : "");
}

/** The whole page from every player's tests. `windowDays`: only tests whose latest result falls in the window. */
export function buildTeamRetests(players: RetestPlayerInput[], todayIso: string, lang: RetestLang, windowDays = 30): TeamRetests {
  const IS = lang === "IS";
  const from = addDays(todayIso, -windowDays);
  const short = dsiShortNames(players.map((p) => ({ playerId: p.id, name: p.name })));

  const byTest = new Map<string, { m: ProfileMetricInput; rows: RetestRow[] }>();
  const tested = new Set<string>();
  for (const p of players) {
    for (const m of p.metrics) {
      const r = compareWithLast(m);
      if (!r || r.latest.date < from || r.latest.date > todayIso) continue;
      tested.add(p.id);
      const fmt = (v: number) => localNum(defaultFormat(m)(v), lang);
      const entry = byTest.get(m.key) ?? { m, rows: [] };
      entry.rows.push({
        playerId: p.id,
        name: short.get(p.id) ?? p.name,
        status: r.status,
        latest: { date: r.latest.date, value: fmt(r.latest.value) },
        previous: r.previous ? { date: r.previous.date, value: fmt(r.previous.value) } : null,
        change: r.diff == null ? null : r.diff === 0 ? (IS ? "óbreytt" : "no change") : changeWords(r.diff, m, lang),
        pct: r.pct == null || r.diff == null ? null : `${r.diff > 0 ? "+" : r.diff < 0 ? "−" : ""}${localNum(r.pct.toFixed(1), lang)}%`,
        days: r.days,
      });
      byTest.set(m.key, entry);
    }
  }

  const tests: RetestTest[] = [...byTest.values()].map(({ m, rows }) => {
    const counts = { better: 0, likely_better: 0, same: 0, likely_worse: 0, worse: 0, changed: 0, first: 0 } as Record<RetestStatus, number>;
    for (const r of rows) counts[r.status] += 1;
    rows.sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.name.localeCompare(b.name));
    return {
      key: m.key,
      name: testName(m, lang),
      markLine: markLine(m, lang),
      latestDate: rows.reduce((d, r) => (r.latest.date > d ? r.latest.date : d), ""),
      rows,
      counts,
    };
  }).sort((a, b) => b.latestDate.localeCompare(a.latestDate) || a.name.localeCompare(b.name));

  const all = tests.flatMap((t) => t.rows.map((r) => ({ ...r, test: t.name })));
  const n = (st: RetestStatus) => all.filter((r) => r.status === st).length;
  // Judged = a retest on a test with a mark. "Changed" (no mark) is shown per test but kept out of the headline count.
  const judged = all.filter((r) => r.status !== "changed" && r.status !== "first");
  const judgedPlayers = new Set(judged.map((r) => r.playerId)).size;
  const changed = n("changed");
  const noMarkTests = tests.filter((t) => t.counts.changed > 0).map((t) => t.name);
  const windowWords = IS ? `síðustu ${windowDays} daga` : `in the last ${windowDays} days`;

  let verdict: string;
  if (judged.length) {
    verdict = IS
      ? `${judged.length} endurpróf ${windowWords} (${judgedPlayers} leikmenn): ${countWords(n, lang)}.`
      : `${judged.length} retest${judged.length === 1 ? "" : "s"} ${windowWords} (${judgedPlayers} player${judgedPlayers === 1 ? "" : "s"}): ${countWords(n, lang)}.`;
  } else if (changed) {
    verdict = IS
      ? `${changed} endurpróf ${windowWords}, öll í prófum án viðmiðs: munurinn er sýndur en ekki dæmdur.`
      : `${changed} retest${changed === 1 ? "" : "s"} ${windowWords}, all on tests with no mark: the difference is shown, not judged.`;
  } else if (all.length) {
    verdict = IS
      ? `Engin endurpróf ${windowWords}: ${all.length} fyrstu próf, samanburður kemur með næsta prófi.`
      : `No retests ${windowWords}: ${all.length} first test${all.length === 1 ? "" : "s"}, the comparison comes with the next test.`;
  } else {
    verdict = IS ? `Engin próf ${windowWords}.` : `No tests ${windowWords}.`;
  }

  const facts: string[] = [];
  const worse = all.filter((r) => r.status === "worse");
  const better = all.filter((r) => r.status === "better");
  if (worse.length) {
    facts.push(IS
      ? `Raunveruleg lækkun: ${endDot(nameList(worse, lang))} Getur verið þreyta, minni þjálfun eða mæliskekkja: endurtakið prófið áður en dregin er ályktun.`
      : `Real drop: ${endDot(nameList(worse, lang))} It can be fatigue, less training or test noise: retest before drawing a conclusion.`);
  }
  if (better.length) facts.push(`${IS ? "Raunveruleg framför" : "Real improvement"}: ${endDot(nameList(better, lang))}`);
  if (judged.length || changed) {
    const how = IS
      ? "Hver leikmaður er borinn saman við sitt síðasta próf, aldrei við liðsfélaga. „Innan sveiflu“ = breytingin er innan venjulegs munar milli tveggja prófa; hvert próf segir hvaðan viðmiðið kemur."
      : "Each player is compared with their own last test, never with teammates. \"Within noise\" = the change is inside the usual difference between two tests; each test says where its mark comes from.";
    const rest = changed && judged.length
      ? IS
        ? ` ${changed} ${changed === 1 ? "breyting" : "breytingar"} í prófum án viðmiðs (${noMarkTests.join(", ")}) ${changed === 1 ? "er sýnd en ekki talin" : "eru sýndar en ekki taldar"}.`
        : ` ${changed} difference${changed === 1 ? "" : "s"} on tests with no mark (${noMarkTests.join(", ")}) ${changed === 1 ? "is" : "are"} shown but not counted.`
      : "";
    facts.push(how + rest);
  }

  return { windowDays, verdict, facts: facts.slice(0, 3), tests, notTested: players.length - tested.size };
}
