import { describe, expect, it } from "vitest";
import type { PostgrestError } from "@supabase/supabase-js";
import { planPreviewWithoutPlayer } from "../planPreview";
import type { MyProfileRow } from "../sessionRows";

const profile = (over: Partial<MyProfileRow> = {}): MyProfileRow => ({
  id: "u1",
  role: "coach",
  team_id: "t1",
  player_id: null,
  display_name: null,
  ...over,
});

describe("planPreviewWithoutPlayer", () => {
  it("gives the view's own row for an account with no player", () => {
    expect(planPreviewWithoutPlayer({ data: profile(), error: null })).toEqual({
      team_id: "t1",
      md_day: "GENERIC",
      day_type: null,
      focus: null,
      title: null,
      plan_json: null,
      coach_message: null,
    });
  });

  it("keeps an empty team empty, as the view does", () => {
    expect(planPreviewWithoutPlayer({ data: profile({ team_id: null }), error: null })?.team_id).toBeNull();
  });

  it("sends an account linked to a player to the view", () => {
    expect(planPreviewWithoutPlayer({ data: profile({ player_id: "p1" }), error: null })).toBeNull();
  });

  it("sends the read to the view when the profile is missing or failed", () => {
    expect(planPreviewWithoutPlayer(null)).toBeNull();
    expect(planPreviewWithoutPlayer({ data: null, error: null })).toBeNull();
    expect(planPreviewWithoutPlayer({ data: profile(), error: { message: "x" } as PostgrestError })).toBeNull();
  });
});
