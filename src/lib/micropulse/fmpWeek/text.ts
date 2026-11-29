/**
 * Plain-language lines for the movement-profile page — ONE source for the screen and the PDF, so both say the same.
 * Pure; no IO. Shown, never judged.
 */
import { DAY_TYPE_LABEL, FMP_LABEL } from "@/lib/micropulse/sessionEnough";
import type { MdResearch, MdResearchLine, MovementPage } from "./index";

export type MpLang = "EN" | "IS";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Date label in the coach's language, capitalised (Icelandic weekdays are lower-case by default). */
export function dayLabel(iso: string, lang: MpLang, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "short" }): string {
  return cap(new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "IS" ? "is-IS" : "en-GB", { ...opts, timeZone: "UTC" }));
}

/** The one-sentence read of the day: where it came closest to a match and where it was furthest. */
export function dayHeadline(page: MovementPage, lang: MpLang): string {
  const IS = lang === "IS";
  const d = page.date!;
  const name = dayLabel(d, lang);
  if (page.day?.isMatch) return IS ? `${name} var leikdagur.` : `${name} was a match day.`;
  const bands = (page.day?.profile?.bands ?? []).filter((b) => b.pctOfMatch != null);
  if (!bands.length) {
    return IS ? `${name}: færri en 3 leikmenn með fulla æfingu, svo engin mynd af hópnum.` : `${name}: fewer than 3 players with a full session, so no squad picture.`;
  }
  const hi = bands.reduce((a, b) => (b.pctOfMatch! > a.pctOfMatch! ? b : a));
  const lo = bands.reduce((a, b) => (b.pctOfMatch! < a.pctOfMatch! ? b : a));
  return IS
    ? `${name}: næst leik í ${lower(FMP_LABEL[hi.key].is)} (${hi.pctOfMatch}%), fjærst í ${lower(FMP_LABEL[lo.key].is)} (${lo.pctOfMatch}%).`
    : `${name}: closest to a match in ${lower(FMP_LABEL[hi.key].en)} (${hi.pctOfMatch}%), furthest in ${lower(FMP_LABEL[lo.key].en)} (${lo.pctOfMatch}%).`;
}

/** "3 sessions and 1 match" / "3 æfingar og 1 leikur". */
export function weekCountText(sessions: number, matches: number, lang: MpLang): string {
  if (lang === "IS") return `${sessions} ${sessions === 1 ? "æfing" : "æfingar"}${matches ? ` og ${matches} ${matches === 1 ? "leikur" : "leikir"}` : ""}`;
  return `${sessions} ${sessions === 1 ? "session" : "sessions"}${matches ? ` and ${matches} ${matches === 1 ? "match" : "matches"}` : ""}`;
}

export const fmtDur = (s: number | null) => (s == null ? "-" : `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`);
export const fmtX = (x: number | null) => (x == null ? "-" : `${x.toFixed(1)}×`);

/** "MD-4". */
export const mdName = (md: number) => `MD${md}`;

const evidenceTag = (e: MdResearchLine["evidence"], lang: MpLang) =>
  e === "framework" ? (lang === "IS" ? ", rammagildi, engin rannsókn" : ", framework value, no study")
    : e === "derived" ? (lang === "IS" ? ", leitt út" : ", derived") : "";
const line = (l: MdResearchLine, lang: MpLang) => `${l.pct}% (${l.range[0]}–${l.range[1]}%${evidenceTag(l.evidence, lang)})`;

/** The research beside an MD-day, in plain words: the related GPS measures (a different measure from the bands). */
export function mdResearchText(r: MdResearch, lang: MpLang): string {
  const dt = DAY_TYPE_LABEL[r.dayType][lang === "IS" ? "is" : "en"];
  return lang === "IS"
    ? `${dt}: hraðanir, hemlanir og stefnubreytingar ${line(r.accDec, "IS")} · háhraðahlaup ${line(r.hsr, "IS")}`
    : `${dt}: accelerations, braking and turns ${line(r.accDec, "EN")} · high-speed running ${line(r.hsr, "EN")}`;
}

/** The research's sources for one MD-day (a framework value carries none: it is not a study). */
export function mdResearchSource(r: MdResearch): string {
  const set = new Set(`${r.accDec.source}; ${r.hsr.source}`.split(";").map((x) => x.trim()).filter(Boolean));
  return [...set].join("; ");
}

/** One plain line for the chosen day's MD, or null when the day is a match day / not a lead-in day. */
export function mdDayLine(page: MovementPage, lang: MpLang): string | null {
  const md = page.md;
  if (!md || md.selectedMd == null || !page.day?.profile) return null;
  const row = md.rows.find((r) => r.md === md.selectedMd);
  if (!row || Object.values(row.pct).every((v) => v == null)) return null;
  const IS = lang === "IS";
  const parts = page.day.profile.bands
    .filter((b) => b.pctOfMatch != null && row.pct[b.key] != null)
    .map((b) => `${lower(FMP_LABEL[b.key][IS ? "is" : "en"])} ${b.pctOfMatch}% (${IS ? "venjulega" : "usual"} ${row.pct[b.key]}%)`);
  if (!parts.length) return null;
  return IS
    ? `Þetta var ${mdName(md.selectedMd)}: ${parts.join(", ")}.`
    : `This was ${mdName(md.selectedMd)}: ${parts.join(", ")}.`;
}

/** The research for one MD-day as parts, for the small cards on the page (the PDF uses the sentence above). */
export function mdResearchParts(r: MdResearch, lang: MpLang): { dayType: string; lines: Array<{ label: string; pct: number; range: string; tag: string }>; source: string } {
  const IS = lang === "IS";
  const tag = (e: MdResearchLine["evidence"]) => (e === "framework" ? (IS ? "rammagildi, engin rannsókn" : "framework value, no study") : e === "derived" ? (IS ? "leitt út" : "derived") : (IS ? "mælt" : "measured"));
  const one = (label: string, l: MdResearchLine) => ({ label, pct: l.pct, range: `${l.range[0]}–${l.range[1]}%`, tag: tag(l.evidence) });
  return {
    dayType: DAY_TYPE_LABEL[r.dayType][IS ? "is" : "en"],
    lines: [
      one(IS ? "Hraðanir, hemlanir, stefnubreytingar" : "Accelerations, braking, turns", r.accDec),
      one(IS ? "Háhraðahlaup" : "High-speed running", r.hsr),
    ],
    source: mdResearchSource(r),
  };
}
