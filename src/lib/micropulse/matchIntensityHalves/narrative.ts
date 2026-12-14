/**
 * Match Intensity — 1st vs 2nd half AI narrative (server helpers).
 *
 * Explainability rules (manifesto #5): the AI only rephrases numbers RE-COMPUTED
 * server-side (the client sends only the selected playerId, never figures), cites
 * the real signals, invents nothing, and is labelled as AI in the UI. Rules
 * decide; AI explains. This is a match-context / rotation read (Akenhead 2013; Mohr 2003) — it is described,
 * never used to predict injury and never touches the readiness colour. Since 2026-12-09 it is NOT framed as
 * fitness: a second-half drop in match running is driven mostly by score, tactics and game state and varies a lot
 * match to match (Bok, Buchheit, Mikulić & Foster 2026, IJSPP), so fitness is judged by the tests, never by this.
 */

import type { PlayerFade, TeamFade, MovementDriver } from "./index";

const DRIVER_WORD: Record<MovementDriver, string> = {
  accel: "accelerations",
  decel: "decelerations",
  cod: "changes of direction",
};

/**
 * Compact, model-readable facts for a player's second-half fade, plus the squad
 * baseline he is read against. Only rounded, real figures — no prose.
 *
 * If `matchDate` is given and that match qualifies, the facts CENTRE on that one
 * game (its h1/h2 per-minute, its fade, what fell most) while still carrying his
 * season typical and the squad baseline so the AI can place the single match in
 * context. Otherwise the facts describe the season (all qualifying matches).
 */
export function buildFadeFacts(player: PlayerFade, team: TeamFade | null, matchDate?: string | null) {
  const squadBaseline = team
    ? {
        typicalHighIntensityFadePct: team.pctChangeHigh,
        h1HighPerMin: team.h1HighPerMin,
        h2HighPerMin: team.h2HighPerMin,
        nMatchHalves: team.nMatches,
        nPlayers: team.nPlayers,
      }
    : null;

  const seasonTypical = {
    qualifyingMatches: player.nMatches,
    confidence: player.confidence, // building | moderate | high
    typicalHighIntensityFadePct: player.typicalPctChangeHigh, // negative = fades in 2nd half
    latestMatchFadePct: player.latestPctChangeHigh,
    meanH1HighPerMin: player.meanH1HighPerMin,
    meanH2HighPerMin: player.meanH2HighPerMin,
    movementThatDroppedMost: player.driver ? DRIVER_WORD[player.driver] : null,
  };

  const focus = matchDate ? player.matches.find((m) => m.sessionDate === matchDate) : undefined;

  return {
    what: "second-half fade in high-intensity movement (IMA per minute), first half vs second",
    unit: "per-minute (raw half totals are NOT used — unequal halves, subs and stoppage confound them)",
    scope: focus ? "single-match" : "season",
    player: {
      name: player.playerName,
      position: player.position,
      seasonTypical,
      // Present only when a single match is in focus — centre the read on it.
      focusMatch: focus
        ? {
            date: focus.sessionDate,
            highIntensityFadePct: focus.pctChangeHigh,
            h1HighPerMin: focus.h1HighPerMin,
            h2HighPerMin: focus.h2HighPerMin,
            totalImaFadePct: focus.pctChangeTotal,
            movementThatDroppedMost: focus.driver ? DRIVER_WORD[focus.driver] : null,
          }
        : null,
      // Full per-match list (used when describing the season).
      perMatch: player.matches.map((m) => ({
        date: m.sessionDate,
        highIntensityFadePct: m.pctChangeHigh,
        h1HighPerMin: m.h1HighPerMin,
        h2HighPerMin: m.h2HighPerMin,
        totalImaFadePct: m.pctChangeTotal,
      })),
    },
    squadBaseline,
    citations: ["Akenhead 2013", "Mohr et al. 2003", "Bok et al. 2026"],
    framing:
      "match-context / rotation read — NOT a fitness verdict (match running is driven by tactics and game state), NOT a readiness verdict and NOT injury prediction; it never moves the readiness colour",
  };
}

export const FADE_COACH_SYSTEM = `You explain to a football coach how one player's HIGH-INTENSITY movement fades from the first half of a match to the second, from Catapult inertial-movement (IMA) data, normalised per minute. Many coaches are new to this data, so be clear and instructive.

Hard rules:
- Use ONLY the numbers in the JSON. Never invent figures, matches or trends. If a figure is null, don't mention it.
- This is a MATCH-CONTEXT / ROTATION read (Akenhead 2013; Mohr et al. 2003). It is descriptive. NEVER frame it as an injury prediction, a readiness verdict, or a medical judgement, and never say it affects the player's readiness colour.
- NEVER present the fade as a fitness or conditioning verdict, and never prescribe conditioning from it. Match running is driven mostly by tactics, score and game state, and varies a lot from match to match (Bok et al. 2026). If fitness is relevant, say it is checked with the fitness tests (MAS, sprint, strength), not with match running.
- Read the player against the squad baseline (personal-norm): is his fade steeper than, in line with, or gentler than the squad's typical fade?
- Respect confidence: if confidence is "building" (few matches), say the read is a direction to watch, not a conclusion. Don't over-read a single extreme match.
- A negative percentage means high-intensity output dropped in the second half; a positive one means he stepped up.
- SCOPE: if scope is "single-match", centre the explanation on player.focusMatch — that ONE game's fade — and place it against his season typical (player.seasonTypical) and the squad. Was this game a harder or gentler fade than usual for him? If scope is "season", describe his typical fade across all qualifying matches and whether it's consistent or driven by one or two games.

Style:
- Open with ONE plain sentence a head coach gets at a glance (the fade for the scope in view, and how it compares to the squad or his own norm).
- Then a little detail an S&C coach values: which movement fell most (e.g. change-of-direction), consistency vs one-off, and the practical read for match management (hold him the full 90, plan a substitution window, or look at the game situation in the second half).
- 110-170 words, 2 short paragraphs. Factual, specific, grounded in the numbers.
- Write in the requested language only. Return prose only — no headings, no bullet lists, no preamble.`;
