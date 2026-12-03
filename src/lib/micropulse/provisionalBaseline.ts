/**
 * Provisional baselines — a verdict from day one, honest about how much it knows.
 *
 * THE PROBLEM
 * -----------
 * MicroPulse compares a player to HIS OWN normal ("how does today compare to his
 * usual?"). That is the right question — and it is unanswerable for a player who
 * has no history. A new signing is therefore INVISIBLE for his first four weeks:
 * exactly the window in which he is adapting to a new club, new pitches, a new
 * coach and a new training load, and exactly when the injury risk is highest.
 *
 * Two bad options, and we take neither:
 *   - Show nothing until 28 days. Honest, but the coach is blind when it matters.
 *   - Show a verdict as if the baseline were solid. Useful-looking, and dishonest.
 *
 * THE APPROACH: shrinkage
 * -----------------------
 * Start from his position group's norm, and slide toward his own data as it
 * accrues. With n sessions of his own:
 *
 *     weight = n / (n + k)
 *
 * At n=0 the baseline is entirely the group's. At n=k it is half his. As n grows
 * it converges on him alone. No cliff edge at day 28 — the estimate improves
 * smoothly, and the CONFIDENCE we report is that same weight, so the coach always
 * sees how much of the verdict is really about this player.
 *
 * This is standard hierarchical shrinkage (Efron & Morris 1977) — the same reason
 * a batter with 3 at-bats isn't credited with a .667 average. It is a well-founded
 * estimator, not a fudge, and it degrades gracefully in both directions.
 *
 * The rule the manifesto imposes: every verdict shows its confidence. A provisional
 * baseline is allowed to produce a verdict; it is NOT allowed to hide that it is
 * provisional.
 */

/**
 * Sessions of a player's own data at which the group norm and his own data carry
 * EQUAL weight. Chosen to sit near the point where a personal mean stabilises for
 * session load in team sport (~2 training weeks), so a player is mostly "himself"
 * by the end of a normal month.
 */
export const SHRINKAGE_K = 10;

/**
 * Own-sessions at which we call the baseline personal.
 *
 * NOT an arbitrary "4 weeks": it is the exact n where the shrinkage weight hits
 * 0.75 — i.e. n/(n+10) = 0.75 → n = 30 — which is also the "high" confidence
 * threshold. Maturity and confidence are therefore the SAME statement, and the
 * label can never contradict the number beside it. An earlier cut (28) let the
 * UI say "fully his" while the group still supplied a quarter of the baseline.
 *
 * Note the wording that follows from this: even at maturity the group contributes
 * 25%, so we say the baseline is PERSONAL — never that it is purely his.
 */
export const MATURE_SESSIONS = 30;

export type ConfidenceBand = "low" | "medium" | "high";

export interface BaselineInput {
  /** Number of the player's OWN usable sessions. */
  ownSessions: number;
  /** Mean of his own sessions. null when he has none. */
  ownMean: number | null;
  /**
   * Norm for his comparison group — his position within this squad, ideally.
   * Falls back to the whole squad. null when the squad itself has no data.
   */
  groupMean: number | null;
  /** How the group was defined, for provenance. */
  groupLabel?: string;
  groupLabelIs?: string;
}

export interface BaselineVerdict {
  /** The number to compare today against. null when we truly cannot say. */
  baseline: number | null;
  /** 0–1. Share of the baseline that is genuinely THIS player. */
  confidence: number;
  band: ConfidenceBand;
  /** True while the group norm still contributes. Must be surfaced in the UI. */
  provisional: boolean;
  ownSessions: number;
  sessionsToMature: number;
  reason: string;
  reasonIs: string;
}

const round = (n: number, dp = 0) => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};

export function confidenceBand(c: number): ConfidenceBand {
  if (c >= 0.75) return "high";
  if (c >= 0.35) return "medium";
  return "low";
}

