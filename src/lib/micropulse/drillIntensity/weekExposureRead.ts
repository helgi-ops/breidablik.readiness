/**
 * The training week against the match, as the week view shows it (2026-12-18). Builds on the pure engine
 * weekExposure.ts and never changes it: the week's read, the per-player table order and — while the week is still
 * running and its match is not played yet — a "so far" read.
 *
 * Why a separate "so far" read: before the match nobody has match minutes, so the engine would hold every player to
 * the non-starter bar (1.0 match). Mid-week the question is different — "who is still under half a match of running,
 * with the locomotive day still to come?" — so the so-far read uses the starter line (RUN_SHORT_EQ, 0.5) for everyone
 * and says how many days are left before the match. The full-week verdict comes once the match is played.
 *
 * Shown, never the readiness colour, the load target or the daily decision. Rules, not AI. Pure.
 */
import { RUN_SHORT_EQ, STARTER_MINUTES, type Bi, type PlayerWeekExposure, type TeamWeekExposure } from "./weekExposure";
import type { MovementKind } from "./movement";

export type WeekExposureRead = {
  weekStart: string;
  team: TeamWeekExposure;
  /** The week is the current one and its match (if any) is still to come. */
  soFar: { through: string; nextMatch: string | null; daysLeft: number | null; verdict: Bi; facts: Bi[]; under: string[] } | null;
  /** Player name by id, for the details table (the team's own players). */
  names: Record<string, string>;
  /** The movement count the week is read in (movement.ts): IMA on Pro units, GPS efforts on Core / Lite. */
  movement?: MovementKind | null;
};

