import { describe, expect, it } from "vitest";
import { matchPlayerByName, primarySets, sessionToRows, uruDateKey, uruExerciseName, URU_CANONICAL, type UruSession } from "../map";
import { liftIdForSourceName } from "@/lib/micropulse/vbtLoad/loadFromSpeed";

describe("uruExerciseName: URU's lifts land on the names the suggested weight reads", () => {
  it("trap bar and Bulgarian split squat → GymAware's names (liftIdForSourceName finds them)", () => {
    for (const n of ["Trap Bar Deadlift", "Hex bar deadlift", "Trap-bar DL"]) expect(uruExerciseName(n)).toBe(URU_CANONICAL.trapBar);
    for (const n of ["Bulgarian Split Squat", "Rear Foot Elevated Split Squat", "RFESS"]) expect(uruExerciseName(n)).toBe(URU_CANONICAL.bss);
    expect(liftIdForSourceName(uruExerciseName("Trap Bar Deadlift"))).toBe("ex_trap_bar_dl");
    expect(liftIdForSourceName(uruExerciseName("Bulgarian Split Squat"))).toBe("ex_bulgarian_ss");
  });
  it("other lifts keep URU's name", () => {
    expect(uruExerciseName("Back Squat")).toBe("Back Squat");
    expect(uruExerciseName("Deadlift")).toBe("Deadlift");
  });
});

describe("primarySets: other-hand rows (no speed) are dropped, any nesting flattened", () => {
  it("groups of [primary, mirror]", () => {
    const sets = [[{ weight: 20, rep_count: 6, other_hand: false, mean_concentric_speed: 0.6 }, { weight: 20, rep_count: 6, other_hand: true }], [{ weight: 22.5, rep_count: 5, other_hand: false, mean_concentric_speed: 0.55 }]];
    expect(primarySets(sets).map((s) => s.weight)).toEqual([20, 22.5]);
  });
  it("a flat list", () => {
    expect(primarySets([{ weight: 100, rep_count: 3, mean_concentric_speed: 0.7 }])).toHaveLength(1);
  });
});

describe("sessionToRows", () => {
  const session: UruSession = {
    id: 42, name: "MD-4", created_at: "2026-12-05T23:30:00", finished: true,
    exercises: [{ exercise_id: 7, name: "Trap Bar Deadlift", order_id: 1, sets: [[{ weight: 100, rep_count: 3, other_hand: false, mean_concentric_speed: 0.72 }], [{ weight: 110, rep_count: 3, other_hand: false, mean_concentric_speed: null }]] }],
  };
  it("one row per primary set, stable ids, speed as mean velocity, source uru", () => {
    const rows = sessionToRows(session, "p1", "link-1", "Atlantic/Reykjavik");
    expect(rows.map((r) => r.gymaware_set_id)).toEqual(["uru:42:1:0", "uru:42:1:1"]);
    expect(rows[0]).toMatchObject({ player_id: "p1", exercise_name: "Deadlift (Trap Bar)", load_kg: 100, reps: 3, mean_velocity: 0.72, source: "uru", gymaware_athlete_id: "link-1", session_date: "2026-12-05" });
    expect(rows[1].mean_velocity).toBeNull();
  });
  it("UTC is implied without an offset; the date follows the club's time zone", () => {
    expect(uruDateKey("2026-12-05T23:30:00", "Atlantic/Reykjavik")).toBe("2026-12-05");
    expect(uruDateKey("2026-12-05T23:30:00", "Europe/Oslo")).toBe("2026-12-06");
    expect(uruDateKey("2026-12-05T23:30:00+00:00", "Europe/Oslo")).toBe("2026-12-06");
  });
});

describe("matchPlayerByName", () => {
  const players = [{ id: "a", full_name: "Anton Logi Lúðvíksson" }, { id: "b", full_name: "Jón Jónsson" }, { id: "c", full_name: "Jón Jensson" }];
  it("exact name, accents ignored", () => {
    expect(matchPlayerByName("anton logi ludviksson", players)).toMatchObject({ playerId: "a", method: "name" });
  });
  it("first name + last initial only when one player fits", () => {
    expect(matchPlayerByName("Anton Lúðvíks", players)).toMatchObject({ playerId: "a", method: "name_initial" });
    expect(matchPlayerByName("Jón J", players)).toBeNull();
  });
  it("no name → no match", () => {
    expect(matchPlayerByName(null, players)).toBeNull();
  });
});
