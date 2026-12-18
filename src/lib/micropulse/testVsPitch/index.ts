/**
 * Test vs pitch (roadmap 2027 item 7): does the strength show on the pitch? Each player's jump and pull tests are set
 * beside the hardest he has accelerated, braked and run in GPS, both as a place in the squad (top, middle or bottom
 * third). "Strong in the tests, not yet on the pitch" calls for different work than "quick on the pitch, less strength
 * behind it" (Suchomel 2016: strength underlies jumping, sprinting and changing direction).
 *
 * Shown only: never the readiness colour, never a plan change. Rules, not AI. Pure — the loader (loader.ts) reads.
 *
 * MicroPulse's choices (told to the coach in the method text):
 *  - Tests: CMJ peak power per kg (jump) and IMTP peak force per kg (pull), the newest within 12 months.
 *  - Pitch: per GPS measure, the median of the player's 3 best sessions in the last 180 days (one wrong GPS reading
 *    cannot set it), from 5 sessions or more.
 *  - Squad place: a measure is ranked when 6 or more players have it; each side is the mean of its ranks, then placed
 *    in squad thirds. Goalkeepers are left out (a different job on the pitch).
 */

export type Bi = { en: string; is: string };

export type TestKey = "jump_power" | "pull_strength";
export type PitchKey = "top_speed" | "top_accel" | "top_decel";
export type Third = "top" | "middle" | "bottom";
export type TvpGroup = "gym_ahead" | "pitch_ahead" | "both_high" | "both_low" | "in_line";

export const PITCH_WINDOW_DAYS = 180;
export const TEST_MAX_AGE_DAYS = 365;
export const PEAK_TOP_N = 3;
export const MIN_PITCH_SESSIONS = 5;
export const MIN_SQUAD = 6;
/** A test this old or older lowers the confidence. */
const TEST_FRESH_DAYS = 120;
const TEST_STALE_DAYS = 180;
/** A pitch measure from fewer sessions than this lowers the confidence. */
const PITCH_GOOD_SESSIONS = 15;

export const TVP_CITATIONS = ["Suchomel 2016", "Harper & Kiely 2018"] as const;

export const MEASURE: Record<TestKey | PitchKey, { label: Bi; unit: string; digits: number }> = {
  jump_power: { label: { en: "Jump power", is: "Stökkkraftur" }, unit: "W/kg", digits: 1 },
  pull_strength: { label: { en: "Pull strength", is: "Togstyrkur" }, unit: "N/kg", digits: 1 },
  top_speed: { label: { en: "Top speed", is: "Hámarkshraði" }, unit: "km/h", digits: 1 },
  top_accel: { label: { en: "Hardest acceleration", is: "Snarpasta hröðun" }, unit: "m/s²", digits: 2 },
  top_decel: { label: { en: "Hardest braking", is: "Snarpasta hemlun" }, unit: "m/s²", digits: 2 },
};
export const TEST_KEYS: TestKey[] = ["jump_power", "pull_strength"];
export const PITCH_KEYS: PitchKey[] = ["top_speed", "top_accel", "top_decel"];

/** The pairs a coach reads together: what the test holds → where it should show on the pitch. */
export const PAIRS: Array<{ test: TestKey; pitch: PitchKey }> = [
  { test: "jump_power", pitch: "top_accel" },
  { test: "pull_strength", pitch: "top_decel" },
  { test: "jump_power", pitch: "top_speed" },
];

export const THIRD_LABEL: Record<Third, Bi> = {
  top: { en: "top third", is: "efsti þriðjungur" },
  middle: { en: "middle third", is: "miðþriðjungur" },
  bottom: { en: "bottom third", is: "neðsti þriðjungur" },
};

export const GROUP_LABEL: Record<TvpGroup, Bi> = {
  gym_ahead: { en: "Strong in the tests, not yet on the pitch", is: "Sterkur í prófum, sést ekki enn á vellinum" },
  pitch_ahead: { en: "Quick on the pitch, less strength behind it", is: "Snöggur á vellinum, minni styrkur að baki" },
  both_high: { en: "Strong in both", is: "Sterkur í hvoru tveggja" },
  both_low: { en: "Room in both", is: "Rými í hvoru tveggja" },
  in_line: { en: "Tests and pitch agree", is: "Próf og völlur segja það sama" },
};

