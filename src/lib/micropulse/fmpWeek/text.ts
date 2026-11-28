/**
 * Plain-language lines for the movement-profile page — ONE source for the screen and the PDF, so both say the same.
 * Pure; no IO. Shown, never judged.
 */
import { FMP_LABEL } from "@/lib/micropulse/sessionEnough";
import type { MovementPage } from "./index";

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
