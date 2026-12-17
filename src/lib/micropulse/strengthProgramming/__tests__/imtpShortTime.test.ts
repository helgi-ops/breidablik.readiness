import { describe, expect, it } from "vitest";
import type { DsiCoverageInput } from "../deriveDsi";
import { buildDsiOverview, imtpForceTimeFor } from "../dsiOverview";
import { shareLine, shareNote, shortChange, shortHeadline, shortLine, shortRows } from "../imtpShortText";
import { IMTP_NET_100, IMTP_NET_200, IMTP_NET_PEAK, imtpShortFromRows, shortTimeReads } from "../imtpShortTime";

const TODAY = "2026-12-16";
const row = (trial_number: number, metric_code: string, value: number, limb = "Trial") => ({ trial_number, metric_code, value, limb });
const pull = (n: number, peak: number, f100: number, f200: number) => [row(n, IMTP_NET_PEAK, peak), row(n, IMTP_NET_100, f100), row(n, IMTP_NET_200, f200)];

describe("imtpShortFromRows", () => {
  it("takes each pull against its own peak, then the mean", () => {
    expect(imtpShortFromRows([...pull(0, 2000, 400, 1000), ...pull(1, 1000, 400, 700), row(1, IMTP_NET_200, 1, "Left")]))
      .toEqual({ pct100: 30, pct200: 60, lo200: 50, hi200: 70, net100N: 400, net200N: 850, netPeakN: 1500, pulls: 2 });
  });
  it("leaves out a pull without all three values; none left → null", () => {
    expect(imtpShortFromRows([...pull(0, 2000, 400, 1000), row(1, IMTP_NET_PEAK, 1900)])!.pulls).toBe(1);
    expect(imtpShortFromRows([row(0, IMTP_NET_PEAK, 1900)])).toBeNull();
    expect(imtpShortFromRows(pull(0, 0, 1, 1))).toBeNull();
  });
});

const P = (pct200: number, rel: number, date = "2026-12-04"): DsiCoverageInput => ({
  cmjPeakForceN: null, imtpPeakForceN: 2800, imtpTestDate: date, imtpRelNkg: rel, imtpTrialCount: 3,
  imtpShort: imtpShortFromRows(pull(0, 2000, pct200 * 10, pct200 * 20)),
});
// Middle: 60 % and 32 N/kg.
const team = new Map<string, DsiCoverageInput>([
  ["slow", P(35, 37)], ["fast", P(79, 28)], ["mid", P(60, 32)], ["near", P(53, 31.5)], ["both", P(45, 30)], ["strong", P(70, 36)], ["mid2", P(61, 32)], ["old", P(5, 5, "2025-06-01")],
]);

describe("shortTimeReads", () => {
  const { team: t, reads } = shortTimeReads(team, TODAY);
  const g = (id: string) => reads.get(id)?.group;

  it("reads against the team's middle and names only clear gaps", () => {
    expect(t).toMatchObject({ n: 7, pct200: 60, relNkg: 32 });
    expect([g("slow"), g("fast"), g("both"), g("near"), g("mid"), g("strong")]).toEqual(["sooner", "strength", "both", "none", "none", "none"]);
    expect(reads.has("old")).toBe(false); // older than 12 months
  });
  it("says what would put the player on the middle", () => {
    expect(reads.get("slow")).toMatchObject({ needAt200N: 500, needNkg: null });
    expect(shortChange(reads.get("slow")!, "EN")).toBe("To the team's middle: about 500 N more at 0.2 s.");
    expect(shortChange(reads.get("both")!, "IS")).toBe("Að miðju liðsins: um 300 N meira við 0,2 sek. og 2,0 N/kg meira í toginu.");
    expect(shortChange(reads.get("slow")!, "IS")).toBe("Að miðju liðsins: um 500 N meira við 0,2 sek.");
    expect(shortChange(reads.get("near")!, "EN")).toBe("");
  });
  it("no read under four tested players", () => {
    expect(shortTimeReads(new Map([...team].slice(0, 3)), TODAY).team).toBeNull();
  });
  it("gives Total Player Analysis the same share, read and team middle as the DSI page", () => {
    const ft = imtpForceTimeFor("slow", team, TODAY)!;
    expect(ft).toMatchObject({ share: { pct200: 35 }, short: { group: "sooner" }, shortTeam: { pct200: 60 } });
    expect(imtpForceTimeFor("old", team, TODAY)).toMatchObject({ share: { pct200: 5 }, short: null });
  });
  it("gives the share for every pull test, also one too old for the team read", () => {
    const o = buildDsiOverview(team, [...team.keys()].map((id) => ({ id, full_name: id })), TODAY);
    const p = (id: string) => o.players.find((x) => x.playerId === id)!;
    expect(p("old")).toMatchObject({ short: null, imtpShare: { pct200: 5 } });
    expect(shareLine(p("slow").imtpShare!, "EN")).toBe("Of max force: 18% at 0.1 s · 35% at 0.2 s");
    expect(shareNote(o, "IS")).toContain("Miðja liðsins: 30% við 0,1 s og 60% við 0,2 s.");
  });
  it("is carried by the overview and changes nothing in the heavy-lift rule", () => {
    const roster = [...team.keys()].map((id) => ({ id, full_name: id }));
    const o = buildDsiOverview(team, roster, TODAY);
    expect(shortRows(o).map((p) => p.playerId)).toEqual(["slow", "fast", "both", "near", "mid", "mid2", "strong"]);
    expect(shortHeadline(o, "EN")).toBe("The team's middle: 60% of the strength is reached in the first 0.2 s. Clear gaps: reach it sooner 1, more strength 1, both 1.");
    expect(shortLine(o.players.find((p) => p.playerId === "slow")!.short!, o.shortTeam!, "IS")).toBe("35% af styrknum á fyrstu 0,2 sek. (miðja liðsins 60%), tog 37,0 N/kg (miðjan 32,0).");
    const bare = new Map([...team].map(([k, v]) => [k, { ...v, imtpShort: null }]));
    const lift = (x: typeof o) => x.players.map((p) => [p.playerId, p.heavyLift]);
    expect(lift(buildDsiOverview(bare, roster, TODAY))).toEqual(lift(o));
    expect(buildDsiOverview(bare, roster, TODAY).shortTeam).toBeNull();
  });
});