/** What the group usually calls for. A direction for the coach, never a plan change. */
export const GROUP_FOCUS: Record<TvpGroup, Bi> = {
  gym_ahead: {
    en: "The force is there; the pitch peaks are lower than the tests suggest. Look at exposure first — sprints near top speed, hard starts and hard stops in training — and how he uses it, before adding gym work.",
    is: "Krafturinn er til staðar; toppar á vellinum eru lægri en prófin gefa til kynna. Skoðaðu fyrst álagið á æfingum — spretti nálægt hámarkshraða, snarpar hraðanir og stopp — og hvernig hann nýtir kraftinn, áður en bætt er við í salnum.",
  },
  pitch_ahead: {
    en: "He gets a lot out of the strength he has. The gym is the room to grow: more force usually gives more to use in starts, stops and sprints (Suchomel 2016).",
    is: "Hann nær miklu út úr styrknum sem hann hefur. Salurinn er svigrúmið til að vaxa: meiri kraftur gefur yfirleitt meira að nýta í hröðun, stoppum og sprettum (Suchomel 2016).",
  },
  both_high: {
    en: "Keep it: hold the strength and keep regular near-top-speed and hard-braking exposure.",
    is: "Halda því: viðhalda styrknum og halda reglulegum sprettum nálægt hámarkshraða og snörpum stoppum.",
  },
  both_low: {
    en: "Strength and power first; both the tests and the pitch have room (Suchomel 2016).",
    is: "Styrkur og kraftur fyrst; bæði prófin og völlurinn eiga inni (Suchomel 2016).",
  },
  in_line: {
    en: "The tests and the pitch tell the same story.",
    is: "Prófin og völlurinn segja sömu sögu.",
  },
};

export type TvpPlayerInput = {
  id: string;
  name: string;
  tests: Partial<Record<TestKey, { value: number; date: string }>>;
  pitch: Partial<Record<PitchKey, { value: number; n: number }>>;
};

export type TvpMeasureRead = { value: number; pct: number | null; third: Third | null; date?: string; n?: number };

export type TvpPlayer = {
  id: string;
  name: string;
  measures: Partial<Record<TestKey | PitchKey, TvpMeasureRead>>;
  testScore: number | null;
  pitchScore: number | null;
  /** Each side's place among the squad's players who have it (0 = lowest, 100 = highest): the thirds come from these. */
  testRank: number | null;
  pitchRank: number | null;
  testThird: Third | null;
  pitchThird: Third | null;
  group: TvpGroup | null;
  line: Bi | null;
  /** The nearest step: the weakest measure on the low side and where the squad's middle third starts. */
  step: Bi | null;
  confidence: "good" | "moderate" | "low" | null;
  /** Why the player could not be read, when group is null. */
  missing: Bi | null;
};

