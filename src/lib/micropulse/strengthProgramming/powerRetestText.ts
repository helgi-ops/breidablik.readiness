/** Every word about a retest in the strength and power table (powerRetest): the DSI page, Total Player Analysis and both
 *  PDFs. Pure. Each player against their own last test, never against a team-mate. */
import { RETEST_LABEL, RETEST_LONG_GAP_DAYS } from "@/lib/micropulse/playerProfile/retestLabel";
import { countWords } from "@/lib/micropulse/playerProfile/teamRetests";
import type { RetestStatus } from "@/lib/micropulse/playerProfile/buildPlayerProfile";
import { dsiFmt, dsiShortNames, type DsiLang } from "./dsiText";
import type { PowerRetest, PowerRetestKey } from "./powerRetest";
import type { PowerRow, PowerTable } from "./relPower";

type Bi = { en: string; is: string };
export const RETEST_TITLE: Bi = { en: "Better or not since the last test?", is: "Bæting eða ekki frá síðasta prófi?" };
export const RETEST_COL: Bi = { en: "Since the last test", is: "Frá síðasta prófi" };

export const RETEST_TESTS: Array<{ key: PowerRetestKey; label: Bi; short: Bi; unit: string; total: string | null }> = [
  { key: "pullNkg", label: { en: "Pull per kg", is: "Tog á kg" }, short: { en: "pull", is: "tog" }, unit: "N/kg", total: "N" },
  { key: "jumpWkg", label: { en: "Jump power per kg", is: "Stökkafl á kg" }, short: { en: "power", is: "afl" }, unit: "W/kg", total: "W" },
  { key: "jumpCm", label: { en: "Jump height", is: "Stökkhæð" }, short: { en: "height", is: "hæð" }, unit: "cm", total: null },
];

const ymd = (d: string) => { const [y, m, dd] = d.split("-").map(Number); return { y, m, dd }; };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** With the year: the test before can be years old. */
const day = (d: string, lang: DsiLang) => { const { y, m, dd } = ymd(d); return lang === "IS" ? `${dd}.${m}.${y}` : `${dd} ${MON[m - 1]} ${y}`; };
const signed = (x: number, lang: DsiLang) => `${x > 0 ? "+" : "−"}${dsiFmt(lang).n1(Math.abs(x))}`;

/** The retest of one value on a row, only when it is about the test the row shows. */
export function rowRetest(r: PowerRow, key: PowerRetestKey): PowerRetest | null {
  const x = r.retest?.[key];
  return x && x.date === (key === "pullNkg" ? r.pullDate : r.jumpDate) ? x : null;
}

const word = (s: RetestStatus, lang: DsiLang) => dsiFmt(lang).L(RETEST_LABEL[s]);

/** Under the number in the table: "Better +1.2", "Same −0.4", "First test". */
export function retestCell(x: PowerRetest, lang: DsiLang): string {
  return !x.diff ? word(x.status, lang) : `${word(x.status, lang)} ${signed(x.diff, lang)}`;
}

/** One player, one line per test: the two results, the word, the total and a long gap. */
export function retestPlayerLines(r: PowerRow, lang: DsiLang): string[] {
  const { T, L, n1, nN } = dsiFmt(lang);
  const out = RETEST_TESTS.flatMap((t) => {
    const x = rowRetest(r, t.key);
    if (!x) return [];
    if (x.prev == null || x.prevDate == null) return [T(`${L(t.label)}: first test, the next one shows the change.`, `${L(t.label)}: fyrsta próf, næsta próf sýnir breytinguna.`)];
    const pct = x.pct != null && x.diff ? `, ${x.diff > 0 ? "+" : "−"}${Math.round(x.pct)}%` : "";
    const total = t.total && x.total != null && x.prevTotal != null ? T(` In total ${nN(x.total)} ${t.total}, was ${nN(x.prevTotal)}.`, ` Alls ${nN(x.total)} ${t.total}, var ${nN(x.prevTotal)}.`) : "";
    const gap = (x.days ?? 0) > RETEST_LONG_GAP_DAYS ? T(" Over a year between the tests: a different set-up can explain part of it.", " Meira en ár á milli prófa: önnur uppsetning getur skýrt hluta af því.") : "";
    return [T(
      `${L(t.label)}: ${word(x.status, lang).toLowerCase()} (${n1(x.value)} ${t.unit}, was ${n1(x.prev)} on ${day(x.prevDate, lang)}${pct}).${total}${gap}`,
      `${L(t.label)}: ${word(x.status, lang).toLowerCase()} (${n1(x.value)} ${t.unit}, var ${n1(x.prev)} þann ${day(x.prevDate, lang)}${pct}).${total}${gap}`,
    )];
  });
  return out;
}

