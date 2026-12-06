/**
 * The Neuromuscular-fatigue page's squad read (2026-12-06): one verdict over the squad's latest jumps, then 2–3 plain
 * facts, then one row per player who jumped inside the CMJ window. Each player is worded by `buildCmjFatigueRead`
 * (the same words as the VALD Assessment page), from his VALD daily snapshot — the flag and the CV gate stay in
 * snapshot.ts; nothing is re-classified here. Beside the readiness colour, never the colour.
 */
import { VALD_FLAG_WINDOW_DAYS } from "@/lib/micropulse/vald/flagFreshness";
import { buildCmjFatigueRead, CMJ_USUAL_RULE_TEXT, type CmjFatigueRead, type CmjSnapshotInput } from "@/lib/micropulse/vald/cmjFatigueRead";

export type SquadCmjPlayer = { id: string; name: string; snap: CmjSnapshotInput };
export type SquadCmjRow = { id: string; name: string; read: CmjFatigueRead; ctPct: number | null; ctStatus: string | null; rsiPct: number | null; jumpPct: number | null; realChange: string | null };
export type SquadCmjRead = { verdict: string; tone: "down" | "watch" | "ok" | "none"; facts: string[]; rows: SquadCmjRow[]; untested: string[] };

const ORDER: Record<CmjFatigueRead["tone"], number> = { down: 0, watch: 1, no_baseline: 2, ok: 3, stale: 4, none: 5 };
const list = (names: string[], max = 4) => (names.length <= max ? names.join(", ") : `${names.slice(0, max).join(", ")} +${names.length - max}`);
const n = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function buildSquadCmjRead(players: SquadCmjPlayer[], today: string, lastSquadJump: string | null = null): SquadCmjRead {
  const all = players.map((p) => {
    const read = buildCmjFatigueRead(p.snap, today);
    const ct = read.metrics.find((m) => m.key === "timeToTakeoff");
    const cmj = p.snap?.cmj ?? null;
    const rsi = cmj && typeof cmj.rsi_mod === "object" && cmj.rsi_mod ? (cmj.rsi_mod as Record<string, unknown>) : null;
    const real = read.metrics.find((m) => m.status === "real");
    return {
      id: p.id,
      name: p.name,
      read,
      ctPct: ct?.deltaPct ?? null,
      ctStatus: ct?.status ?? null,
      rsiPct: n(rsi?.delta_percent),
      jumpPct: n(cmj?.delta_percent),
      realChange: real ? real.label : null,
    } satisfies SquadCmjRow;
  });
  const rows = all
    .filter((r) => r.read.tone === "down" || r.read.tone === "watch" || r.read.tone === "ok" || r.read.tone === "no_baseline")
    .sort((a, b) => ORDER[a.read.tone] - ORDER[b.read.tone] || a.name.localeCompare(b.name));
  const untested = all.filter((r) => !rows.includes(r)).map((r) => r.name).sort((a, b) => a.localeCompare(b));
  const down = rows.filter((r) => r.read.tone === "down");
  const watch = rows.filter((r) => r.read.tone === "watch");
  const ok = rows.filter((r) => r.read.tone === "ok");
  const noBase = rows.filter((r) => r.read.tone === "no_baseline");
  const win = VALD_FLAG_WINDOW_DAYS.cmjDays;

  // Everyone who jumped is still building his usual: nothing to compare yet — say that, not "in range".
  if (rows.length && !ok.length && !watch.length && !down.length) {
    const first = noBase.filter((r) => r.read.baselineStatus === "no_prior").length;
    return {
      tone: "none",
      verdict: `${rows.length} player${rows.length === 1 ? "" : "s"} jumped in the last ${win} days — ${first === rows.length ? (rows.length === 1 ? "a first jump" : "all first jumps") : "too few jumps yet"}, so no fatigue read yet`,
      facts: [
        `Fatigue is read against each player's own usual. ${CMJ_USUAL_RULE_TEXT.replace(/^His usual/, "That usual")}`,
        "Their values below are the start of that usual — keep the same jump (MD+1 / MD-2) and the read appears by itself.",
        ...(untested.length ? [`No jump in the last ${win} days: ${untested.length} player${untested.length === 1 ? "" : "s"}.`] : []),
      ],
      rows,
      untested,
    };
  }

  if (!rows.length) {
    return {
      tone: "none",
      verdict: `No jump test in the last ${win} days — no fatigue read for the squad`,
      facts: [
        lastSquadJump ? `Last squad jump test: ${lastSquadJump}.` : "No CMJ on record for this squad yet.",
        "A 30-second ForceDecks CMJ each on MD+1 (and MD-2) lights this up: jump height, contraction time and RSI against each player's own usual.",
      ],
      rows,
      untested,
    };
  }

  const tone: SquadCmjRead["tone"] = down.length ? "down" : watch.length ? "watch" : "ok";
  const verdict = down.length
    ? `${down.length} player${down.length === 1 ? "" : "s"} well below their usual jump: ${list(down.map((r) => r.name))}`
    : watch.length
      ? `${watch.length} player${watch.length === 1 ? "" : "s"} a little below their usual jump: ${list(watch.map((r) => r.name))}`
      : noBase.length
        ? `Every comparable player is in his usual range — no sign of neuromuscular fatigue`
        : "Every tested player is in his usual range — no sign of neuromuscular fatigue";

  const parts = [`${ok.length} in range`, ...(watch.length ? [`${watch.length} a little below`] : []), ...(down.length ? [`${down.length} well below`] : []), ...(noBase.length ? [`${noBase.length} not comparable yet`] : [])];
  const facts = [`${rows.length} of ${players.length} jumped in the last ${win} days: ${parts.join(", ")}.`];
  const slower = rows.filter((r) => r.ctStatus === "real" && (r.ctPct ?? 0) > 0).map((r) => r.name);
  const otherReal = rows.filter((r) => r.realChange && !slower.includes(r.name)).map((r) => r.name);
  // The phase claim only holds for players whose phases have a usual to compare with.
  const phaseCompared = rows.some((r) => r.read.metrics.some((m) => m.deltaPct != null));
  if (slower.length) facts.push(`Slower off the ground (contraction time, beyond noise): ${list(slower)}.`);
  else if (otherReal.length) facts.push(`A jump measure moved beyond its noise: ${list(otherReal)}.`);
  else if (phaseCompared) facts.push("Contraction time, RSI and the other jump phases: no change beyond measurement noise.");
  else if (noBase.length) facts.push(`${list(noBase.map((r) => r.name))}: too few jumps yet for a usual — not counted.`);
  if (untested.length) facts.push(`No jump in the last ${win} days: ${untested.length} player${untested.length === 1 ? "" : "s"}.`);
  return { tone, verdict, facts: facts.slice(0, 3), rows, untested };
}
