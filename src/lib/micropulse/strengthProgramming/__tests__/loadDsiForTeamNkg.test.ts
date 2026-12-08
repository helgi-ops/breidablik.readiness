/**
 * loadDsiForTeam (brief §4a, 2026-11-23): the mid-thigh pull per kg comes from VALD's ISO_BM_REL_FORCE_PEAK only — its
 * sibling ISO_BW_REL_FORCE_PEAK is × body weight (about 2.6, not 26) and must never be averaged in — and only from the
 * same test as the peak force. The peak force itself is unchanged by the extra rows.
 */
import { describe, expect, it } from "vitest";
import { loadDsiForTeam } from "../loadDsiForTeam";

const row = (pid: string, test: string, date: string, code: string, value: number, limb = "Trial") =>
  ({ microplayer_id: pid, raw_test_id: test, test_timestamp: `${date}T09:00:00Z`, metric_code: code, limb, value });

function sbWith(imtp: unknown[]) {
  const chain = (table: string) => {
    const data = table === "players" ? [{ id: "p1" }, { id: "p2" }] : table === "vald_test_metrics" ? imtp : [];
    const c: Record<string, unknown> = {};
    for (const k of ["select", "eq", "neq", "in", "order"]) c[k] = () => c;
    c.range = () => Promise.resolve({ data, error: null });
    c.then = (res: (v: unknown) => unknown) => Promise.resolve({ data, error: null }).then(res);
    return c;
  };
  return { from: chain };
}

describe("IMTP N/kg in the team read", () => {
  it("BM code only, same test as the peak force; peak force unchanged", async () => {
    const map = await loadDsiForTeam(sbWith([
      row("p1", "t2", "2026-11-01", "PEAK_VERTICAL_FORCE", 2400),
      row("p1", "t2", "2026-11-01", "PEAK_VERTICAL_FORCE", 2600),
      row("p1", "t2", "2026-11-01", "ISO_BM_REL_FORCE_PEAK", 30),
      row("p1", "t2", "2026-11-01", "ISO_BM_REL_FORCE_PEAK", 32),
      row("p1", "t2", "2026-11-01", "ISO_BW_REL_FORCE_PEAK", 3.1),
      row("p1", "t1", "2026-06-01", "PEAK_VERTICAL_FORCE", 2000),
      // p2: per-kg only on an older test than the peak force → not used.
      row("p2", "t4", "2026-11-02", "PEAK_VERTICAL_FORCE", 2200),
      row("p2", "t3", "2026-05-02", "ISO_BM_REL_FORCE_PEAK", 25),
    ]), "team");
    expect(map.get("p1")).toMatchObject({ imtpPeakForceN: 2500, imtpRelNkg: 31, imtpTestDate: "2026-11-01" });
    expect(map.get("p2")).toMatchObject({ imtpPeakForceN: 2200, imtpRelNkg: null });
  });

  it("RFD 0–100 / 0–200 ms: from the same test as the peak force (0–50 / 0–100 ms = mean of the two best tries), else null (2026-12-04)", async () => {
    const map = await loadDsiForTeam(sbWith([
      row("p1", "t2", "2026-11-01", "PEAK_VERTICAL_FORCE", 2500),
      row("p1", "t2", "2026-11-01", "RFD_AT_100MS", 6000),
      row("p1", "t2", "2026-11-01", "RFD_AT_100MS", 6500),
      row("p1", "t2", "2026-11-01", "RFD_AT_200MS", 5000),
      row("p1", "t2", "2026-11-01", "RFD_AT_50MS", 8000),
      row("p1", "t2", "2026-11-01", "RFD_AT_250MS", 4400),
      row("p1", "t2", "2026-11-01", "FORCE_AT_100MS", 1200),
      row("p1", "t2", "2026-11-01", "FORCE_AT_200MS", 1700),
      row("p1", "t2", "2026-11-01", "RFD_AT_100MS", 900, "Left"),
      row("p2", "t4", "2026-11-02", "PEAK_VERTICAL_FORCE", 2200),
      row("p2", "t3", "2026-05-02", "RFD_AT_100MS", 7000),
    ]), "team");
    expect(map.get("p1")).toMatchObject({ imtpPeakForceN: 2500, imtpRfd50Ns: 8000, imtpRfd100Ns: 6250, imtpRfd200Ns: 5000, imtpRfd250Ns: 4400, imtpForce100N: 1200, imtpForce200N: 1700 });
    expect(map.get("p2")).toMatchObject({ imtpRfd50Ns: null, imtpRfd100Ns: null, imtpRfd200Ns: null, imtpRfd250Ns: null });
  });

  it("a failed pull (under 70 % of the test's best) is left out of every value, and counted", async () => {
    const t = (n: number, code: string, value: number, limb = "Trial") => ({ ...row("p1", "t9", "2026-12-04", code, value, limb), trial_number: n });
    const map = await loadDsiForTeam(sbWith([
      t(0, "PEAK_VERTICAL_FORCE", 3080), t(1, "PEAK_VERTICAL_FORCE", 3130), t(2, "PEAK_VERTICAL_FORCE", 357), t(3, "PEAK_VERTICAL_FORCE", 2980),
      t(0, "ISO_BM_REL_FORCE_PEAK", 37.8), t(1, "ISO_BM_REL_FORCE_PEAK", 38.4), t(2, "ISO_BM_REL_FORCE_PEAK", 4.4), t(3, "ISO_BM_REL_FORCE_PEAK", 36.6),
      t(0, "RFD_AT_100MS", 3250), t(1, "RFD_AT_100MS", 11890), t(2, "RFD_AT_100MS", 670), t(3, "RFD_AT_100MS", 8880),
      t(2, "PEAK_VERTICAL_FORCE", 196, "Right"),
    ]), "team");
    expect(map.get("p1")).toMatchObject({ imtpTrialCount: 3, imtpTrialsLeftOut: 1, imtpRelNkg: 37.6, imtpRfd100Ns: 10385 }); // early RFD: mean of the two best accepted tries (11,890 + 8,880), 2026-12-07
    expect(map.get("p1")!.imtpPeakForceN).toBeCloseTo(3063.33, 1);
  });
});
