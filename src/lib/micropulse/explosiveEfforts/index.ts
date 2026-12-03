/**
 * Catapult "Explosive Efforts" — shared bits for the Explosive Efforts page, the Post-Training report and the drill
 * report: what kind of drill a period is (SSG / possession / other), the labels and the method line.
 *
 * The count is a custom OpenField parameter (`explosive_efforts` = IMA Accel High + IMA Decel High + IMA CoD Left
 * High + IMA CoD Right High — inertial, not GPS-derived). MicroPulse only sums and
 * compares it. Shown, never judged: no study gives a target number of explosive efforts per session or per drill.
 */
import type { Bi } from "@/lib/micropulse/sessionEnough";

export type DrillKind = "ssg" | "possession" | "other";

/**
 * The kind of a drill: the drill library's category when the period is tied to a drill, else the period name.
 * Rondos, "reitur" and possession games are possession; small-sided games and "NvN" formats are SSG.
 */
export function drillKind(category: string | null | undefined, name: string | null | undefined): DrillKind {
  const c = String(category ?? "").toLowerCase().trim();
  if (c === "ssg") return "ssg";
  if (c === "possession") return "possession";
  if (c && c !== "other") return "other";
  const n = String(name ?? "").toLowerCase();
  if (/rondo|reitur|possession|halda bolta|keep.?ball|posession/.test(n)) return "possession";
  if (/\bssg\b|small.?sided|\b\d{1,2}\s?v\s?\d{1,2}\b/.test(n)) return "ssg";
  return "other";
}

export const KIND_LABEL: Record<DrillKind, Bi> = {
  ssg: { en: "SSG", is: "SSG" },
  possession: { en: "Possession", is: "Halda bolta" },
  other: { en: "Other", is: "Annað" },
};

export const EXPLOSIVE_LABEL: Bi = { en: "Explosive efforts", is: "Sprengiátök" };

export const EXPLOSIVE_TECH = "Catapult Explosive Efforts (OpenField explosive_efforts)";

export const EXPLOSIVE_METHOD: Bi = {
  en: "Explosive efforts come from a custom OpenField parameter: IMA Accel High + IMA Decel High + IMA CoD Left High + IMA CoD Right High — the hard accelerations, decelerations and changes of direction the units' inertial sensors count (so it works indoors too). MicroPulse does not compute it, only adds it up per player and compares. Per minute = the count over the minutes of the drill. Drill kind comes from the drill library (SSG / possession) or, for a period not tied to a drill, from its name (rondo, reitur, possession → possession; SSG or an NvN format → SSG). Shown, not judged: no study gives a target number per session or per drill. Small-sided and possession games are where most short, sharp actions happen in training (Hill-Haas 2011).",
  is: "Sprengiátök koma úr sérsmíðaðri breytu í OpenField: IMA Accel High + IMA Decel High + IMA CoD Left High + IMA CoD Right High — snarpar hraðanir, hemlanir og stefnubreytingar sem hreyfiskynjarar tækjanna telja (virkar því líka inni). MicroPulse reiknar hana ekki, leggur hana bara saman á hvern leikmann og ber saman. Á mínútu = talningin deilt með mínútum æfingarinnar. Tegund æfingar kemur úr æfingasafninu (SSG / halda bolta) eða, fyrir kafla sem ekki er tengdur æfingu, úr heiti hans (rondo, reitur, possession → halda bolta; SSG eða NvN → SSG). Sýnt, ekki dæmt: engin rannsókn gefur markmið á æfingu eða á hverja æfingu. Í litlum spilum og spilum til að halda bolta verða flest stuttar, snarpar aðgerðir á æfingum (Hill-Haas 2011).",
};

export const EXPLOSIVE_CITATIONS = [
  "Hill-Haas SV, Dawson B, Impellizzeri FM, Coutts AJ. Physiology of small-sided games training in football: a systematic review. Sports Med 2011;41(3):199–220.",
];
