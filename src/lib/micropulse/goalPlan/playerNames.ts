/**
 * Exercise names stay in English for the player, in both languages (the coach's call, 2026-12-05 and 2026-12-06:
 * "players don't understand the Icelandic translations"). The goal plan's block texts are written in both languages;
 * on the player's card the exercise name comes from the English text and the rest of the line stays in the player's
 * language ("Squat or trap-bar deadlift 3 × 5 á 80% af hámarki").
 */
import type { Bi } from "./types";

/** Exercise names a plan dose can start with (the plan's own names and the coach's swaps, swaps.ts). */
const NAME_FIRST = /^(Squat or trap-bar deadlift|Back squat|Trap-bar deadlift|Front squat|Leg press|Isometric mid-thigh pull|Bulgarian split squat|Drop jumps) (?=\d)/;

/** Exercise names inside an Icelandic dose line → the English name (the plan texts themselves stay as written). */
const NAMES_INSIDE: [RegExp, string][] = [
  [/hopp úr hnébeygjustöðu/g, "squat jumps"],
  [/CMJ-hopp/g, "countermovement jumps"],
  [/\bTog frá miðju læri\b/g, "Mid-thigh pull"],
];

/** The dose line for the player: in Icelandic, the exercise names in it are the English ones. */
export function playerDose(dose: Bi, isIS: boolean): string {
  if (!isIS) return dose.en;
  const m = dose.en.match(NAME_FIRST);
  const at = dose.is.search(/\d/);
  const line = m && at > 0 ? `${m[1]} ${dose.is.slice(at)}` : dose.is;
  return NAMES_INSIDE.reduce((s, [re, en]) => s.replace(re, en), line);
}