/**
 * Pure. Blend the player's own history with his group's norm, weighted by how
 * much of his own history exists.
 */
export function provisionalBaseline(inp: BaselineInput, dp = 0): BaselineVerdict {
  const n = Math.max(0, inp.ownSessions);
  const group = inp.groupMean;
  const own = inp.ownMean;
  const gLabel = inp.groupLabel ?? "his position group";
  const gLabelIs = inp.groupLabelIs ?? "stöðuhópnum hans";
  const toMature = Math.max(0, MATURE_SESSIONS - n);

  // Neither he nor the squad has data. Say so — do not invent a number.
  if (own == null && group == null) {
    return {
      baseline: null, confidence: 0, band: "low", provisional: true,
      ownSessions: n, sessionsToMature: toMature,
      reason: "No history for this player and no squad norm to fall back on — no verdict can be given yet.",
      reasonIs: "Engin saga fyrir þennan leikmann og enginn hópur til að styðjast við — enginn dómur er mögulegur enn.",
    };
  }

  // He has nothing of his own: lean entirely on the group, and say so loudly.
  if (own == null || n === 0) {
    return {
      baseline: group != null ? round(group, dp) : null,
      confidence: 0, band: "low", provisional: true,
      ownSessions: 0, sessionsToMature: MATURE_SESSIONS,
      reason:
        `New player — no sessions of his own yet, so this is ${gLabel}'s normal, not his. ` +
        `Treat it as a placeholder: it says what is typical here, not what is typical for him.`,
      reasonIs:
        `Nýr leikmaður — engar eigin æfingar enn, svo þetta er venjulegt hjá ${gLabelIs}, ekki hjá honum. ` +
        `Líttu á það sem staðgengil: það segir hvað er dæmigert hér, ekki hvað er dæmigert fyrir hann.`,
    };
  }

  // No group to shrink toward: he is all we have, however little that is.
  if (group == null) {
    const c = n / (n + SHRINKAGE_K);
    return {
      baseline: round(own, dp),
      confidence: round(c, 2), band: confidenceBand(c), provisional: n < MATURE_SESSIONS,
      ownSessions: n, sessionsToMature: toMature,
      reason: `Based on his own ${n} session${n === 1 ? "" : "s"} only — no squad norm available to steady it.`,
      reasonIs: `Byggt eingöngu á hans ${n} æfingu${n === 1 ? "" : "m"} — enginn hópur til að styðja við.`,
    };
  }

  const w = n / (n + SHRINKAGE_K);
  const blended = w * own + (1 - w) * group;
  const c = round(w, 2);
  const mature = n >= MATURE_SESSIONS;

  return {
    baseline: round(blended, dp),
    confidence: c,
    band: confidenceBand(w),
    provisional: !mature,
    ownSessions: n,
    sessionsToMature: toMature,
    reason: mature
      ? `Mostly his own — ${Math.round(w * 100)}% from his ${n} sessions, the rest still ${gLabel}'s. ` +
        `This counts as a personal baseline.`
      : `${Math.round(w * 100)}% his own ${n} session${n === 1 ? "" : "s"}, ` +
        `${Math.round((1 - w) * 100)}% ${gLabel}'s normal. ` +
        `${toMature} more session${toMature === 1 ? "" : "s"} and it becomes a personal baseline.`,
    reasonIs: mature
      ? `Aðallega hans eigin — ${Math.round(w * 100)}% frá hans ${n} æfingum, afgangurinn enn frá ${gLabelIs}. ` +
        `Þetta telst persónuleg grunnlína.`
      : `${Math.round(w * 100)}% hans eigin ${n} æfing${n === 1 ? "" : "ar"}, ` +
        `${Math.round((1 - w) * 100)}% venjulegt hjá ${gLabelIs}. ` +
        `${toMature} æfing${toMature === 1 ? "" : "ar"} í viðbót og hún verður persónuleg grunnlína.`,
  };
}