const DAY = 86_400_000;
const wd = (date: string, lang: "en" | "is") => {
  const d = new Date(`${date}T00:00:00Z`);
  const names = lang === "is" ? ["sun.", "mán.", "þri.", "mið.", "fim.", "fös.", "lau."] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return `${names[d.getUTCDay()]} ${d.getUTCDate()}.${d.getUTCMonth() + 1}`;
};
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * The read while the week is running: who is under half a match of high-speed running so far, with the days left
 * before the match, counted from `today` (today included: its session comes in with the night's sync). `hsr90` = each
 * player's match high-speed running per 90 (for the metres still missing).
 */
export function soFarRead(team: TeamWeekExposure, a: { through: string; today: string; nextMatch: string | null; hsr90: ReadonlyMap<string, number | null> }): NonNullable<WeekExposureRead["soFar"]> {
  const judged = team.players.filter((p) => p.status !== "not_judged" && p.run.training != null);
  const under = judged.filter((p) => (p.run.training as number) < RUN_SHORT_EQ);
  const daysLeft = a.nextMatch ? Math.max(0, Math.round((Date.parse(`${a.nextMatch}T00:00:00Z`) - Date.parse(`${a.today}T00:00:00Z`)) / DAY)) : null;
  const left: Bi = a.nextMatch
    ? { en: ` — ${daysLeft} day${daysLeft === 1 ? "" : "s"} left before the match (${wd(a.nextMatch, "en")})`, is: ` — ${daysLeft} ${daysLeft === 1 ? "dagur" : "dagar"} eftir fram að leik (${wd(a.nextMatch, "is")})` }
    : { en: "", is: "" };

  let verdict: Bi;
  if (!judged.length) verdict = { en: "Too early to read the week: fewer than 2 sessions with GPS so far.", is: "Of snemmt að lesa vikuna: færri en 2 æfingar með GPS hingað til." };
  else if (!under.length) verdict = { en: `So far this week, training has given every player read at least half a match of high-speed running${left.en}.`, is: `Hingað til í vikunni hafa æfingar gefið öllum sem eru lesnir að minnsta kosti hálfan leik af háhraðahlaupum${left.is}.` };
  else verdict = { en: `So far this week: ${under.length} of ${judged.length} players under half a match of high-speed running${left.en}.`, is: `Hingað til í vikunni: ${under.length} af ${judged.length} leikmönnum undir hálfum leik af háhraðahlaupum${left.is}.` };

  const facts: Bi[] = [];
  const mRun = median(judged.map((p) => p.run.training as number));
  const mMove = median(judged.map((p) => p.move.training).filter((x): x is number => x != null));
  const f = (x: number | null, is: boolean) => (x == null ? "–" : is ? x.toFixed(1).replace(".", ",") : x.toFixed(1));
  if (mRun != null) facts.push({ en: `Training so far (to ${wd(a.through, "en")}): ${f(mRun, false)} matches of high-speed running · ${f(mMove, false)} of hard movements (median player).`, is: `Æfingar hingað til (til ${wd(a.through, "is")}): ${f(mRun, true)} leikir af háhraðahlaupum · ${f(mMove, true)} af hörðum hreyfingum (miðgildi).` });
  if (under.length) {
    const need = under.map((p) => { const h = a.hsr90.get(p.player_id); return h ? Math.max(0, RUN_SHORT_EQ * h - (p.run.training as number) * h) : null; }).filter((x): x is number => x != null);
    // From the rounded match-equivalents, so to the nearest 10 m.
    const mm = median(need);
    const m = mm == null ? null : Math.round(mm / 10) * 10;
    facts.push(a.nextMatch && daysLeft != null && daysLeft >= 3
      ? { en: `A locomotive drill on MD-3/MD-2 (a large-sided game or tempo runs) is the place to add it${m != null ? `: about ${Math.round(m)} m more high-speed running each` : ""}. Players who will not start may need a top-up after the match.`, is: `Hlaupadrill á MD-3/MD-2 (stór leikur eða tempóhlaup) er staðurinn til að bæta því við${m != null ? `: um ${Math.round(m)} m meira af háhraðahlaupum á mann` : ""}. Þeir sem byrja ekki leikinn gætu þurft uppbót eftir leik.` }
      : { en: `About ${m != null ? m : "–"} m more high-speed running each would bring them to half a match; for players who will not start, a top-up after the match.`, is: `Um ${m != null ? m : "–"} m meira af háhraðahlaupum á mann myndi koma þeim upp í hálfan leik; hjá þeim sem byrja ekki leikinn, uppbót eftir leik.` });
  }
  facts.push({ en: "Before the match the line is half a match for everyone; after it, a player who played under 45 minutes needs a full match from training.", is: "Fyrir leik er línan hálfur leikur fyrir alla; eftir leik þarf sá sem spilaði undir 45 mínútur heilan leik af æfingum." });
  return { through: a.through, nextMatch: a.nextMatch, daysLeft, verdict, facts, under: under.map((p) => p.player_id) };
}

/** The details table order: players who did not play the match first, then the least running first. */
export function exposureOrder(players: PlayerWeekExposure[]): PlayerWeekExposure[] {
  const rank = (p: PlayerWeekExposure) => (p.status === "not_judged" ? 2 : p.matchMinutes < STARTER_MINUTES ? 0 : 1);
  return [...players].sort((a, b) => rank(a) - rank(b) || (a.run.training ?? 99) - (b.run.training ?? 99));
}

/** Week starts to show, newest first: every week with drills or a training week read. */
export function weekStarts(drillWeeks: ReadonlyArray<{ weekStart: string }>, exposure: ReadonlyArray<WeekExposureRead>): string[] {
  return [...new Set([...drillWeeks.map((w) => w.weekStart), ...exposure.map((e) => e.weekStart)])].sort((a, b) => b.localeCompare(a));
}

/** How the week is read (screen + PDF). */
export const EXPOSURE_METHOD: Bi = {
  en: "Running = high-speed running (speed bands 5 + 6) in the week's training, divided by the player's own high-speed running per 90 minutes of match. Movement = hard accelerations, braking and turns (IMA, medium and high) the same way. The match is kept apart (\u201cfrom the match\u201d). A day counts as his match when he played in it; a top-up on match day for a player who did not play counts as training. Short on running = under half a match from training, or under a full match for a player who played under 45 minutes. Read for players with 2+ training sessions in the week and 3+ matches of 45+ minutes in the year before. Goalkeepers (position GK) are left out: their match running is a different job. The lines are MicroPulse's, not from a study. Match running follows tactics, so here it is only the yardstick, never a fitness read. Never the readiness colour.",
  is: "Hlaup = háhraðahlaup (hraðabönd 5 + 6) á æfingum vikunnar, deilt með háhraðahlaupum leikmannsins sjálfs á hverjar 90 mínútur í leik. Hreyfingar = harðar hraðaaukningar, hemlanir og snúningar (IMA, miðlungs og hátt) á sama hátt. Leikurinn er talinn sér („úr leiknum“). Dagur telst leikur hans þegar hann spilaði; uppbót á leikdegi hjá þeim sem spilaði ekki telst æfing. Vantar hlaup = undir hálfum leik af æfingum, eða undir heilum leik hjá þeim sem spilaði undir 45 mínútur. Lesið hjá leikmönnum með 2+ æfingar í vikunni og 3+ leiki með 45+ mínútum árið á undan. Markmenn (staða GK) eru ekki taldir með: hlaup þeirra í leik eru annað starf. Línurnar eru MicroPulse, ekki úr rannsókn. Hlaup í leik fylgja leikskipulagi, svo hér eru þau aðeins mælikvarði, aldrei mat á formi. Aldrei readiness-liturinn.",
};

/** A player's line in the table: the full-week status, or the so-far one while the match is still to come. */
export function exposureStatus(p: PlayerWeekExposure, soFar: WeekExposureRead["soFar"]): { text: Bi; flag: boolean } {
  if (p.status === "not_judged") return { text: { en: "not read", is: "ekki lesinn" }, flag: false };
  if (soFar) return soFar.under.includes(p.player_id)
    ? { text: { en: "under half a match so far", is: "undir hálfum leik hingað til" }, flag: true }
    : { text: { en: "half a match or more so far", is: "hálfur leikur eða meira hingað til" }, flag: false };
  return p.status === "short_on_running" ? { text: { en: "short on running", is: "vantar hlaup" }, flag: true } : { text: { en: "enough running", is: "nóg hlaup" }, flag: false };
}
