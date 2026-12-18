import { describe, expect, it } from "vitest";
import { buildTestVsPitch, percentileOf, pitchPeak, thirdOf, valueAt, type TvpPlayerInput } from "../index";

const TODAY = "2026-12-18";
/** Ten players on a straight line (tests and pitch rise together), then two who break it. */
function squad(): TvpPlayerInput[] {
  const ps: TvpPlayerInput[] = Array.from({ length: 10 }, (_, i) => ({
    id: `p${i}`, name: `Player ${i}`,
    tests: { jump_power: { value: 45 + i, date: "2026-12-02" }, pull_strength: { value: 28 + i, date: "2026-12-04" } },
    pitch: { top_speed: { value: 29 + i * 0.4, n: 40 }, top_accel: { value: 4 + i * 0.1, n: 40 }, top_decel: { value: 5 + i * 0.2, n: 40 } },
  }));
  ps.push({ id: "gym", name: "Gym Strong", tests: { jump_power: { value: 60, date: "2026-12-02" }, pull_strength: { value: 40, date: "2026-12-04" } },
    pitch: { top_speed: { value: 28, n: 40 }, top_accel: { value: 3.9, n: 40 }, top_decel: { value: 4.9, n: 40 } } });
  ps.push({ id: "pitch", name: "Pitch Quick", tests: { jump_power: { value: 44, date: "2026-12-02" }, pull_strength: { value: 27, date: "2026-12-04" } },
    pitch: { top_speed: { value: 34, n: 40 }, top_accel: { value: 5.2, n: 40 }, top_decel: { value: 7.2, n: 40 } } });
  return ps;
}

describe("test vs pitch", () => {
  it("a pitch peak is the middle of the 3 best sessions, from 5 sessions", () => {
    expect(pitchPeak([30, 31, 29, 36.5, 30.5])).toEqual({ value: 31, n: 5 }); // one wrong 36.5 does not set it
    expect(pitchPeak([30, 31, 29, 32])).toBeNull();
  });

  it("ranks and thirds", () => {
    expect(percentileOf([1, 2, 3, 4, 5], 5)).toBe(100);
    expect(percentileOf([1, 2, 3, 4, 5], 1)).toBe(0);
    expect(thirdOf(70)).toBe("top");
    expect(thirdOf(50)).toBe("middle");
    expect(thirdOf(20)).toBe("bottom");
    expect(valueAt([1, 2, 3, 4], 50)).toBe(2.5);
  });

  it("finds the player strong in the tests but not on the pitch, and the reverse", () => {
    const r = buildTestVsPitch(squad(), TODAY);
    const by = (id: string) => r.players.find((p) => p.id === id)!;
    expect(by("gym").group).toBe("gym_ahead");
    expect(by("pitch").group).toBe("pitch_ahead");
    expect(by("p9").group).toBe("both_high");
    expect(by("p0").group).toBe("both_low");
    expect(by("p5").group).toBe("in_line");
    expect(r.counts.gym_ahead).toBe(1);
    expect(r.verdict.en).toMatch(/^1 player is strong in the tests but not yet on the pitch, and 1 is quick on the pitch/);
    // The nearest step names the weakest pitch measure and where the squad's middle third starts.
    expect(by("gym").step?.en).toMatch(/^Nearest step: .* — the squad's middle third starts at/);
    expect(by("pitch").step?.en).toMatch(/^Nearest step: (jump power|pull strength)/);
    expect(by("gym").confidence).toBe("good");
  });

  it("leaves out old tests and thin GPS, and says why", () => {
    const ps = squad();
    ps.push({ id: "old", name: "Old Test", tests: { jump_power: { value: 50, date: "2025-06-01" } }, pitch: { top_speed: { value: 30, n: 40 }, top_accel: { value: 4.4, n: 40 } } });
    ps.push({ id: "thin", name: "Thin Gps", tests: { jump_power: { value: 50, date: "2026-12-02" } }, pitch: { top_speed: { value: 30, n: 6 } } });
    const r = buildTestVsPitch(ps, TODAY);
    expect(r.players.find((p) => p.id === "old")!.missing?.en).toMatch(/No jump or pull test/);
    expect(r.players.find((p) => p.id === "thin")!.missing?.en).toMatch(/GPS sessions/);
    expect(r.read).toBe(12);
  });

  it("too few players → no read, plain words", () => {
    const r = buildTestVsPitch(squad().slice(0, 4), TODAY);
    expect(r.read).toBe(0);
    expect(r.verdict.en).toMatch(/^Not enough to compare yet/);
  });
});
