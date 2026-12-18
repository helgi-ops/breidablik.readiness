/**
 * The week against the match, in match-equivalents (2026-12-18, Helgi: "þú gerir það sem er best fyrir kerfið").
 *
 * The drill types (stimulus.ts) say what each drill gave; this says what the whole TRAINING week added up to, per
 * player, in the two currencies the drill types are built on — his own match level:
 *   - running  = high-speed running (speed bands 5 + 6, m) in the week's training ÷ his match high-speed running per 90
 *   - movement = hard movements (IMA accel + braking + change of direction, medium + high bands) ÷ his match's per 90
 * Matches are kept apart (shown as "+ N from the match"), so the read is about what TRAINING gives — the part the coach
 * plans. Bok et al. 2026: a match's running follows tactics, so it is never a fitness read; here it is only the yardstick.
 *
 * Why: Breiðablik 2026 in-season, training gave 1.1–2.9 matches of hard movements a week but only 0.2–0.9 matches of
 * high-speed running (MicroPulse analysis 2026-12-18): the mechanical day works; the running day often did not. Low
 * high-speed exposure went with more injuries in one squad (Malone 2018), so a week short on running is worth a look —
 * mainly for players who did not play the match.
 *
 * Lines (MicroPulse's, not from a study): running under 0.5 match in training = "short on running"; for a player with
 * under 45 match minutes that week the bar is 1.0 (he did not get the match's dose). Movement is shown, not judged —
 * it was never short in the data. Rules, not AI. Descriptive: never the readiness colour. Pure; the loader reads.
 */

export type Bi = { en: string; is: string };

export type ExposureDay = {
  player_id: string;
  date: string; // YYYY-MM-DD, one row per player-day (caller dedupes sources)
  isMatch: boolean;
  /** Minutes played when isMatch (null otherwise). */
  matchMinutes?: number | null;
  hsr: number | null; // m in speed bands 5 + 6
  hardIma: number | null; // count, medium + high bands (hardIma.ts)
};

/** His match level per 90 min (ownMatchRate × 90). */
export type MatchPer90 = { hsr90: number | null; ima90: number | null; matches: number };

export const RUN_SHORT_EQ = 0.5;
export const RUN_SHORT_EQ_NON_STARTER = 1.0;
export const STARTER_MINUTES = 45;
/** Training sessions in the week before a player is judged (fewer = he was away / injured). */
export const MIN_SESSIONS = 2;

export type PlayerWeekExposure = {
  player_id: string;
  sessions: number;
  matchMinutes: number;
  run: { training: number | null; match: number | null };
  move: { training: number | null; match: number | null };
  /** running ÷ movement in training (1 = both the same share of a match). */
  runVsMove: number | null;
  status: "short_on_running" | "ok" | "not_judged";
  /** For a short player: high-speed metres that would bring training running to the bar. */
  missingHsrM: number | null;
};

export type TeamWeekExposure = {
  weekStart: string;
  players: PlayerWeekExposure[];
  medianRun: number | null;
  medianMove: number | null;
  shortCount: number;
  judgedCount: number;
  verdict: Bi;
  facts: Bi[];
  counterfactual: Bi | null;
  confidence: Bi;
};

export const WEEK_EXPOSURE_CITATIONS = ["Malone 2018 (high-speed running exposure)", "Bok et al. 2026 (match running is context, not fitness)"];

const r2 = (x: number) => Math.round(x * 100) / 100;
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const fmt = (x: number | null, is: boolean) => (x == null ? "–" : is ? x.toFixed(1).replace(".", ",") : x.toFixed(1));

export function playerWeekExposure(days: ExposureDay[], rate: MatchPer90 | null | undefined, playerId: string): PlayerWeekExposure {
  const own = days.filter((d) => d.player_id === playerId);
  const train = own.filter((d) => !d.isMatch && ((d.hsr ?? 0) > 0 || (d.hardIma ?? 0) > 0));
  const matches = own.filter((d) => d.isMatch);
  const matchMinutes = matches.reduce((a, d) => a + (d.matchMinutes ?? 0), 0);
  const sum = (xs: ExposureDay[], k: "hsr" | "hardIma") => xs.reduce((a, d) => a + (d[k] ?? 0), 0);
  const eq = (v: number, per90: number | null | undefined) => (per90 && per90 > 0 ? r2(v / per90) : null);

  const hsr90 = rate?.hsr90 ?? null;
  const ima90 = rate?.ima90 ?? null;
  const runT = eq(sum(train, "hsr"), hsr90);
  const moveT = eq(sum(train, "hardIma"), ima90);
  const out: PlayerWeekExposure = {
    player_id: playerId,
    sessions: train.length,
    matchMinutes,
    run: { training: runT, match: matches.length ? eq(sum(matches, "hsr"), hsr90) : null },
    move: { training: moveT, match: matches.length ? eq(sum(matches, "hardIma"), ima90) : null },
    runVsMove: runT != null && moveT != null && moveT > 0 ? r2(runT / moveT) : null,
    status: "not_judged",
    missingHsrM: null,
  };
  if (!rate || rate.matches < 3 || runT == null || train.length < MIN_SESSIONS) return out;
  const bar = matchMinutes >= STARTER_MINUTES ? RUN_SHORT_EQ : RUN_SHORT_EQ_NON_STARTER;
  if (runT < bar) {
    out.status = "short_on_running";
    out.missingHsrM = hsr90 != null ? Math.max(0, Math.round(bar * hsr90 - sum(train, "hsr"))) : null;
  } else out.status = "ok";
  return out;
}

