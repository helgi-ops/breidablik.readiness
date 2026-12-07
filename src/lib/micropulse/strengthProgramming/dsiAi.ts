import "server-only";

/**
 * The AI explanation on the Jump vs strength (DSI) page: a short, labelled paragraph about the team, written ONLY from
 * the rule's own facts (dsiText.dsiAiFacts — ratios, thirds, what the heavy lift does, what is missing). Rules decide;
 * the model only puts them into words. It proposes nothing, and a reply with a number the rule never produced is
 * thrown away (dsiAiNumbersOk). Icelandic gets a grammar-only proofreading pass, kept only if it still passes the
 * number guard. Same Anthropic Messages pattern as the KSÍ report (thinking disabled).
 */

import { dsiAiNumbersOk, type DsiAiFacts, type DsiLang } from "./dsiText";

const AI_MODEL = "claude-sonnet-5";

const AI_SYSTEM = `You explain a football team's "Jump vs strength" read to a head coach who is not a strength and conditioning specialist.

You are given a JSON object computed by fixed rules. For each tested player: the ratio of jump (CMJ) peak force to mid-thigh pull (IMTP) peak force, the same as a percentage ("force in the jump is 62% of the force in the pull"), which third of the team they are in, and what the daily session does with their heavy lift on a heavy day. Lower third = strong but slower to use the strength, so the heavy lift is made a few points lighter and moved fast. Upper third = already uses the strength fast, so it is made a few points heavier. Middle third = unchanged. There are two exceptions the rules read first; their "today" text says so. In the lower third, "unchanged because early force is in the team's upper third" means the low ratio comes FROM a very strong pull (not despite it): the player is not slow, so the lift is left alone. Also: who has no read yet and why.

Write 3 to 5 plain sentences for the coach: what the team picture looks like, who stands out at either end (by name, with their percentage or ratio; give each player's heavy lift in its own sentence and never compare two players with "like" / "eins og" unless their heavy lift is the same), any exception today and why, and which tests are missing or old. Use only names and numbers that are in the JSON. Never invent a number, a test, a player or a reason. Every count you write must be copied from the JSON (heavyLiftToday, playersPerThird, noRead) — never add, subtract or count names yourself. For players with no read, give each one's reason as the JSON words it; do not say which reason is "most common". Do not recommend anything, do not change or question the rules, do not suggest training. Do not mention injuries, readiness, fatigue or any benchmark outside this team. No jargon: say "early force" not "RFD", "jump test" and "strength test" not "CMJ" and "IMTP".

When writing Icelandic, write natural, grammatically correct Icelandic a coach would write, and follow these rules:
- Terms (match the coach's screen): jump test = "stökkpróf", strength test = "styrkpróf", heavy lift = "þunga lyftan", lighter and moved fast = "léttari og hreyfð hratt", heavier = "þyngri", unchanged = "óbreytt", early force = "snemmkraftur", lower / middle / upper third = "neðsti þriðjungur" / "miðjuþriðjungur" / "efsti þriðjungur" (one word, no hyphen), no read yet = "engin mæling enn".
- Decline every name and noun for its case: "hjá Viktori", "Gabríel sker sig úr", "þunga lyftan hans".
- For missing tests never use "vanta"; write "Andri og Birkir eiga eftir að fara í styrkpróf", "Gylfi og Þór eiga eftir að fara í bæði prófin", "prófin hjá Aroni og Höskuldi eru meira en 12 mánaða gömul".
- Write the percentage as its own full clause, never glued after "með": "hjá Viktori er kraftur í stökkinu 65% af kraftinum í toginu" or "Viktor er lægstur (0,65): kraftur í stökkinu er 65% af kraftinum í toginu".
- Lower third means strong but slower to USE the strength ("hægari að nýta styrkinn"), never slow reactions ("viðbrögð") or a "slow player".
- The noRead reasons in Icelandic: "no jump or strength test" = "hefur hvorki farið í stökkpróf né styrkpróf"; "no strength (pull) test" = "á eftir að fara í styrkpróf"; "jump test without peak force" = "stökkprófið hans mældi ekki hámarkskraft"; "a test is older than 12 months" = "próf hjá honum er meira en 12 mánaða gamalt"; "the team does not have enough tests for thirds yet" = "liðið hefur ekki nógu mörg próf í þriðjunga enn". Keep peak force ("hámarkskraftur") and early force ("snemmkraftur") apart; they are different measures.
- Decimal comma (0,77); numbers before a noun agree with it ("tveir leikmenn", "tvær undantekningar").

Return ONLY a JSON object, no markdown fences: {"summary": "the 3-5 sentences"}`;

