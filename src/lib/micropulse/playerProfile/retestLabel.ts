/** The words and the look of a retest, one source for the coach's pages and the player's My profile. */
import type { RetestStatus } from "./buildPlayerProfile";

export const RETEST_LABEL: Record<RetestStatus, { en: string; is: string }> = {
  better: { en: "Better", is: "Betri" },
  same: { en: "Same", is: "Eins" },
  worse: { en: "Worse", is: "Verri" },
  changed: { en: "Changed — not judged", is: "Breyting — ekki dæmd" },
  first: { en: "First test", is: "Fyrsta próf" },
};

/** A test result, not a readiness colour: worse is amber, never red, and the word is always shown. */
export const RETEST_TEXT_TONE: Record<RetestStatus, string> = {
  better: "text-[#1c7a4a]", same: "text-slate-500", worse: "text-[#9a5f12]", changed: "text-slate-500", first: "text-slate-400",
};

/** Over this many days between two tests the set-up may have differed, and it is said. MicroPulse's choice. */
export const RETEST_LONG_GAP_DAYS = 365;
