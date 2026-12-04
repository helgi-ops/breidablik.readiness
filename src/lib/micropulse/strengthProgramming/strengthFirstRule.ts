/**
 * Strength test first, in the daily session (2026-12-04, the coach's call: "do what is best for the system — screen +
 * data, and screen + data + goal"). Pure.
 *
 * The goal suggestion already reads the mid-thigh pull per kg BEFORE the DSI ratio (goalSuggestion.ts, Suchomel 2020:
 * a low DSI is only a "use it faster" sign when the player is strong; a weak pull means more strength first). The daily
 * session read DSI alone, so a player in the team's lowest pull-per-kg third with a low DSI got a LIGHTER heavy lift.
 * Now the session reads in the same order, in both individualised send modes (screen + data, and + the player's goal):
 *
 *   pull per kg in the team's lowest third (imtpTeamThirds; pull test ≤ 8 weeks)
 *     · DSI upper third → the DSI rule already makes the heavy lift heavier: unchanged, nothing added twice.
 *     · DSI lower / middle third or no DSI read → the DSI shift is not used; the heavy lift gets the max-strength
 *       shift instead (the same +3 points, top 90 %, only sets of 4 reps or fewer — dsiRule's numbers).
 *   otherwise → the DSI rule as before.
 *
 * Unchanged: sets, reps (the week rule's heavy reps), readiness, every safety and screen rule, goal-plan lifts, days
 * near a match. The thirds and the shift are MicroPulse's rule; Suchomel 2020 gives the order, not a dose.
 */
import type { AppliedAdaptation, SessionBlock } from "./types";
import { applyDsiEmphasis, MAX_STRENGTH_SHIFT, MAX_STRENGTH_TOP, type DsiSessionRead } from "./dsiRule";

export const STRENGTH_FIRST_RULE = "IMTP_STRENGTH_FIRST";
export const STRENGTH_FIRST_EVIDENCE =
  "Mid-thigh pull peak force per kg, read against the team (lowest third — MicroPulse's rule) before the jump ÷ strength " +
  "ratio, as Suchomel 2020 advises (a low ratio means 'use it faster' only for a strong player). The +3-point shift is " +
  "the DSI rule's.";

/** The player's pull per kg in the team's lowest third, with a pull test ≤ 8 weeks old (imtpTeamThirds). */
export type StrengthFirstRead = { nkg: number; lower: number; n: number; testDate: string };

/** What the session does with the DSI read once the pull per kg has been read first. */
export function strengthFirstPlan(dsi: DsiSessionRead | null | undefined, sf: StrengthFirstRead | null | undefined): "dsi" | "dsi_already_heavier" | "strength_first" {
  if (!sf) return "dsi";
  return dsi?.tier === "max_strength" ? "dsi_already_heavier" : "strength_first";
}

/** The heavy-lift emphasis for today: strength first, then DSI. Mutates the blocks; returns the "why" line(s). */
export function applyStrengthEmphasis(
  blocks: SessionBlock[],
  dsi: DsiSessionRead | null | undefined,
  sf: StrengthFirstRead | null | undefined,
): AppliedAdaptation[] {
  const plan = strengthFirstPlan(dsi, sf);
  if (plan === "dsi") return applyDsiEmphasis(blocks, dsi);
  if (plan === "dsi_already_heavier") {
    // Both reads say "more strength": the DSI shift once, with the pull named as the second reason.
    const v = sf!.nkg.toFixed(1), c = sf!.lower.toFixed(1);
    return applyDsiEmphasis(blocks, dsi).map((a) => ({
      ...a,
      triggerEN: `${a.triggerEN} · mid-thigh pull ${v} N/kg, lowest third of the team (under ${c} N/kg)`,
      triggerIS: `${a.triggerIS} · tog ${v.replace(".", ",")} N/kg, neðsti þriðjungur liðsins (undir ${c.replace(".", ",")} N/kg)`,
    }));
  }
  // Strength first: the same max-strength shift as the DSI rule's upper third, with its own "why".
  const done = applyDsiEmphasis(blocks, { tier: "max_strength", ratio: dsi?.ratio ?? 0, squadN: sf!.n, testDate: sf!.testDate });
  if (!done.length) return [];
  const v = sf!.nkg.toFixed(1), c = sf!.lower.toFixed(1);
  const dsiWord = dsi
    ? { en: ` The jump ÷ strength ratio (${dsi.ratio.toFixed(2)}) would have ${dsi.tier === "ballistic" ? "made it lighter" : "left it as it was"}; the strength test is read first.`,
        is: ` Stökk ÷ styrkur (${dsi.ratio.toFixed(2).replace(".", ",")}) hefði ${dsi.tier === "ballistic" ? "gert hana léttari" : "látið hana óbreytta"}; styrkprófið er lesið fyrst.` }
    : { en: "", is: "" };
  return [{
    ruleId: STRENGTH_FIRST_RULE,
    triggerEN: `Mid-thigh pull ${v} N/kg: lowest third of the team (under ${c} N/kg, ${sf!.n} tested)`,
    triggerIS: `Tog ${v.replace(".", ",")} N/kg: neðsti þriðjungur liðsins (undir ${c.replace(".", ",")} N/kg, ${sf!.n} prófaðir)`,
    actionEN: `Heavy lift ${MAX_STRENGTH_SHIFT} points heavier, top at ${MAX_STRENGTH_TOP}% (same sets and reps): more strength is the next gain.${dsiWord.en}`,
    actionIS: `Þunga lyftan ${MAX_STRENGTH_SHIFT} prósentustigum þyngri, mest ${MAX_STRENGTH_TOP}% (sömu sett og endurtekningar): meiri styrkur er næsta bæting.${dsiWord.is}`,
    evidence: STRENGTH_FIRST_EVIDENCE,
  }];
}
