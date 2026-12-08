/** Bar speed large, % of max small (2026-12-08): the split is display only and never loses a character. */
import { describe, expect, it } from "vitest";
import { intensityParts } from "../intensityParts";

const kinds = (t: string) => intensityParts(t).map((p) => `${p.kind}:${p.text}`);
const joined = (t: string) => intensityParts(t).map((p) => p.text).join("");

describe("intensityParts", () => {
  it("% first, then speed → the speed moves in front, the % follows", () => {
    expect(kinds("≈ 55–65% 1RM · 0.8–0.9 m/s")).toEqual(["speed:0.8–0.9 m/s", "text: ", "pct:≈ 55–65% 1RM"]);
    expect(kinds("30–45% 1RM · 1.1–1.3 m/s")).toEqual(["speed:1.1–1.3 m/s", "text: ", "pct:30–45% 1RM"]);
  });
  it("speed first with the % in brackets keeps its order; the rest is plain text", () => {
    expect(kinds("0.55–0.8 m/s (≈ 65–80% 1RM) / RPE 8")).toEqual(["speed:0.55–0.8 m/s", "text: ", "pct:(≈ 65–80% 1RM)", "text: / RPE 8"]);
    expect(joined("0.55–0.8 m/s (≈ 65–80% 1RM) / RPE 8")).toBe("0.55–0.8 m/s (≈ 65–80% 1RM) / RPE 8");
  });
  it("an open zone, Icelandic decimals and Icelandic wording", () => {
    expect(kinds("≥ 0.8 m/s (≤ 65% 1RM)")).toEqual(["speed:≥ 0.8 m/s", "text: ", "pct:(≤ 65% 1RM)"]);
    expect(kinds("Fætur hratt: 1,0–1,3 m/s (40–55% 1RM) · hraðatap ≤ 10%")).toEqual(["text:Fætur hratt: ", "speed:1,0–1,3 m/s", "text: ", "pct:(40–55% 1RM)", "text: · hraðatap ≤ 10%"]);
    expect(kinds("0,41–0,50 m/s · 70–80% af hámarki").filter((k) => k.startsWith("pct"))).toEqual(["pct:70–80% af hámarki"]);
  });
  it("a % with no bar speed stays the main intensity (plain text, full size)", () => {
    expect(kinds("3 × 5 @ 80% 1RM")).toEqual(["text:3 × 5 @ 80% 1RM"]);
    expect(kinds("85–90% 1RM · RPE 8")).toEqual(["text:85–90% 1RM · RPE 8"]);
  });
  it("speed loss and % MVC are never read as % of max", () => {
    expect(kinds("0.8–0.9 m/s · speed loss ≤ 10%")).toEqual(["speed:0.8–0.9 m/s", "text: · speed loss ≤ 10%"]);
    expect(kinds("100% MVC")).toEqual(["text:100% MVC"]);
  });
  it("nothing to split: unchanged, and empty stays empty", () => {
    expect(kinds("Bodyweight")).toEqual(["text:Bodyweight"]);
    expect(intensityParts(null)).toEqual([]);
  });
  it("the pair is swapped wherever it stands, and the rest of the line keeps its place", () => {
    expect(kinds("3 × 4 · ≈ 75–80% 1RM · 0.55–0.65 m/s · rest 3 min")).toEqual(["text:3 × 4 · ", "speed:0.55–0.65 m/s", "text: ", "pct:≈ 75–80% 1RM", "text: · rest 3 min"]);
    expect(kinds("A 3 × 4 @ ≈ 75–80% 1RM · 0.55–0.65 m/s, B 5 × 5 @ 30–45% 1RM · 1.1–1.3 m/s added").filter((k) => !k.startsWith("text")))
      .toEqual(["speed:0.55–0.65 m/s", "pct:≈ 75–80% 1RM", "speed:1.1–1.3 m/s", "pct:30–45% 1RM"]);
  });
  it("the PDF kit's plain characters read the same", () => {
    expect(kinds(">= 0.8 m/s (<= 65% 1RM)")).toEqual(["speed:>= 0.8 m/s", "text: ", "pct:(<= 65% 1RM)"]);
    expect(kinds("~ 55-65% 1RM · 0.8-0.9 m/s")).toEqual(["speed:0.8-0.9 m/s", "text: ", "pct:~ 55-65% 1RM"]);
  });
  it("keeps every character when the order is kept", () => {
    for (const t of ["4 × 3 @ 0.7 - 0.75 m/s", "Legs fast: 1.0–1.3 m/s (40–55% 1RM) · speed loss ≤ 10% · upper body 2 reps in reserve"]) expect(joined(t)).toBe(t);
  });
});