/** The share in the first 0.2 s now and then. Shown, never judged. */
export function shareRetestLine(r: PowerRow, lang: DsiLang): string {
  const s = r.retest?.share200;
  return !s || !r.pullDate ? "" : dsiFmt(lang).T(
    `In the first 0.2 s: ${s.now}% of the strength, was ${s.prev}% on ${day(s.prevDate, lang)}. Not judged: the share moves a lot between pulls, and falls when the max goes up.`,
    `Á fyrstu 0,2 sek.: ${s.now}% af styrknum, var ${s.prev}% þann ${day(s.prevDate, lang)}. Ekki dæmt: hlutfallið sveiflast mikið milli toga og lækkar þegar hámarkið hækkar.`,
  );
}

/** One player in one short line (the PDF column): "pull better · power same · height worse". */
export function retestRowLine(r: PowerRow, lang: DsiLang): string {
  const { L } = dsiFmt(lang);
  const xs = RETEST_TESTS.flatMap((t) => { const x = rowRetest(r, t.key); return x ? [{ t, x }] : []; });
  if (!xs.length) return "";
  if (xs.every(({ x }) => x.status === "first")) return word("first", lang);
  const s = xs.map(({ t, x }) => `${L(t.short)} ${word(x.status, lang).toLowerCase()}`).join(" · ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The team, one line per test: how many better / same / worse, and who. Empty without any retest data. */
export function retestTeamLines(t: PowerTable, lang: DsiLang): Array<{ key: PowerRetestKey; head: string; body: string }> {
  const { T, L } = dsiFmt(lang);
  const short = dsiShortNames(t.rows);
  return RETEST_TESTS.flatMap((test) => {
    const xs = t.rows.flatMap((r) => { const x = rowRetest(r, test.key); return x ? [{ r, x }] : []; });
    if (!xs.length) return [];
    const of = (s: RetestStatus) => xs.filter(({ x }) => x.status === s);
    const again = xs.length - of("first").length;
    if (!again) return [{ key: test.key, head: `${L(test.label)}:`, body: T("first test for everyone, the next one shows the change.", "fyrsta próf hjá öllum, næsta próf sýnir breytinguna.") }];
    const who = (s: RetestStatus) => { const n = of(s).map(({ r }) => short.get(r.playerId) ?? r.name); return n.length ? ` ${word(s, lang)}: ${n.join(", ")}${n[n.length - 1].endsWith(".") ? "" : "."}` : ""; };
    const old = xs.filter(({ x }) => (x.days ?? 0) > RETEST_LONG_GAP_DAYS).length;
    return [{
      key: test.key,
      head: `${L(test.label)}: ${countWords((s) => of(s).length, lang)}`,
      body: T(`(${again} of ${xs.length} have tested again).`, `(${again} af ${xs.length} hafa tekið prófið aftur).`) + who("worse") + who("likely_worse") + who("better") + who("likely_better")
        + (old ? T(` ${old} compared with a test over a year old: a different set-up can explain part of it.`, ` ${old} ${old === 1 ? "borinn" : "bornir"} saman við próf sem er meira en ársgamalt: önnur uppsetning getur skýrt hluta af því.`) : ""),
    }];
  });
}

/** How "the same" is decided, from the marks in the data. */
export function retestMethod(t: PowerTable, lang: DsiLang): string {
  const { T, L } = dsiFmt(lang);
  const marks = RETEST_TESTS.flatMap((test) => {
    const x = t.rows.map((r) => rowRetest(r, test.key)).find((v) => v?.markPct != null);
    return x ? [`${L(test.label).toLowerCase()} ${lang === "IS" ? String(x.markPct).replace(".", ",") : x.markPct}% (${x.markBy})`] : [];
  });
  return marks.length ? T(
    `Each player against their own last test, read against the test's normal noise (Hopkins 2000). A real change at: ${marks.join(", ")} (twice the noise); half of that = likely; less = within noise. DSI itself is a ratio, so it is never called better or worse here.`,
    `Hver leikmaður borinn saman við sitt eigið síðasta próf, lesið á móti eðlilegri sveiflu prófsins (Hopkins 2000). Raunveruleg breyting frá: ${marks.join(", ")} (tvöföld sveifla); helmingur þess = líkleg; minna = innan sveiflu. DSI er hlutfall og er því ekki kallað betra eða verra hér.`,
  ) : "";
}
