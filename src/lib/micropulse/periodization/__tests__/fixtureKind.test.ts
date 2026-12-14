import { describe, it, expect } from "vitest";
import { countsTowardSeason, fixtureIsFriendly, fixtureKind } from "../fixtureKind";
import { detectSeasonPhases } from "../index";

describe("fixtureKind", () => {
  it("Lengjubikarinn is a pre-season cup: competitive, but not a season opener", () => {
    const f = { competition: "Lengjubikarinn", isFriendly: false };
    expect(fixtureKind(f)).toBe("preseason_cup");
    expect(fixtureIsFriendly(f)).toBe(false);
    expect(countsTowardSeason(f)).toBe(false);
  });
  it("a league game counts; a friendly doesn't", () => {
    expect(countsTowardSeason({ competition: "Besta deild", isFriendly: false })).toBe(true);
    expect(fixtureKind({ competition: "Æfingaleikur", isFriendly: true })).toBe("friendly");
  });
  it("an unflagged 'Pre-season cup' label is read as a cup, not a friendly", () => {
    expect(fixtureKind({ competition: "Pre-season cup", isFriendly: null })).toBe("preseason_cup");
  });
});

describe("detectSeasonPhases with a pre-season cup", () => {
  it("pre-season ends at the first league game, not the first Lengjubikar game", () => {
    const fixtures = [
      { date: "2027-01-08", competition: "Æfingaleikur", isFriendly: true },
      { date: "2027-01-30", competition: "Lengjubikarinn", isFriendly: false },
      { date: "2027-03-06", competition: "Lengjubikarinn", isFriendly: false },
      { date: "2027-04-03", competition: "Besta deild", isFriendly: false },
      { date: "2027-04-10", competition: "Besta deild", isFriendly: false },
    ];
    const phases = detectSeasonPhases(fixtures, "2026-12-01");
    const pre = phases.find((p) => p.key === "preseason");
    const comp = phases.find((p) => p.key === "competitive");
    expect(pre?.end).toBe("2027-04-03");
    expect(comp?.start).toBe("2027-04-03");
    expect(comp?.matches).toBe(2);
  });
});
