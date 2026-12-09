/**
 * Catapult "Explosive Efforts" — shared bits for the Explosive Efforts page, the Post-Training report and the drill
 * report: what kind of drill a period is (SSG / possession / other), the labels and the method line.
 *
 * The count is OpenField's "Explosive Efforts B2-3" (since 2026-12-09): B2 (IMA medium) + B3 (IMA high) accelerations,
 * decelerations and changes of direction left + right — inertial, not GPS-derived. Catapult's `explosive_efforts`
 * alone is B3 only; B2 comes as its own parameter. MicroPulse only sums and compares them. Shown, never judged: no study gives a target number of explosive efforts per session or per drill.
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

export const EXPLOSIVE_TECH = "Catapult Explosive Efforts B2-B3 (OpenField explosive_efforts_(b2) + explosive_efforts = B3)";

/** The two bands in plain words, for tooltips and table headers. */
export const BAND_LABEL = {
  b2: { en: "B2 (medium)", is: "B2 (miðlungs)" },
  b3: { en: "B3 (high)", is: "B3 (mikil)" },
} satisfies Record<string, Bi>;

const toNum = (v: unknown): number | null => { if (v == null || v === "") return null; const x = Number(v); return Number.isFinite(x) ? x : null; };

/** A drill's explosive efforts B2-B3: B3 (`explosive_efforts`) + B2. Null unless both bands are there. */
export function drillExplosive(b3: unknown, b2: unknown): number | null {
  const a = toNum(b3), b = toNum(b2);
  return a == null || b == null ? null : a + b;
}

export const EXPLOSIVE_METHOD: Bi = {
  en: "Explosive efforts are OpenField's Explosive Efforts B2-3: the accelerations, decelerations and changes of direction (left + right) the units' inertial sensors count in band 2 (medium) and band 3 (high) — so it works indoors too. Same number as the OpenField chart. MicroPulse does not compute it, only adds it up per player and compares; days before Catapult sent B2 are rebuilt from the same IMA counts. Per minute = the count over the minutes of the drill. Drill kind comes from the drill library (SSG / possession) or, for a period not tied to a drill, from its name (rondo, reitur, possession → possession; SSG or an NvN format → SSG). Shown, not judged: no study gives a target number per session or per drill. Small-sided and possession games are where most short, sharp actions happen in training (Hill-Haas 2011).",
  is: "Sprengiátök eru Explosive Efforts B2-3 úr OpenField: hraðanir, hemlanir og stefnubreytingar (vinstri + hægri) sem hreyfiskynjarar tækjanna telja í bandi 2 (miðlungs) og bandi 3 (mikil) — virkar því líka inni. Sama tala og grafið í OpenField. MicroPulse reiknar hana ekki, leggur hana bara saman á hvern leikmann og ber saman; dagar áður en Catapult sendi B2 eru endurbyggðir úr sömu IMA-talningum. Á mínútu = talningin deilt með mínútum æfingarinnar. Tegund æfingar kemur úr æfingasafninu (SSG / halda bolta) eða, fyrir kafla sem ekki er tengdur æfingu, úr heiti hans (rondo, reitur, possession → halda bolta; SSG eða NvN → SSG). Sýnt, ekki dæmt: engin rannsókn gefur markmið á æfingu eða á hverja æfingu. Í litlum spilum og spilum til að halda bolta verða flest stuttar, snarpar aðgerðir á æfingum (Hill-Haas 2011).",
};

export const EXPLOSIVE_CITATIONS = [
  "Hill-Haas SV, Dawson B, Impellizzeri FM, Coutts AJ. Physiology of small-sided games training in football: a systematic review. Sports Med 2011;41(3):199–220.",
];
