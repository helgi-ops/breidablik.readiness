import { describe, expect, it } from "vitest";
import { buildClubEvidence, findingKey, gapInterval, wilson, type EvidenceCase, type EvidenceQuality, type EvidenceStatus, type EvidenceStyle } from "../clubEvidence";

let n = 0;
const mk = (quality: EvidenceQuality, style: EvidenceStyle, status: EvidenceStatus, retest: string | null = "2027-02-08"): EvidenceCase =>
  ({ playerId: `p${++n}`, name: `Player ${n}`, quality, style, status, startDate: "2026-12-14", retestDate: status === "no_retest" ? null : retest });
const many = (k: number, q: EvidenceQuality, s: EvidenceStyle, st: EvidenceStatus, retest: string) => Array.from({ length: k }, () => mk(q, s, st, retest));

describe("the club's own evidence", () => {
  it("Wilson and the gap interval behave", () => {
    const [lo, hi] = wilson(4, 5);
    expect(lo).toBeGreaterThan(0.4); expect(hi).toBeLessThan(1);
    expect(gapInterval(9, 10, 1, 10)[0]).toBeGreaterThan(0); // 90% vs 10% with 10 each: clear
    expect(gapInterval(3, 5, 1, 5)[0]).toBeLessThan(0); // 60% vs 20% with 5 each: could be chance
  });

  it("collecting: running goals only, with the first retest date", () => {
    const r = buildClubEvidence([mk("max_strength", "low_and_slow", "no_retest"), mk("explosive", "efficient", "no_retest")], { today: "2026-12-18" });
    expect(r.findings).toHaveLength(0);
    expect(r.totals).toMatchObject({ goals: 2, judged: 0, running: 2, nextRetest: "2027-02-08" });
    expect(r.verdict.en).toBe("Collecting: 2 goals running, none retested yet — the first retests are due from 8 February.");
  });

  it("one round is never enough, however big the gap", () => {
    const r = buildClubEvidence([...many(5, "max_strength", "low_and_slow", "achieved", "2027-02-08"), ...many(5, "explosive", "low_and_slow", "no_change", "2027-02-08")], { today: "2027-02-20" });
    expect(r.cells.every((c) => !c.readable)).toBe(true);
    expect(r.findings).toHaveLength(0);
    expect(r.verdict.en).toMatch(/^No club finding yet: 10 goals judged from 1 retest round/);
  });

  it("two rounds, same jump style: which goal worked better, with its counts", () => {
    const cases = [
      ...many(3, "max_strength", "low_and_slow", "achieved", "2027-02-08"), ...many(2, "max_strength", "low_and_slow", "achieved", "2027-04-12"),
      ...many(1, "max_strength", "low_and_slow", "partly", "2027-04-12"),
      ...many(1, "explosive", "low_and_slow", "achieved", "2027-02-08"), ...many(2, "explosive", "low_and_slow", "no_change", "2027-02-08"),
      ...many(3, "explosive", "low_and_slow", "no_change", "2027-04-12"),
    ];
    const r = buildClubEvidence(cases, { today: "2027-04-20" });
    expect(r.findings).toHaveLength(1);
    const f = r.findings[0];
    expect(f.key).toBe(findingKey("same_style", { quality: "max_strength", style: "low_and_slow" }, { quality: "explosive", style: "low_and_slow" }));
    expect(f.better).toMatchObject({ quality: "max_strength", improved: 5, judged: 6 });
    expect(f.worse).toMatchObject({ quality: "explosive", improved: 1, judged: 6 });
    expect(f.text.en).toBe("At our club, low-and-slow jumpers improved more on a max strength goal (5 of 6) than on explosive power (1 of 6).");
    expect(f.text.is).toBe("Hjá okkur bættu lágir og hægir stökkvarar sig meira á markmiði í hámarksstyrk (5 af 6) en í sprengikrafti (1 af 6).");
    expect(["clear", "leaning"]).toContain(f.strength);
  });

  it("a coach's decision follows the finding; one the data no longer shows is listed as stale", () => {
    const cases = [
      ...many(3, "max_strength", "low_output", "achieved", "2027-02-08"), ...many(3, "max_strength", "low_output", "achieved", "2027-04-12"),
      ...many(3, "max_strength", "efficient", "no_change", "2027-02-08"), ...many(3, "max_strength", "efficient", "worse", "2027-04-12"),
    ];
    const key = findingKey("same_goal", { quality: "max_strength", style: "low_output" }, { quality: "max_strength", style: "efficient" });
    const text = { en: "x", is: "x" };
    const r = buildClubEvidence(cases, { today: "2027-04-20", decisions: [
      { findingKey: key, decision: "accepted", reason: "matches what we see", decidedAt: "2027-04-21T10:00:00Z", byName: null, text },
      { findingKey: "style:efficient:acceleration|top_speed", decision: "rejected", reason: "too few", decidedAt: "2027-03-01T10:00:00Z", byName: null, text },
    ] });
    expect(r.findings[0].key).toBe(key);
    expect(r.findings[0].strength).toBe("clear");
    expect(r.findings[0].decision?.decision).toBe("accepted");
    expect(r.staleDecisions.map((d) => d.findingKey)).toEqual(["style:efficient:acceleration|top_speed"]);
  });
});
