/**
 * How a written intensity is shown (coach's call, 2026-12-08): bar speed is what the player lifts by, the % of max is
 * a side note. This splits a dose text into its bar-speed part(s), its "% of max" part(s) and the rest, so every
 * surface can print the speed large and the % small. Display only: no number changes, nothing is dropped.
 *
 * The % is a side note only when the same text also gives a bar speed. A lift with a % and no speed keeps its % at
 * full size: there it is the only intensity the player has.
 */
export type IntensityPart = { kind: "speed" | "pct" | "text"; text: string };

const NUM = String.raw`\d+(?:[.,]\d+)?`;
const RANGE = String.raw`${NUM}(?:\s*[–-]\s*${NUM})?`;
/** "0.55–0.8 m/s", "≥ 0.8 m/s", "1,0–1,3 m/s"; also the PDF kit's plain forms (">= 0.8 m/s", "~ 65-80% 1RM"). */
const SPEED = String.raw`(?:(?:[≥≤]|[<>]=)\s?)?${RANGE}\s*m\/s`;
/** "≈ 55–65% 1RM", "(≈ 65–80% 1RM)", "80% of max", "70–80% af hámarki". Never "≤ 10%" (speed loss) or "100% MVC". */
const PCT = String.raw`\(?(?:(?:[≈≤≥~]|[<>]=)\s?)?${RANGE}\s*%\s*(?:of\s+)?(?:1\s*RM|max|af hámarki)\)?`;
const EITHER = new RegExp(`(?<speed>${SPEED})|(?<pct>${PCT})`, "gi");

export function intensityParts(text: string | null | undefined): IntensityPart[] {
  const src = String(text ?? "");
  if (!src) return [];
  const parts: IntensityPart[] = [];
  let at = 0;
  for (const m of src.matchAll(EITHER)) {
    const i = m.index ?? 0;
    if (i > at) parts.push({ kind: "text", text: src.slice(at, i) });
    parts.push({ kind: m.groups?.speed != null ? "speed" : "pct", text: m[0] });
    at = i + m[0].length;
  }
  if (at < src.length) parts.push({ kind: "text", text: src.slice(at) });
  // No bar speed in the text → the % is the main intensity: leave it as plain text.
  if (!parts.some((p) => p.kind === "speed")) return [{ kind: "text", text: src }];
  // "≈ 75–80% 1RM · 0.55–0.65 m/s" → speed first, the % after it. Only where the two stand side by side with just a
  // separator between them; any other wording keeps its order.
  const out: IntensityPart[] = [];
  for (let i = 0; i < parts.length; i++) {
    const a = parts[i], sep = parts[i + 1], b = parts[i + 2];
    if (a.kind === "pct" && sep?.kind === "text" && b?.kind === "speed" && /^\s*[·/,]\s*$/.test(sep.text)) {
      out.push(b, { kind: "text", text: " " }, a);
      i += 2;
    } else out.push(a);
  }
  return out;
}
