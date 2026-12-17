import { describe, expect, it } from "vitest";
import type { DsiOverview, DsiOverviewPlayer } from "../dsiOverview";
import { dsiPowerTipFor, dsiPowerTips, tipAgainst, tipChange, tipLine, tipWhy } from "../dsiPowerTip";
import type { PowerLevel } from "../relPower";

const player = (id: string, ratio: number, heavyLift: DsiOverviewPlayer["heavyLift"], tier: DsiOverviewPlayer["tier"] = "concurrent") =>
  ({ playerId: id, name: id, ratio, ratioFine: ratio, tier, heavyLift }) as DsiOverviewPlayer;
const overview = (rows: Array<[DsiOverviewPlayer, PowerLevel | null, PowerLevel | null]>) => ({
  today: "2026-12-17", players: rows.map(([p]) => p), cutoffsFine: { lower: 0.762, upper: 0.8 },
  power: { team: { n: 20, pullNkg: 31.6, jumpWkg: 54.6 }, rows: rows.map(([p, strength, power]) => ({ playerId: p.playerId, strength, power, pullNkg: strength === "below" ? 30.1 : 37.6, jumpWkg: power === "below" ? 46.8 : 59.5 })) },
}) as unknown as DsiOverview;
const one = (heavyLift: DsiOverviewPlayer["heavyLift"], s: PowerLevel | null, w: PowerLevel | null) => {
  const p = player("A", 0.7, heavyLift);
  return dsiPowerTipFor(p, overview([[p, s, w]]));
};

describe("dsiPowerTip", () => {
  it("opposite when DSI does the other thing, silent when it leaves the lift, nothing when they agree", () => {
    expect(one("lighter", "below", "above")).toMatchObject({ gap: "strength", kind: "opposite" });
    expect(one("heavier", "above", "below")).toMatchObject({ gap: "power", kind: "opposite" });
    expect(one("unchanged", "above", "below")).toMatchObject({ gap: "power", kind: "silent" });
    expect(one("kept_fast_rfd", "above", "below")).toMatchObject({ gap: "power", kind: "silent" });
    expect(one("lighter", "above", "below")).toBeNull();
    expect(one("heavier", "below", "above")).toBeNull();
    expect(one("heavier_strength_first", "below", "above")).toBeNull();
  });

  it("needs a clear profile and a DSI read", () => {
    expect(one("lighter", "below", "middle")).toBeNull();
    expect(one("lighter", "middle", "above")).toBeNull();
    expect(one("lighter", null, "above")).toBeNull();
    const p = player("A", 0.7, "lighter", null);
    expect(dsiPowerTipFor(p, overview([[p, "below", "above"]]))).toBeNull();
  });

  it("words: opposite first, what would change it, and a close DSI call is said", () => {
    const o = overview([[player("Near", 0.8, "unchanged"), "above", "below"], [player("Far", 0.73, "lighter", "ballistic"), "below", "above"]]);
    const [a, b] = dsiPowerTips(o);
    expect([a.p.name, b.p.name]).toEqual(["Far", "Near"]);
    expect(tipWhy(a, o, "EN")).toBe("DSI 0.73 makes the heavy lift lighter and fast, but per kg strength is what is behind: pull 30.1 N/kg (team's middle 31.6), jump power 59.5 W/kg (middle 54.6).");
    expect(tipChange(a, o, "EN")).toBe("The tip goes away when the pull is over 30.6 N/kg.");
    expect(tipChange(b, o, "EN")).toMatch(/over 52\.6 W\/kg\. DSI is close to a third's edge \(0\.80\)/);
    expect(tipAgainst(a, o, "EN")).toBeNull();
    const slow = { ...o, shortTeam: { n: 20, pct100: 34, pct200: 63, relNkg: 32 } } as DsiOverview;
    const withShort = (t: typeof a, pct200: number) => ({ ...t, p: { ...t.p, short: { pct200 } } }) as typeof a;
    expect(tipAgainst(withShort(a, 50), slow, "EN")).toMatch(/only 50% of the strength .* speaks for fast work too/);
    expect(tipAgainst(withShort(a, 60), slow, "EN")).toBeNull();
    expect(tipAgainst(withShort(b, 75), slow, "EN")).toMatch(/already fast/);
    const near = overview([[player("A", 0.73, "lighter", "ballistic"), "below", "above"]]);
    near.power.rows[0].pullNkg = 30.6;
    expect(tipChange(dsiPowerTips(near)[0], near, "EN")).toMatch(/A close call/);
    expect(tipLine(b, o, "IS")).toMatch(/lætur þungu lyftuna óbreytta, en á kg er það aflið sem er á eftir/);
  });
});
