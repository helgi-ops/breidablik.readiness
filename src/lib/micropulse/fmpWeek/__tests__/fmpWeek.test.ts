import { describe, it, expect } from "vitest";
import { buildMovementPage, mondayOf, type MpPlayerRef, type MpRow } from "@/lib/micropulse/fmpWeek";
import type { FmpValues } from "@/lib/micropulse/sessionEnough";

const MATCH: FmpValues = { runHigh: 100, runMed: 800, dynHigh: 600, dynMed: 1000 };
const scaled = (s: number): FmpValues => ({ runHigh: MATCH.runHigh! * s, runMed: MATCH.runMed! * s, dynHigh: MATCH.dynHigh! * s, dynMed: MATCH.dynMed! * s });
const players: MpPlayerRef[] = ["a", "b", "c", "d"].map((id) => ({ playerId: id, name: id.toUpperCase(), matchRef: MATCH, refSource: "own" }));
const day = (date: string, share: number, dur = 80, ids = ["a", "b", "c", "d"]): MpRow[] =>
  ids.map((id) => ({ playerId: id, date, fmp: scaled(share), durationMin: dur }));

// Week of Mon 2026-10-19; prior weeks start 2026-10-12, 10-05, 09-28, 09-21.
const THU = "2026-10-22";

describe("Load Intelligence movement profile (shown, not judged)", () => {
  it("monday-based weeks", () => {
    expect(mondayOf(THU)).toBe("2026-10-19");
    expect(mondayOf("2026-10-25")).toBe("2026-10-19");
    expect(mondayOf("2026-10-19")).toBe("2026-10-19");
  });

  it("the day = % of each player's own match; the week = sum ÷ own match", () => {
    const rows = [...day("2026-10-20", 0.5), ...day("2026-10-21", 0.3), ...day(THU, 0.4)];
    const p = buildMovementPage({ date: THU, players, rows, matchDates: [] });
    expect(p.state).toBe("ok");
    expect(p.day?.profile?.bands.every((b) => b.pctOfMatch === 40)).toBe(true);
    expect(p.day?.profile?.players).toBe(4);
    expect(p.week?.sessions).toBe(3);
    expect(p.week?.bands.every((b) => b.soFarX === 1.2)).toBe(true);
    expect(p.week?.days.map((d) => !!d.profile)).toEqual([false, true, true, true, false, false, false]);
    expect(p.week?.days.slice(4).every((d) => d.after)).toBe(true);
  });

  it("days after the chosen day are not counted", () => {
    const rows = [...day("2026-10-20", 0.5), ...day(THU, 0.4), ...day("2026-10-23", 0.9)];
    const p = buildMovementPage({ date: THU, players, rows, matchDates: [] });
    expect(p.week?.bands[0].soFarX).toBe(0.9);
  });

  it("a match day counts in the week and is marked", () => {
    const rows = [...day("2026-10-20", 0.5), ...day("2026-10-21", 1.0)];
    const p = buildMovementPage({ date: "2026-10-21", players, rows, matchDates: ["2026-10-21"] });
    expect(p.day?.isMatch).toBe(true);
    expect(p.week?.matches).toBe(1);
    expect(p.week?.sessions).toBe(1);
    expect(p.week?.bands[0].soFarX).toBe(1.5);
  });

  it("usual by this weekday and full week come from the previous weeks (median, ≥2 weeks)", () => {
    const prior = (ws: string, s: number) => [...day(ws, s), ...day(addD(ws, 2), s), ...day(addD(ws, 4), s)]; // Mon, Wed, Fri
    const rows = [
      ...prior("2026-10-12", 0.5), ...prior("2026-10-05", 0.4), ...prior("2026-09-28", 0.6),
      ...day("2026-10-20", 0.5),
    ];
    const p = buildMovementPage({ date: "2026-10-21", players, rows, matchDates: [] });
    const b = p.week!.bands[0];
    expect(p.week?.prior.length).toBe(3);
    // 2026-10-21 is a Wednesday: by then Mon + Wed count → median(1.0, 0.8, 1.2); full week = 3 sessions each.
    expect(b.usualByNowX).toBe(1);
    expect(b.usualWeekX).toBe(1.5);
    expect(b.soFarX).toBe(0.5);
  });

  it("one previous week is not a 'usual'", () => {
    const rows = [...day("2026-10-12", 0.5), ...day("2026-10-20", 0.5)];
    const p = buildMovementPage({ date: "2026-10-21", players, rows, matchDates: [] });
    expect(p.week?.prior.length).toBe(1);
    expect(p.week?.bands[0].usualByNowX).toBeNull();
  });

  it("shortened sessions are shown but left out of the day's squad median", () => {
    const rows = [...day(THU, 0.4), { playerId: "e", date: THU, fmp: scaled(0.05), durationMin: 30 }];
    const withE = [...players, { playerId: "e", name: "E", matchRef: MATCH, refSource: "team" as const }];
    const p = buildMovementPage({ date: THU, players: withE, rows, matchDates: [] });
    expect(p.day?.players.find((x) => x.playerId === "e")?.partial).toBe(true);
    expect(p.day?.profile?.players).toBe(4);
    expect(p.day?.profile?.bands[0].pctOfMatch).toBe(40);
  });

  it("fewer than 3 players = no squad picture, no data in the week = no_data", () => {
    const thin = buildMovementPage({ date: THU, players, rows: day(THU, 0.4, 80, ["a", "b"]), matchDates: [] });
    expect(thin.day?.profile).toBeNull();
    expect(thin.week?.bands[0].soFarX).toBeNull();
    const none = buildMovementPage({ date: THU, players, rows: day("2026-10-12", 0.4), matchDates: [] });
    expect(none.state).toBe("no_data");
  });
});

function addD(iso: string, d: number) { return new Date(Date.parse(`${iso}T00:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10); }
