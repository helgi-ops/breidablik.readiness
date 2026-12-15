/**
 * Drill type on the Post-Training report (2026-12-14): each drill and each of its sets as mechanical / mixed /
 * locomotive / light, against the players' own match level — the same engine and words as the SSG page
 * (drillIntensity/stimulus). Warm-ups are not read against a match. A drill tied to the library also carries its
 * planned type (library type, else from its pitch size) and the plain planned → played sentence. A drill read on
 * fewer than MIN_TYPE_PLAYERS players (one player's fitness run) and a cool-down get no type.
 */
import {
  pitchFix, plannedStimulus, stimulusOfRows, stimulusBySet, stimulusVerdict, STIMULUS_LABEL,
  type Bi, type MatchRateIndex,
} from "@/lib/micropulse/drillIntensity/stimulus";
import type { DrillLoadRow, DrillReport, LibDrill } from "./index";
import { isCoolDown } from "./hr";

export const MIN_TYPE_PLAYERS = 3;

export function attachStimulus(report: DrillReport, rows: ReadonlyArray<DrillLoadRow>, drills: ReadonlyArray<LibDrill>, idx: MatchRateIndex): DrillReport {
  if (report.state !== "ok" || !idx.size) return report;
  const lib = new Map(drills.map((d) => [d.id, d]));
  const date = report.sessionDate;
  const named: { en: string[]; is: string[] } = { en: [], is: [] };
  for (const u of report.units) {
    if (u.warmup || isCoolDown(u.label)) continue;
    const norms = new Set(u.sets.map((s) => s.norm));
    const day = rows.filter((r) => norms.has(r.period_norm));
    if (!day.length) continue;
    const read = stimulusOfRows(day, date, idx);
    if (!read || read.players < MIN_TYPE_PLAYERS) continue;
    u.stimulus = read;
    const bySet = stimulusBySet(day, date, idx);
    for (const s of u.sets) { const x = bySet.get(s.norm) ?? null; s.stimulus = x && x.players >= MIN_TYPE_PLAYERS ? x : null; }
    const d = u.drillId ? lib.get(u.drillId) : undefined;
    u.planned = d ? plannedStimulus(d) : null;
    const v = stimulusVerdict(u.planned, u.stimulus);
    u.stimulusText = v?.text ?? null;
    u.asPlanned = v?.asPlanned ?? null;
    u.pitchFix = d && u.asPlanned === false ? pitchFix(u.planned, u.stimulus, d) : null;
    if (u.stimulus?.type) {
      const w = STIMULUS_LABEL[u.stimulus.type];
      const tag: Bi = u.asPlanned === true ? { en: " (as planned)", is: " (eins og áætlað)" }
        : u.asPlanned === false && u.planned ? { en: ` (planned ${STIMULUS_LABEL[u.planned.type].en.toLowerCase()})`, is: ` (áætlað ${STIMULUS_LABEL[u.planned.type].is.toLowerCase()})` }
        : { en: "", is: "" };
      named.en.push(`${u.label} ${w.en.toLowerCase()}${tag.en}`);
      named.is.push(`${u.label} ${w.is.toLowerCase()}${tag.is}`);
    }
  }
  if (named.en.length) {
    report.facts = [...report.facts, {
      en: `Type against the players' own match level: ${named.en.join(" · ")}.`,
      is: `Gerð miðað við leikstig leikmannanna sjálfra: ${named.is.join(" · ")}.`,
    }];
  }
  return report;
}
