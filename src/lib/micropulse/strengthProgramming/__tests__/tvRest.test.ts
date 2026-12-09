/**
 * Rest times on the Gym by goal TV (the coach's call, 2026-12-09: "the rests are missing in French contrast and
 * contrast, and MD-2, MD-1 and MD-5"). A block done in rounds says its rounds and rests once; every other exercise
 * says its own rest; the warm-up none.
 */
import { describe, expect, it } from "vitest";
import { displayBlocks, restSpoken } from "../goalDisplay";
import { restLabel, restUpperSeconds, roundsFromRests, roundsLine } from "../restWords";
import type { SessionBlock, StrengthSession } from "../types";

const ex = (id: string, sets: number, rest: string, extra: Record<string, unknown> = {}) =>
  ({ exerciseId: id, nameEN: id, nameIS: id, category: "PLYOMETRIC", dose: { sets, reps: "3", intensity: "", rest, cue: "" }, ...extra });
const block = (type: SessionBlock["type"], exercises: ReturnType<typeof ex>[]): SessionBlock =>
  ({ id: type, titleEN: type, titleIS: type, type, exercises } as unknown as SessionBlock);
const session = (blocks: SessionBlock[]) => ({ playerId: "p", mdContext: "MD-4", blocks } as unknown as StrengthSession);

describe("rest times on the TV", () => {
  it("says a rest plainly in both languages", () => {
    expect(restSpoken("30s", "EN")).toBe("30 s");
    expect(restSpoken("2-3 min", "EN")).toBe("2–3 min");
    expect(restSpoken("20-30s", "IS")).toBe("20–30 sek");
    expect(restSpoken("90s", "IS")).toBe("90 sek");
    expect(restSpoken("", "EN")).toBeNull();
  });

  it("French contrast: rounds, the step and the rest between rounds said once on the block", () => {
    const [b] = displayBlocks(session([block("FRENCH_CONTRAST", [ex("a", 3, "30s"), ex("b", 3, "30s"), ex("c", 3, "30s"), ex("d", 3, "3 min")])]), "EN");
    expect(b.rounds).toBe("3 rounds · 30 s between exercises · 3 min between rounds");
    expect(b.items.every((i) => !i.restText)).toBe(true);
    const [is] = displayBlocks(session([block("FRENCH_CONTRAST", [ex("a", 2, "30s"), ex("b", 2, "2-3 min")])]), "IS");
    expect(is.rounds).toBe("2 hringir · 30 sek milli æfinga · 2–3 mín milli hringja");
  });

  it("a lift added after the round (a goal plan's) keeps its own rest; the round ends where the step changes", () => {
    const [b] = displayBlocks(session([block("FRENCH_CONTRAST", [ex("a", 3, "30s"), ex("b", 3, "3 min"), ex("rdl", 2, "90s-2 min")])]), "EN");
    expect(b.rounds).toBe("3 rounds · 30 s between exercises · 3 min between rounds");
    expect(b.items.map((i) => i.restText ?? null)).toEqual([null, null, "rest 90 s–2 min"]);
  });

  it("straight sets say their rest; the warm-up says none", () => {
    const out = displayBlocks(session([block("PREP", [ex("pogo", 2, "30s")]), block("COMPOUND", [ex("cluster", 4, "2-3 min")]), block("POSTERIOR", [ex("nordic", 4, "90s")])]), "IS");
    expect(out.map((b) => b.rounds ?? null)).toEqual([null, null, null]);
    expect(out.map((b) => b.items[0].restText ?? null)).toEqual([null, "hvíld 2–3 mín", "hvíld 90 sek"]);
  });
});

describe("rests of a sent session (the main TV, 2026-12-09)", () => {
  it("reads the longest rest a written rest allows", () => {
    expect(restUpperSeconds("20-30s")).toBe(30);
    expect(restUpperSeconds("2-3 min")).toBe(180);
    expect(restUpperSeconds("90s")).toBe(90);
    expect(restUpperSeconds("")).toBeNull();
  });

  it("a short step then a longer rest is a round; two straight-set lifts are not", () => {
    const r = roundsFromRests([{ rest: "30s", sets: 3 }, { rest: "2-3 min", sets: 3 }], { shortStep: true });
    expect(r && roundsLine(r, "IS")).toBe("3 hringir · 30 sek milli æfinga · 2–3 mín milli hringja");
    expect(roundsFromRests([{ rest: "90s", sets: 4 }, { rest: "90s", sets: 4 }], { shortStep: true })).toBeNull();
    expect(roundsFromRests([{ rest: "3 min", sets: 3 }, { rest: "90s", sets: 3 }], { shortStep: true })).toBeNull();
    expect(restLabel("90s", "EN")).toBe("rest 90 s");
  });
});