export type TvpTeamRead = {
  verdict: Bi;
  facts: Bi[];
  confidence: Bi;
  players: TvpPlayer[];
  counts: Record<TvpGroup, number>;
  read: number;
  method: Bi;
  citations: readonly string[];
};

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;
const fmt = (v: number, d: number, isIs: boolean) => (isIs ? round(v, d).toFixed(d).replace(".", ",") : round(v, d).toFixed(d));
const DAY = 86_400_000;
const ageDays = (date: string, today: string) => Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date.slice(0, 10)}T00:00:00Z`)) / DAY);

/** A pitch peak: the median of the best 3 session values, from 5 sessions or more. */
export function pitchPeak(values: ReadonlyArray<number>): { value: number; n: number } | null {
  const v = values.filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => b - a);
  if (v.length < MIN_PITCH_SESSIONS) return null;
  const top = v.slice(0, PEAK_TOP_N);
  return { value: top[Math.floor(top.length / 2)], n: v.length };
}

/** Mid-rank percentile of v among the squad's values (0 = lowest, 100 = highest). */
export function percentileOf(values: ReadonlyArray<number>, v: number): number {
  if (values.length < 2) return 50;
  const below = values.filter((x) => x < v).length;
  const equal = values.filter((x) => x === v).length;
  return ((below + (equal - 1) / 2) / (values.length - 1)) * 100;
}

export const thirdOf = (pct: number): Third => (pct >= 200 / 3 ? "top" : pct <= 100 / 3 ? "bottom" : "middle");

/** The value at a percentile of the squad's values (linear between neighbours). */
export function valueAt(values: ReadonlyArray<number>, pct: number): number {
  const s = [...values].sort((a, b) => a - b);
  if (!s.length) return NaN;
  const i = (pct / 100) * (s.length - 1);
  const lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}

function groupOf(t: Third, p: Third): TvpGroup {
  if (t === "top" && p === "bottom") return "gym_ahead";
  if (t === "bottom" && p === "top") return "pitch_ahead";
  if (t === "top" && p === "top") return "both_high";
  if (t === "bottom" && p === "bottom") return "both_low";
  return "in_line";
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function buildTestVsPitch(input: ReadonlyArray<TvpPlayerInput>, today: string): TvpTeamRead {
  // Old tests do not count.
  const players = input.map((p) => ({
    ...p,
    tests: Object.fromEntries(Object.entries(p.tests).filter(([, t]) => t && ageDays(t.date, today) <= TEST_MAX_AGE_DAYS)) as TvpPlayerInput["tests"],
  }));
  const squad: Partial<Record<TestKey | PitchKey, number[]>> = {};
  for (const k of [...TEST_KEYS, ...PITCH_KEYS]) {
    const vals = players.flatMap((p) => {
      const m = (k in p.tests ? p.tests[k as TestKey] : p.pitch[k as PitchKey]);
      return m ? [m.value] : [];
    });
    if (vals.length >= MIN_SQUAD) squad[k] = vals;
  }

  // Each side: the mean of its measures' squad ranks (tests need 1 of 2, the pitch 2 of 3).
  const first = players.map((p) => {
    const measures: TvpPlayer["measures"] = {};
    for (const k of TEST_KEYS) {
      const t = p.tests[k];
      if (!t) continue;
      const pct = squad[k] ? percentileOf(squad[k]!, t.value) : null;
      measures[k] = { value: t.value, pct, third: pct == null ? null : thirdOf(pct), date: t.date };
    }
    for (const k of PITCH_KEYS) {
      const m = p.pitch[k];
      if (!m) continue;
      const pct = squad[k] ? percentileOf(squad[k]!, m.value) : null;
      measures[k] = { value: m.value, pct, third: pct == null ? null : thirdOf(pct), n: m.n };
    }
    const tp = TEST_KEYS.map((k) => measures[k]?.pct).filter((x): x is number => x != null);
    const pp = PITCH_KEYS.map((k) => measures[k]?.pct).filter((x): x is number => x != null);
    return { p, measures, testScore: tp.length >= 1 ? mean(tp) : null, pitchScore: pp.length >= 2 ? mean(pp) : null };
  });

  // Then each side's place among the players who have it.
  const testScores = first.flatMap((x) => (x.testScore != null ? [x.testScore] : []));
  const pitchScores = first.flatMap((x) => (x.pitchScore != null ? [x.pitchScore] : []));
  const out: TvpPlayer[] = first.map(({ p, measures, testScore, pitchScore }) => {
    const testRank = testScore != null && testScores.length >= MIN_SQUAD ? percentileOf(testScores, testScore) : null;
    const pitchRank = pitchScore != null && pitchScores.length >= MIN_SQUAD ? percentileOf(pitchScores, pitchScore) : null;
    const testThird = testRank == null ? null : thirdOf(testRank);
    const pitchThird = pitchRank == null ? null : thirdOf(pitchRank);
    const base = {
      id: p.id, name: p.name, measures,
      testScore: testScore == null ? null : round(testScore, 0), pitchScore: pitchScore == null ? null : round(pitchScore, 0),
      testRank: testRank == null ? null : round(testRank, 0), pitchRank: pitchRank == null ? null : round(pitchRank, 0),
      testThird, pitchThird,
    };
    if (!testThird || !pitchThird) {
      const missing: Bi = !testThird
        ? { en: "No jump or pull test in the last 12 months.", is: "Ekkert stökk- eða togpróf síðustu 12 mánuði." }
        : { en: `Fewer than ${MIN_PITCH_SESSIONS} GPS sessions with peaks in the last ${PITCH_WINDOW_DAYS} days.`, is: `Færri en ${MIN_PITCH_SESSIONS} GPS-æfingar með toppgildum síðustu ${PITCH_WINDOW_DAYS} daga.` };
      return { ...base, group: null, line: null, step: null, confidence: null, missing };
    }
    const group = groupOf(testThird, pitchThird);
    const line: Bi = {
      en: `Tests: ${THIRD_LABEL[testThird].en} of the squad · pitch: ${THIRD_LABEL[pitchThird].en}.`,
      is: `Próf: ${THIRD_LABEL[testThird].is} hópsins · völlur: ${THIRD_LABEL[pitchThird].is}.`,
    };
    // The nearest step on the low side: its weakest measure against where the squad's middle third starts.
    let step: Bi | null = null;
    const lowSide: Array<TestKey | PitchKey> | null = group === "gym_ahead" || group === "both_low" ? PITCH_KEYS : group === "pitch_ahead" ? TEST_KEYS : null;
    if (lowSide) {
      const weakest = lowSide.filter((k) => measures[k]?.pct != null).sort((a, b) => measures[a]!.pct! - measures[b]!.pct!)[0];
      if (weakest) {
        const d = MEASURE[weakest];
        const target = valueAt(squad[weakest]!, 100 / 3);
        const now = measures[weakest]!.value;
        if (target > now) {
          step = {
            en: `Nearest step: ${d.label.en.toLowerCase()} ${fmt(now, d.digits, false)} ${d.unit} — the squad's middle third starts at ${fmt(target, d.digits, false)} ${d.unit}.`,
            is: `Næsta skref: ${d.label.is.toLowerCase()} ${fmt(now, d.digits, true)} ${d.unit} — miðþriðjungur hópsins byrjar í ${fmt(target, d.digits, true)} ${d.unit}.`,
          };
        }
      }
    }
    const testAges = TEST_KEYS.flatMap((k) => (measures[k]?.date ? [ageDays(measures[k]!.date!, today)] : []));
    const oldest = Math.max(...testAges);
    const pitchN = PITCH_KEYS.flatMap((k) => (measures[k]?.n != null ? [measures[k]!.n!] : []));
    const fewest = Math.min(...pitchN);
    const confidence = oldest > TEST_STALE_DAYS || testAges.length < 2 || fewest < 10 ? "low"
      : oldest <= TEST_FRESH_DAYS && pitchN.length === 3 && fewest >= PITCH_GOOD_SESSIONS ? "good" : "moderate";
    return { ...base, group, line, step, confidence, missing: null };
  });

  const counts: Record<TvpGroup, number> = { gym_ahead: 0, pitch_ahead: 0, both_high: 0, both_low: 0, in_line: 0 };
  for (const p of out) if (p.group) counts[p.group]++;
  const read = out.filter((p) => p.group).length;
  const names = (g: TvpGroup) => out.filter((p) => p.group === g).map((p) => p.name);
  const list = (xs: string[]) => xs.join(", ");

  const verdict: Bi = !read
    ? { en: "Not enough to compare yet: it needs jump or pull tests and GPS peaks for the same players.", is: "Ekki nóg til samanburðar ennþá: það þarf stökk- eða togpróf og GPS-toppa hjá sömu leikmönnum." }
    : !counts.gym_ahead && !counts.pitch_ahead
      ? { en: `Tests and pitch agree for the squad: no player is in the top third on one side and the bottom third on the other (${read} read).`, is: `Próf og völlur ríma hjá hópnum: enginn leikmaður er í efsta þriðjungi öðrum megin og neðsta hinum megin (${read} lesnir).` }
      : {
        en: `${counts.gym_ahead} player${counts.gym_ahead === 1 ? " is" : "s are"} strong in the tests but not yet on the pitch, and ${counts.pitch_ahead} ${counts.pitch_ahead === 1 ? "is" : "are"} quick on the pitch with less strength behind it (${read} read).`,
        is: `${counts.gym_ahead} ${counts.gym_ahead === 1 ? "leikmaður er sterkur" : "leikmenn eru sterkir"} í prófum en ${counts.gym_ahead === 1 ? "sést" : "sjást"} ekki enn á vellinum, og ${counts.pitch_ahead} ${counts.pitch_ahead === 1 ? "er snöggur" : "eru snöggir"} á vellinum með minni styrk að baki (${read} lesnir).`,
      };
  const facts: Bi[] = [];
  if (counts.gym_ahead) facts.push({ en: `Tests ahead of the pitch: ${list(names("gym_ahead"))} — look at exposure (near top speed, hard starts and stops) before more gym.`, is: `Próf á undan vellinum: ${list(names("gym_ahead"))} — skoðaðu álagið (nálægt hámarkshraða, snarpar hraðanir og stopp) áður en bætt er í salinn.` });
  if (counts.pitch_ahead) facts.push({ en: `Pitch ahead of the tests: ${list(names("pitch_ahead"))} — the gym is their room to grow (Suchomel 2016).`, is: `Völlurinn á undan prófunum: ${list(names("pitch_ahead"))} — salurinn er svigrúmið þeirra (Suchomel 2016).` });
  if (counts.both_low) facts.push({ en: `Room in both: ${list(names("both_low"))} — strength and power first.`, is: `Rými í hvoru tveggja: ${list(names("both_low"))} — styrkur og kraftur fyrst.` });
  if (facts.length < 3 && counts.both_high) facts.push({ en: `Strong in both: ${list(names("both_high"))}.`, is: `Sterkir í hvoru tveggja: ${list(names("both_high"))}.` });

  const notRead = out.length - read;
  const good = out.filter((p) => p.confidence === "good").length;
  const confidence: Bi = !read
    ? { en: "No read yet.", is: "Enginn lestur ennþá." }
    : {
      en: `${good} of ${read} reads are on fresh tests (≤ ${TEST_FRESH_DAYS} days, both) and 15+ GPS sessions.${notRead ? ` ${notRead} player${notRead === 1 ? "" : "s"} not read (no test or too few sessions).` : ""} A place in the squad is a comparison, not a standard.`,
      is: `${good} af ${read} lestrum byggja á nýjum prófum (≤ ${TEST_FRESH_DAYS} dagar, bæði) og 15+ GPS-æfingum.${notRead ? ` ${notRead} ${notRead === 1 ? "leikmaður ekki lesinn" : "leikmenn ekki lesnir"} (ekkert próf eða of fáar æfingar).` : ""} Staða í hópnum er samanburður, ekki viðmið.`,
    };

  return {
    verdict, facts: facts.slice(0, 3), confidence, players: out, counts, read,
    citations: TVP_CITATIONS,
    method: {
      en: `Tests: CMJ peak power per kg (jump) and IMTP peak force per kg (pull), the newest within 12 months. Pitch: for top speed, hardest acceleration and hardest braking, the middle of the player's ${PEAK_TOP_N} best GPS sessions in the last ${PITCH_WINDOW_DAYS} days (from ${MIN_PITCH_SESSIONS} sessions), so one wrong GPS reading cannot set it. Each measure is ranked in the squad (from ${MIN_SQUAD} players), each side is the mean of its ranks, placed in squad thirds. Strong in the tests and bottom third on the pitch = tests ahead; the reverse = pitch ahead. Peaks also follow role and how often a player gets space to run or brake hard, so read it with the coach's eye. Strength underlies jumping, sprinting and changing direction (Suchomel 2016); braking is the high-force action (Harper & Kiely 2018). Goalkeepers are left out. Shown only — never the readiness colour, never a plan change.`,
      is: `Próf: hámarksafl á kg í CMJ (stökk) og hámarkskraftur á kg í IMTP (tog), nýjasta innan 12 mánaða. Völlur: fyrir hámarkshraða, snörpustu hröðun og snörpustu hemlun, miðgildi ${PEAK_TOP_N} bestu GPS-æfinga leikmannsins síðustu ${PITCH_WINDOW_DAYS} daga (frá ${MIN_PITCH_SESSIONS} æfingum), svo ein röng GPS-mæling getur ekki ráðið. Hver mæling er röðuð í hópnum (frá ${MIN_SQUAD} leikmönnum), hvor hlið er meðaltal raðanna og sett í þriðjunga hópsins. Sterkur í prófum og neðsti þriðjungur á vellinum = prófin á undan; öfugt = völlurinn á undan. Toppar ráðast líka af hlutverki og því hve oft leikmaður fær svæði til að hlaupa eða stoppa snöggt, svo lestu þetta með auga þjálfarans. Styrkur liggur að baki stökki, sprettum og stefnubreytingum (Suchomel 2016); hemlun er átakið með mestan kraft (Harper & Kiely 2018). Markmenn eru ekki með. Aðeins sýnt — aldrei litur dagsins, aldrei breyting á plani.`,
    },
  };
}
