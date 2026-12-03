/**
 * Pure helpers for /api/coach/scouting/play-diagrams/match-from-frames (kept out of the route file:
 * Next.js route modules may only export handlers and route config).
 */
import type { PlayDiagram, PlayArrow, PlayPlayer } from "@/lib/micropulse/basketballStats/playDiagram";

export type MatchResult = { matchedKey: string | null; confidence: "high" | "medium" | "low"; evidence: string[]; note: string; freeRead: string };

/** A terse, deterministic geometry summary of a coach-drawn diagram, so the matcher has
 *  something concrete to compare beyond the play's name. */
export function describeDiagram(diagram: PlayDiagram | null | undefined, lang: "EN" | "IS"): string {
  const is = lang === "IS";
  const players: PlayPlayer[] = diagram?.players ?? [];
  const arrows: PlayArrow[] = diagram?.arrows ?? [];
  const off = players.filter((p) => p.team === "off").length;
  const def = players.filter((p) => p.team === "def").length;
  const zone = (p: PlayPlayer) => {
    const h = p.x < 33 ? (is ? "vinstri" : "left") : p.x > 67 ? (is ? "hægri" : "right") : (is ? "miðju" : "middle");
    const v = p.y < 38 ? (is ? "topp" : "top") : p.y > 68 ? (is ? "grunnlínu" : "baseline") : (is ? "væng" : "wing");
    return `${h} ${v}`;
  };
  const handler = players.find((p) => p.team === "off" && p.ball);
  const kinds = arrows.reduce<Record<string, number>>((m, a) => { m[a.kind] = (m[a.kind] ?? 0) + 1; return m; }, {});
  const kindStr = Object.entries(kinds).map(([k, n]) => `${n} ${k}`).join(", ");
  return is
    ? `${off} sóknarmenn${def ? `, ${def} varnarmenn` : ""}; boltamaður ${handler ? zone(handler) : "ómerktur"}; aðgerðir: ${kindStr || "engar örvar"}.`
    : `${off} offensive players${def ? `, ${def} defenders` : ""}; ball-handler ${handler ? `at ${zone(handler)}` : "unmarked"}; actions: ${kindStr || "no arrows"}.`;
}

/** Validate the model's loose JSON into a bounded match result. Pure + exported for tests. */
export function sanitizeMatchResult(raw: unknown, validKeys: Set<string>): MatchResult {
  const o = (raw && typeof raw === "object" ? raw as Record<string, unknown> : {}) as Record<string, unknown>;
  const mk = typeof o.matchedKey === "string" && validKeys.has(o.matchedKey) ? o.matchedKey : null;
  const conf = String(o.confidence ?? "").toLowerCase();
  const confidence: MatchResult["confidence"] = conf === "high" ? "high" : conf === "medium" ? "medium" : "low";
  const evidence = Array.isArray(o.evidence)
    ? o.evidence.map((e) => String(e ?? "").trim()).filter(Boolean).slice(0, 5)
    : [];
  const note = typeof o.note === "string" ? o.note.trim().slice(0, 400) : "";
  const freeRead = typeof o.freeRead === "string" ? o.freeRead.trim().slice(0, 400) : "";
  return { matchedKey: mk, confidence, evidence, note, freeRead };
}
