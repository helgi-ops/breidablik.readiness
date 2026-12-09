/**
 * Tests for loadVerdict (the Load Intelligence explainability synthesis).
 *
 * The band comes ONLY from the load-spike engine (lib/micropulse/spike); the other signals are tiles and named
 * context. Inputs here are real engine outputs on synthetic histories, so the mapping is tested end to end.
 */
import { describe, it, expect } from "vitest";
import { computeLoadVerdict, type LoadVerdictInput } from "../loadVerdict";
import { computePlayerSpike, type SpikeDay } from "../spike";

const TODAY = "2026-12-09";
const DAY = 86_400_000;
const back = (i: number) => new Date(Date.parse(`${TODAY}T00:00:00Z`) - i * DAY).toISOString().slice(0, 10);
/** 63 days, 5 sessions a week at `base` (with an optional weekly swing), last 7 days at `acute`. */
function hist(base: number, acute: number, swing = [1, 1.1, 0.9]): SpikeDay[] {
  const out: SpikeDay[] = [];
  for (let i = 62; i >= 0; i--) {
    if (i % 7 === 5 || i % 7 === 6) continue;
    const v = i < 7 ? acute : base * swing[Math.floor(i / 7) % swing.length];
    out.push({ date: back(i), values: { player_load: v, hsr: v / 2 } });
  }
  return out;
}
const spikeOf = (base: number, acute: number) => computePlayerSpike(hist(base, acute), TODAY, ["player_load", "hsr"]);
const v = (input: Partial<LoadVerdictInput>) => computeLoadVerdict({ subject: { name: "Anton" }, ...input });

describe("loadVerdict — band is the spike engine's", () => {
  it("in line → SUSTAINABLE", () => expect(v({ spike: spikeOf(400, 400) }).band).toBe("SUSTAINABLE"));
  it("a jump beyond his own swing → SPIKING, drivers named from the engine", () => {
    const r = v({ spike: spikeOf(400, 800) });
    expect(r.band).toBe("SPIKING");
    expect(r.drivers.map((d) => d.signal)).toEqual(expect.arrayContaining(["player_load", "hsr"]));
    expect(r.sentence.EN).toMatch(/^Anton — Load spike/);
  });
  it("well below usual → UNDER", () => expect(v({ spike: spikeOf(400, 150) }).band).toBe("UNDER"));
  it("not enough sessions → SUSTAINABLE with low confidence (never a fake spike)", () => {
    const r = v({ spike: computePlayerSpike(hist(400, 900).slice(-6), TODAY) });
    expect(r.band).toBe("SUSTAINABLE");
    expect(r.confidence.level).toBe("low");
  });
  it("no spike reading → SUSTAINABLE, low confidence, plain sentence", () => {
    const r = v({});
    expect(r.band).toBe("SUSTAINABLE");
    expect(r.confidence.level).toBe("low");
  });
});

describe("loadVerdict — the other signals are context, never the band", () => {
  it("a ≥2 SD braking burst on an in-line week stays SUSTAINABLE but is named and tiled HIGH", () => {
    const r = v({ spike: spikeOf(400, 400), braking: { value: 140, z: 3.1 }, hsr: { value: 545, z: 1.8 } });
    expect(r.band).toBe("SUSTAINABLE");
    expect(r.drivers[0].signal).toBe("braking");
    expect(r.components.find((c) => c.key === "braking")?.band).toBe("HIGH");
  });
  it("metabolic power is only named at z ≥ 1.5", () => {
    expect(v({ spike: spikeOf(400, 400), metabolic: { value: 11, z: 1.2 } }).drivers.some((d) => d.signal === "metabolic")).toBe(false);
  });
  it("the spike tile carries the lead metric's ratio", () => {
    const t = v({ spike: spikeOf(400, 800) }).components.find((c) => c.key === "spike")!;
    expect(t.band).toBe("HIGH");
    expect(t.value).toBeGreaterThanOrEqual(1.5);
    expect(t.label.EN).toMatch(/^Spike · /);
  });
  it("confidence: coverage from tiles, level + baseline from the engine", () => {
    const r = v({ spike: spikeOf(400, 400), braking: { value: 1, z: 0 }, hsr: { value: 1, z: 0 }, hid: { value: 1, z: 0 } });
    expect(r.confidence.coverage).toBe(0.5);
    expect(r.confidence.baselineDays).toBeGreaterThanOrEqual(8);
    expect(["moderate", "high"]).toContain(r.confidence.level);
  });
});
