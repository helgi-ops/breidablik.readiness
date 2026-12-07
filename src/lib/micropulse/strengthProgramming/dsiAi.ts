import "server-only";

/**
 * The AI explanation on the Jump vs strength (DSI) page: a short, labelled paragraph about the team, written ONLY from
 * the rule's own facts (dsiText.dsiAiFacts — ratios, thirds, what the heavy lift does, what is missing). Rules decide;
 * the model only puts them into words. It proposes nothing, and a reply with a number the rule never produced is
 * thrown away (dsiAiNumbersOk). Same Anthropic Messages pattern as the KSÍ report (thinking disabled).
 */

import { dsiAiNumbersOk, type DsiAiFacts, type DsiLang } from "./dsiText";

const AI_MODEL = "claude-sonnet-5";

const AI_SYSTEM = `You explain a football team's "Jump vs strength" read to a head coach who is not a strength and conditioning specialist.

You are given a JSON object computed by fixed rules. For each tested player: the ratio of jump (CMJ) peak force to mid-thigh pull (IMTP) peak force, the same as a percentage ("force in the jump is 62% of the force in the pull"), which third of the team they are in, and what the daily session does with their heavy lift on a heavy day. Lower third = strong but slower to use the strength, so the heavy lift is made a few points lighter and moved fast. Upper third = already uses the strength fast, so it is made a few points heavier. Middle third = unchanged. There are two exceptions the rules read first; their "today" text says so. In the lower third, "unchanged because early force is in the team's upper third" means the low ratio comes FROM a very strong pull (not despite it): the player is not slow, so the lift is left alone. Also: who has no read yet and why.

Write 3 to 5 plain sentences for the coach: what the team picture looks like, who stands out at either end (by name, with their percentage or ratio), any exception today and why, and which tests are missing or old. Use only names and numbers that are in the JSON. Never invent a number, a test, a player or a reason. Every count you write must be copied from the JSON (heavyLiftToday, playersPerThird, noRead) — never add, subtract or count names yourself. For players with no read, give each one's reason as the JSON words it; do not say which reason is "most common". Do not recommend anything, do not change or question the rules, do not suggest training. Do not mention injuries, readiness, fatigue or any benchmark outside this team. No jargon: say "early force" not "RFD", "jump test" and "strength test" not "CMJ" and "IMTP".

When writing Icelandic, use correct Icelandic grammar and these exact terms: jump test = "stökkpróf", strength test = "styrkpróf", heavy lift = "þunga lyftan", lighter and moved fast = "léttari og hreyfð hratt", heavier = "þyngri", unchanged = "óbreytt", early force = "snemmkraftur", lower / middle / upper third = "neðsti / miðju- / efsti þriðjungur", force in the jump is 62% of the force in the pull = "kraftur í stökkinu er 62% af kraftinum í toginu", no read yet = "engin mæling enn". Use a decimal comma (0,77).

Return ONLY a JSON object, no markdown fences: {"summary": "the 3-5 sentences"}`;

async function callOnce(facts: DsiAiFacts, lang: DsiLang, apiKey: string): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: AI_MODEL,
      max_tokens: 900,
      thinking: { type: "disabled" },
      system: AI_SYSTEM,
      messages: [{ role: "user", content: `Write in ${lang === "IS" ? "Icelandic" : "English"}. Team read (JSON):\n\n${JSON.stringify(facts)}` }],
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

/** The paragraph, or an error when the model is not configured or twice wrote a number the rule never produced. */
export async function buildDsiAiSummary(facts: DsiAiFacts, lang: DsiLang): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("AI is not configured (missing ANTHROPIC_API_KEY).");
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await callOnce(facts, lang, apiKey);
    if (text && dsiAiNumbersOk(text, facts)) return text;
  }
  throw new Error(lang === "IS"
    ? "AI-textinn innihélt tölu sem er ekki í gögnunum, svo honum var hent. Reyndu aftur."
    : "The AI text contained a number that is not in the data, so it was thrown away. Try again.");
}
