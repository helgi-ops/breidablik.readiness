import { describe, it, expect } from "vitest";
import { buildMovementPage, type MpPlayerRef, type MpRow } from "@/lib/micropulse/fmpWeek";
import { dayHeadline, weekCountText, fmtDur, fmtX } from "@/lib/micropulse/fmpWeek/text";

const M = { runHigh: 100, runMed: 800, dynHigh: 600, dynMed: 1000 };
const players: MpPlayerRef[] = ["a", "b", "c"].map((id) => ({ playerId: id, name: id, matchRef: M, refSource: "own" }));
const rows = (date: string): MpRow[] => players.map((p) => ({ playerId: p.playerId, date, fmp: { runHigh: 10, runMed: 400, dynHigh: 240, dynMed: 650 }, durationMin: 80 }));

describe("movement-profile sentences (screen + PDF share them)", () => {
  it("names the band closest to a match and the furthest", () => {
    const p = buildMovementPage({ date: "2026-10-22", players, rows: rows("2026-10-22"), matchDates: [] });
    expect(dayHeadline(p, "EN")).toBe("Thursday 22 Oct: closest to a match in moderate speed changes and turns (65%), furthest in fast running in a line (10%).");
    expect(dayHeadline(p, "IS")).toMatch(/^Fimmtudagur.*næst leik í miðlungs hraðabreytingum|^Fimmtudagur.*næst leik í miðlungs/);
  });
  it("a match day says so", () => {
    const p = buildMovementPage({ date: "2026-10-24", players, rows: rows("2026-10-24"), matchDates: ["2026-10-24"] });
    expect(dayHeadline(p, "EN")).toBe("Saturday 24 Oct was a match day.");
  });
  it("counts and formats", () => {
    expect(weekCountText(3, 1, "EN")).toBe("3 sessions and 1 match");
    expect(weekCountText(1, 0, "IS")).toBe("1 æfing");
    expect(fmtDur(274)).toBe("4:34");
    expect(fmtX(1.25)).toBe("1.3×");
    expect(fmtX(null)).toBe("-");
  });
});