const IS_PROOFREAD = `You proofread Icelandic for a football coach. Fix only grammar, case, agreement, word order and spelling so it reads as natural Icelandic. Rules:
- Keep every number exactly as written (including decimal commas and %), every player, every fact and the meaning. Add nothing, remove nothing, recommend nothing.
- Decline names for their case ("hjá Viktori", "Gabríel sker sig úr"). A subject with "eru" / "eiga" stays in the nominative ("Aron og Höskuldur eru ..."). Replace any "vanta" with "eiga eftir að fara í" ("Andri og Birkir eiga eftir að fara í styrkpróf").
- Do not reword sentences that are already correct, and never swap one term for another (hámarkskraftur and snemmkraftur are different measures).
- A percentage glued after "með" ("með kraftur í stökkinu er 65% ...") must become its own clause ("... þar sem kraftur í stökkinu er 65% af kraftinum í toginu").
- Keep these terms: stökkpróf, styrkpróf, þunga lyftan, léttari og hreyfð hratt, þyngri, óbreytt, snemmkraftur, neðsti þriðjungur, miðjuþriðjungur, efsti þriðjungur, engin mæling enn.
Return ONLY a JSON object, no markdown fences: {"summary": "the corrected text"}`;

type Msg = { system: string; user: string; maxTokens: number };

async function callJson({ system, user, maxTokens }: Msg, apiKey: string): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: AI_MODEL,
      max_tokens: maxTokens,
      thinking: { type: "disabled" },
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`AI explanation failed (${res.status}). ${detail.slice(0, 200)}`);
  }
  const j = await res.json();
  let txt = String(j?.content?.[0]?.text ?? "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const a = txt.indexOf("{"), b = txt.lastIndexOf("}");
  if (a >= 0 && b > a) txt = txt.slice(a, b + 1);
  try {
    return String((JSON.parse(txt) as { summary?: string }).summary ?? "").trim();
  } catch {
    return "";
  }
}

const callOnce = (facts: DsiAiFacts, lang: DsiLang, apiKey: string) =>
  callJson({ system: AI_SYSTEM, maxTokens: 900, user: `Write in ${lang === "IS" ? "Icelandic" : "English"}. Team read (JSON):\n\n${JSON.stringify(facts)}` }, apiKey);

/** Icelandic only: a grammar-only second pass. Kept only if it still passes the number guard, else the first draft stands. */
async function proofreadIs(text: string, facts: DsiAiFacts, apiKey: string): Promise<string> {
  try {
    const fixed = await callJson({ system: IS_PROOFREAD, maxTokens: 900, user: text }, apiKey);
    return fixed && dsiAiNumbersOk(fixed, facts) ? fixed : text;
  } catch {
    return text;
  }
}

/** The paragraph, or an error when the model is not configured or twice wrote a number the rule never produced. */
export async function buildDsiAiSummary(facts: DsiAiFacts, lang: DsiLang): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("AI is not configured (missing ANTHROPIC_API_KEY).");
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await callOnce(facts, lang, apiKey);
    if (text && dsiAiNumbersOk(text, facts)) return lang === "IS" ? proofreadIs(text, facts, apiKey) : text;
  }
  throw new Error(lang === "IS"
    ? "AI-textinn innihélt tölu sem er ekki í gögnunum, svo honum var hent. Reyndu aftur."
    : "The AI text contained a number that is not in the data, so it was thrown away. Try again.");
}
