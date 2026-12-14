/**
 * What kind of game a fixture is, for season planning. Pure; safe in client components.
 *
 *  - friendly            → a training game; never starts the season.
 *  - preseason_cup       → a real competitive game played in the PRE-SEASON (Lengjubikarinn / League Cup,
 *                          Fótbolti.net mótið, Reykjavíkurmótið…). It is a match day (taper, MD±) but it does
 *                          NOT end the pre-season — the first LEAGUE game does (Helgi, 2026-12-11).
 *  - league              → league / main cup; the first one ends the pre-season.
 *
 * The friendly flag (`match_schedule.is_friendly`) is authoritative for friendlies; the pre-season cup is
 * read from the `competition` label, which is how the fixture list and KSÍ imports already store it.
 */

export type FixtureLike = { date?: string; competition?: string | null; isFriendly?: boolean | null };
export type FixtureKind = "friendly" | "preseason_cup" | "league";

const FRIENDLY_RE = /friendl|æfinga|undirb|pre.?season|vin[aá]tt|test|trial/i;
/** Pre-season competitions. Icelandic ones by name, plus generic "league cup" / "pre-season cup". */
const PRESEASON_CUP_RE = /lengjubikar|deildabikar|league\s*cup|pre.?season\s*cup|undirb[uú]nings\s*m[oó]t|f[oó]tbolti\.?net|reykjav[ií]kurm[oó]t|faxafl[oó]am[oó]t/i;

/** The label the Macro tab writes for a pre-season cup game. */
export const PRESEASON_CUP_LABEL = "Lengjubikarinn";

export const isFriendlyLabel = (competition?: string | null): boolean => !!competition && FRIENDLY_RE.test(competition);
export const isPreseasonCupLabel = (competition?: string | null): boolean => !!competition && PRESEASON_CUP_RE.test(competition);

/** Friendly: the explicit flag wins when set; otherwise the label (older imports). A pre-season cup label is
 *  never read as a friendly (it matches "pre-season", but it is a competitive game). */
export const fixtureIsFriendly = (f: FixtureLike): boolean =>
  f.isFriendly == null ? isFriendlyLabel(f.competition) && !isPreseasonCupLabel(f.competition) : f.isFriendly === true;

export function fixtureKind(f: FixtureLike): FixtureKind {
  if (fixtureIsFriendly(f)) return "friendly";
  if (isPreseasonCupLabel(f.competition)) return "preseason_cup";
  return "league";
}

/** Whether this game can be the season opener (= ends the pre-season): league games only. */
export const countsTowardSeason = (f: FixtureLike): boolean => fixtureKind(f) === "league";
