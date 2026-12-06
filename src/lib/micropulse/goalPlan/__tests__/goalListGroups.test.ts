/** The coach's goal list grouped by status (2026-12-06): waiting → running → on hold → closed. */
import { describe, expect, it } from "vitest";
import { GOAL_LIST_GROUPS, goalListGroup, type GoalPlanStatus } from "../requests";

describe("goal list groups", () => {
  it("every status lands in one group", () => {
    const by: Record<GoalPlanStatus, string> = {
      requested: "waiting", approved: "running", paused: "on_hold", declined: "closed", cancelled: "closed", completed: "closed",
    };
    for (const [status, group] of Object.entries(by)) expect(goalListGroup(status as GoalPlanStatus)).toBe(group);
  });
  it("in the coach's order, each with both languages", () => {
    expect(GOAL_LIST_GROUPS.map((g) => g.key)).toEqual(["waiting", "running", "on_hold", "closed"]);
    for (const g of GOAL_LIST_GROUPS) { expect(g.label.en).toBeTruthy(); expect(g.label.is).toBeTruthy(); }
  });
});