export function teamWeekExposure(weekStart: string, days: ExposureDay[], rates: Map<string, MatchPer90>): TeamWeekExposure {
  const ids = [...new Set(days.map((d) => d.player_id))];
  const players = ids.map((id) => playerWeekExposure(days, rates.get(id), id));
  const judged = players.filter((p) => p.status !== "not_judged");
  const short = judged.filter((p) => p.status === "short_on_running");
  const medianRun = median(judged.map((p) => p.run.training!).filter((x) => x != null));
  const medianMove = median(judged.map((p) => p.move.training).filter((x): x is number => x != null));
  const nonStartersShort = short.filter((p) => p.matchMinutes < STARTER_MINUTES).length;

  let verdict: Bi;
  if (!judged.length) verdict = { en: "Not enough sessions or match history to read this week yet.", is: "Ekki nóg af æfingum eða leikjasögu til að lesa vikuna ennþá." };
  else if (short.length === 0) verdict = { en: "Training gave match-level running and movement this week.", is: "Æfingar vikunnar gáfu hlaup og hreyfingar á við leik." };
  else if (short.length >= judged.length / 2) verdict = { en: `The week is short on running: ${short.length} of ${judged.length} players got under half a match of high-speed running in training.`, is: `Vikuna vantar hlaup: ${short.length} af ${judged.length} leikmönnum fengu minna en hálfan leik af háhraðahlaupum á æfingum.` };
  else verdict = { en: `${short.length} player${short.length === 1 ? "" : "s"} short on running this week${nonStartersShort ? ` (${nonStartersShort} who did not play the match)` : ""}.`, is: `${short.length} ${short.length === 1 ? "leikmaður fékk" : "leikmenn fengu"} of lítil hlaup í vikunni${nonStartersShort ? ` (${nonStartersShort} sem spiluðu ekki leikinn)` : ""}.` };

  const facts: Bi[] = [];
  if (medianRun != null && medianMove != null) {
    facts.push({ en: `Training gave ${fmt(medianRun, false)} matches of high-speed running and ${fmt(medianMove, false)} matches of hard movements (median player).`, is: `Æfingar gáfu ${fmt(medianRun, true)} leiki af háhraðahlaupum og ${fmt(medianMove, true)} leiki af hörðum hreyfingum (miðgildi).` });
    if (medianMove > 0 && medianRun / medianMove < 0.5) facts.push({ en: "Movement is covered; running is the gap — the locomotive day did not give match-level running.", is: "Hreyfingarnar eru dekkaðar; hlaupin vantar — hlaupadagurinn gaf ekki hlaup á við leik." });
  }
  facts.push({ en: `${judged.length} players read (2+ sessions and 3+ matches of 45+ min).`, is: `${judged.length} leikmenn lesnir (2+ æfingar og 3+ leikir 45+ mín).` });

  const need = short.map((p) => p.missingHsrM).filter((x): x is number => x != null);
  const counterfactual = need.length
    ? { en: `About ${Math.round(median(need)!)} m more high-speed running each (e.g. a large-sided game or tempo runs) would bring the short players to the line.`, is: `Um ${Math.round(median(need)!)} m meira af háhraðahlaupum á mann (t.d. stór leikur eða tempóhlaup) myndi koma þeim sem vantar upp að línunni.` }
    : null;

  const confidence: Bi = judged.length >= 12
    ? { en: "Confidence: good — most of the squad read against their own matches.", is: "Öryggi: gott — flestir lesnir á móti eigin leikjum." }
    : { en: `Confidence: limited — ${judged.length} players with enough data.`, is: `Öryggi: takmarkað — ${judged.length} leikmenn með nóg gögn.` };

  return { weekStart, players, medianRun, medianMove, shortCount: short.length, judgedCount: judged.length, verdict, facts, counterfactual, confidence };
}
