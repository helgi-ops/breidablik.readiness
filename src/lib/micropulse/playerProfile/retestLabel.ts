/** The words and the look of a retest, one source for the coach's pages and the player's My profile. */
import type { RetestStatus } from "./buildPlayerProfile";

export const RETEST_LABEL: Record<RetestStatus, { en: string; is: string }> = {
  better: { en: "Real improvement", is: "Raunveruleg framför" },
  likely_better: { en: "Likely better", is: "Líklega betra" },
  same: { en: "Within normal noise", is: "Innan eðlilegrar sveiflu" },
  likely_worse: { en: "Likely worse", is: "Líklega lakara" },
  worse: { en: "Real drop", is: "Raunveruleg lækkun" },
  changed: { en: "Changed — not judged", is: "Breyting — ekki dæmd" },
  first: { en: "First test", is: "Fyrsta próf" },
};

/** A test result, not a readiness colour: worse is amber, never red, and the word is always shown. */
export const RETEST_TEXT_TONE: Record<RetestStatus, string> = {
  better: "text-[#1c7a4a]", likely_better: "text-[#1c7a4a]/80", same: "text-slate-500", likely_worse: "text-[#9a5f12]/80", worse: "text-[#9a5f12]", changed: "text-slate-500", first: "text-slate-400",
};

/** Over this many days between two tests the set-up may have differed, and it is said. MicroPulse's choice. */
export const RETEST_LONG_GAP_DAYS = 365;
