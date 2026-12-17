/**
 * My profile: the player's pull and jump power side by side, in total and per kilo (2026-12-17, the coach asked for the
 * DSI page's strength and power table here too). Pure. Own results only: no team's middle, no teammate, no better / worse.
 * Body weight itself is not printed. Both numbers of a row come from the same test.
 */
import { defaultFormat, profileDate, PROFILE_OLD_DAYS, type ProfileMetricInput } from "./buildPlayerProfile";

export type StrengthPowerRow = { key: string; name: string; total: string; perKg: string; date: string; old: boolean; tests: number; previous: string | null };
export type StrengthPower = { title: string; headline: string; rows: StrengthPowerRow[]; facts: string[]; confidence: string; notes: string[] };

const ROWS: Array<{ key: string; name: string; unit: string }> = [
  { key: "imtp", name: "Pull strength", unit: "N" },
  { key: "cmj_power", name: "Jump power", unit: "W" },
];

export function buildStrengthPower(metrics: ProfileMetricInput[], todayIso: string): StrengthPower | null {
  const rows: StrengthPowerRow[] = [];
  for (const r of ROWS) {
    const m = metrics.find((x) => x.key === r.key);
    if (!m) continue;
    const total = (date: string) => m.totals?.find((t) => t.date === date)?.value ?? null;
    const n = (v: number) => `${Math.round(v).toLocaleString("en-GB")} ${r.unit}`;
    const fmt = defaultFormat(m);
    const pts = [...m.history].sort((a, b) => b.date.localeCompare(a.date));
    const latest = pts[0], prev = pts[1];
    const now = latest ? total(latest.date) : null;
    if (!latest || now == null) continue;
    const before = prev ? total(prev.date) : null;
    rows.push({
      key: r.key, name: r.name, total: n(now), perKg: fmt(latest.value), date: latest.date,
      old: (Date.parse(todayIso) - Date.parse(latest.date)) / 86_400_000 > PROFILE_OLD_DAYS,
      tests: pts.length,
      previous: prev ? `${before != null ? `${n(before)} · ` : ""}${fmt(prev.value)} (${profileDate(prev.date)})` : null,
    });
  }
  if (!rows.length) return null;
  return {
    title: "Strength and power: in total and per kilo",
    headline: "Both numbers matter, for different things.",
    rows,
    facts: [
      "Per kilo counts when you move your own body: sprints, jumps and turns.",
      "In total counts when you have to move or hold someone else: duels and shielding the ball.",
      ...(rows.length > 1 ? ["Strength is the base of power: fast, explosive work has more to build on when you are strong (Cormie 2011)."] : []),
    ],
    confidence: `${rows.map((r) => `${r.name}: ${r.tests} test${r.tests === 1 ? "" : "s"}`).join(" · ")}. Your own results only.`,
    notes: [
      "Pull strength is your highest force in newtons (N), the mean of your pulls. Jump power is the highest power in watts (W) during your jump, the mean of your jumps.",
      "Per kilo is the same number divided by your body weight on the test day.",
      "Peak power is one instant of the jump, while jump height comes from the whole push, so the two do not always move together.",
      "That total and per kilo count for different things is mechanics, not a limit from a study.",
    ],
  };
}
