/**
 * Better, the same or worse than the player's own last test, for the strength and power table (2026-12-17, the coach: "it
 * has to show when players test again whether it is an improvement or not"). Pure.
 *
 * The rule is My profile's own (`compareWithLast`), so the DSI page, Total Player Analysis, Retests and the player's app
 * can never say different things: the newest test against the one before it, judged only past the test's "real change"
 * mark. Plain data, so it can be sent to the page. Shown only.
 */
import { cmjMetrics, imtpMetric, type CmjTest, type ImtpTest } from "@/lib/micropulse/playerProfile/adapters";
import { compareWithLast, type ProfileMetricInput, type RetestStatus } from "@/lib/micropulse/playerProfile/buildPlayerProfile";
import type { MetricKey } from "@/lib/micropulse/testProfile";

export type PowerRetest = {
  status: RetestStatus;
  value: number;
  date: string;
  prev: number | null;
  prevDate: string | null;
  diff: number | null;
  pct: number | null;
  days: number | null;
  /** The same two tests in total (N or W); null for jump height. */
  total: number | null;
  prevTotal: number | null;
  /** The size that counts as a real change, and who set it. */
  markPct: number | null;
  markBy: string | null;
};
export type PowerRetestKey = "pullNkg" | "jumpWkg" | "jumpCm";
export type PowerRetests = Partial<Record<PowerRetestKey, PowerRetest>> & {
  /** Share of the pull's strength in the first 0.2 s, now and at the last test (%). Never judged: no mark exists. */
  share200?: { now: number; prev: number; prevDate: string } | null;
};

const r1 = (x: number) => Math.round(x * 10) / 10;

function read(m: ProfileMetricInput | null | undefined): PowerRetest | undefined {
  const c = m ? compareWithLast(m) : null;
  if (!m || !c) return undefined;
  const total = (d: string | undefined) => { const v = m.totals?.find((t) => t.date === d)?.value; return v == null ? null : Math.round(v); };
  return {
    status: c.status, value: r1(c.latest.value), date: c.latest.date,
    prev: c.previous ? r1(c.previous.value) : null, prevDate: c.previous?.date ?? null,
    // From the printed values, so "36.3, was 34.8, +1.5" always adds up. The judgement uses the exact ones.
    diff: c.previous ? r1(r1(c.latest.value) - r1(c.previous.value)) : null, pct: c.pct, days: c.days,
    total: total(c.latest.date), prevTotal: total(c.previous?.date),
    markPct: c.mark?.pct ?? null, markBy: c.mark?.by ?? null,
  };
}

export function powerRetestsFrom(cmj: CmjTest[], imtp: ImtpTest[], pairs: Partial<Record<MetricKey, Array<[number, number]>>> = {}): PowerRetests {
  // The population only picks the reference group, which is not read here. The team's repeat-test pairs set the noise.
  const tag = (x: ProfileMetricInput | null | undefined) => { if (x?.noiseMetric && pairs[x.noiseMetric]) x.pairs = pairs[x.noiseMetric]; return x; };
  const m = cmjMetrics(cmj, "male_football").map((x) => tag(x)!);
  const shares = imtp.filter((t) => t.short && t.relPeakForceNkg != null).sort((a, b) => b.date.localeCompare(a.date));
  const before = shares.find((t) => t.date < shares[0].date);
  return {
    pullNkg: read(tag(imtpMetric(imtp, "male_football"))),
    jumpWkg: read(m.find((x) => x.key === "cmj_power")),
    jumpCm: read(m.find((x) => x.key === "cmj_height")),
    share200: before ? { now: Math.round(shares[0].short!.pct200), prev: Math.round(before.short!.pct200), prevDate: before.date } : null,
  };
}
