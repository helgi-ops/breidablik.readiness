/**
 * The Yuri primer (the coach's rule, 2026-12-06): a standing horizontal hip drive against a band or cable, first in the
 * session, before the jumps and the heavy lifts.
 *
 *   - An 8-week acceleration goal (pre-/off-season, while the plan runs): 3 × 4 each leg on MD-4 / MD-3 (and the days
 *     built like MD-4), band or cable, a fast drive.
 *   - Everyone on MD-1: a light version, 2 × 3 each leg with a light band and no extra rest. A technical primer before
 *     the pitch session's speed work, not a contrast set: the acute gains in the studies came with heavy loads and
 *     ≥ 4 min rest (Lin 2026), which MD-1 does not allow.
 *   - Everyone on every other gym day (the coach's call, 2026-12-08, with the goal TV view: "primer first"): the same
 *     light 2 × 3 each leg on MD-5 … MD-2, MD+2 … MD+4 and OFF. Not on MD+1 (the recovery / isometric day). An
 *     acceleration goal keeps its 3 × 4 on the heavy days above.
 *
 * On only when the coach has put the Yuri in the team's power list (`PRIMER_ONLY_IDS`: the list turns the rule on; the
 * exercise never fills another exercise's spot and is never a player pick). A yellow day takes one set off; a red / hold
 * day gets none. A safety rule that rules it out (hamstring or groin) leaves it out. The new-exercise rule runs after
 * this one, so a player who has never logged it learns it in the MD-4 warm-up first and does not get it on MD-3 / MD-1
 * until then (newExercise.ts). Not counted in the day's loaded reps or jump contacts (a light band drive), never trimmed
 * for time (it is the day's primer). Pure; mutates `blocks`.
 */

import type { AppliedAdaptation, PlayerStrengthSnapshot, PrescribedExercise, SessionBlock } from "./types";
import { DAY_RULES } from "./dayRules";
import { getExercise } from "./exerciseLibrary";
import { goalSeasonOf } from "./playerGoal";

export const YURI_ID = "ex_yuri";
export const YURI_PRIMER = "YURI_PRIMER";
const BLOCK_ID = "yuri-primer";

export const YURI_EVIDENCE =
  "MicroPulse rule (the coach's call, 2026-12-06; every gym day but MD+1 since 2026-12-08). No study has tested the Yuri itself (Cal Dietz's Triphasic " +
  "exercise). Indirect support: in acceleration, pointing force forward matters (Hicks 2020), and a hip thrust before sprinting made the sprint faster right after (Lin 2026, a review of 20 trials " +
  "with low certainty), with more sets and ≥ 4 min rest. The light band version is a technical primer; its acute effect " +
  "is unproven. Doses and days are MicroPulse's.";

/**
 * The coach's other primer options (2026-12-08): DB snatch, jump shrug, IMTP. Offered as a swap for the Yuri on the
 * phone (no team-list binding: the coach chose them for this slot) and shown as "or" on the gym TV. The library holds
 * the list (`ex_yuri.alternatives`).
 */
export const PRIMER_ALT_IDS: ReadonlySet<string> = new Set(["ex_db_snatch", "ex_jump_shrug", "ex_imtp_iso"]);

export type PrimerAltDose = { sets: number; reps: string; intensity: string; rest: string };

/**
 * The dose an alternative takes in the Yuri's place: the Yuri's sets (so a yellow day or an acceleration goal carry
 * over) and its small rep count, light and fast, never the lift's own working dose. IMTP keeps the library's lightest
 * dose (3 s pulls at full effort, 90 s rest: a brief maximal pull, Tsoukos 2016). Doses are MicroPulse's.
 */
export function primerAlternativeDose(altId: string, yuri: { sets: number; reps: string; rest: string }): PrimerAltDose | null {
  if (!PRIMER_ALT_IDS.has(altId)) return null;
  const n = Number.parseInt(yuri.reps, 10) || 3;
  const rest = yuri.rest && yuri.rest !== "—" ? yuri.rest : "30s";
  switch (altId) {
    case "ex_db_snatch": return { sets: yuri.sets, reps: `${n} each side`, intensity: "Light, fast", rest };
    case "ex_jump_shrug": return { sets: yuri.sets, reps: String(n), intensity: "30% 1RM (deadlift), fast", rest };
    case "ex_imtp_iso": return { sets: yuri.sets, reps: "3s × 1", intensity: "100% MVC", rest: "90s" };
    default: return null;
  }
}

type Use = "acceleration" | "md1" | "light";

/** No primer on the recovery day (MD+1: isometrics, flush). Every other gym day has one (2026-12-08). */
const NO_PRIMER_DAYS: ReadonlySet<string> = new Set(["MD+1"]);

function yuriDayOf(snap: PlayerStrengthSnapshot): Use | null {
  const md = snap.mdContext;
  if (md === "MD-1") return "md1";
  const heavyDay = md === "MD-4" || md === "MD-3" || DAY_RULES[md]?.sameAs === "MD-4";
  if (heavyDay && snap.goalPlanGym?.quality === "acceleration" && goalSeasonOf(snap) === "build") return "acceleration";
  if (NO_PRIMER_DAYS.has(md)) return null;
  return "light";
}

/** Puts the Yuri primer first in today's session when the rule applies. Returns the audit line(s). */
export function applyYuriPrimer(blocks: SessionBlock[], snap: PlayerStrengthSnapshot, isRuledOut: (id: string) => boolean): AppliedAdaptation[] {
  if (!(snap.teamPalette?.power_explosive ?? []).includes(YURI_ID)) return [];
  if (!blocks.length || blocks.some((b) => b.id === BLOCK_ID)) return [];
  const use = yuriDayOf(snap);
  if (!use) return [];
  if (snap.verdict === "RECOVERY" || snap.verdict === "HOLD") return [];
  const lib = getExercise(YURI_ID);
  const light = use !== "acceleration";
  const trigger = use === "acceleration"
    ? { en: `8-week goal: acceleration, ${snap.mdContext} (the team list has the Yuri)`, is: `8 vikna markmið: hröðun, ${snap.mdContext} (Yuri á æfingalista liðsins)` }
    : { en: `${snap.mdContext}: the Yuri primer for everyone (the team list has it)`, is: `${snap.mdContext}: Yuri virkjun fyrir alla (á æfingalista liðsins)` };
  if (isRuledOut(YURI_ID)) {
    return [{
      ruleId: YURI_PRIMER, triggerEN: trigger.en, triggerIS: trigger.is,
      actionEN: "The Yuri left out today: a safety rule (hamstring or groin) rules it out.",
      actionIS: "Yuri sleppt í dag: öryggisregla (aftanlæri eða nári) útilokar hana.",
      evidence: YURI_EVIDENCE,
    }];
  }
  const yellow = snap.verdict === "MODIFIED" || snap.verdict === "REDUCED";
  const base = light ? lib.defaultDosing["MD-1"]! : lib.defaultDosing["MD-4"]!;
  const sets = Math.max(1, base.sets - (yellow ? 1 : 0));
  const dose: PrescribedExercise["dose"] = { ...base, sets, ...(light ? { rest: "30s" } : {}) };
  const ex: PrescribedExercise = {
    exerciseId: lib.id, nameEN: lib.nameEN, nameIS: lib.nameIS, category: lib.category, dose,
    rationale: lib.evidence, isAdaptiveAddition: true,
    modificationReason: use === "acceleration" ? "Yuri primer (acceleration goal)" : `Yuri primer (${snap.mdContext})`,
  };
  const block: SessionBlock = {
    id: BLOCK_ID,
    titleEN: "Primer: Yuri",
    titleIS: "Virkjun: Yuri",
    type: "POWER_PRIMER",
    exercises: [ex],
    noteEN: use === "md1"
      ? "Light and fast: drive the hips forward, then on to the pitch. Not a hard set."
      : use === "light"
        ? "Light and fast, first: drive the hips forward, then the jumps and the lifts. Not a hard set."
        : "First, before the jumps and the heavy lifts: drive the hips straight forward, stop a set when the drive slows.",
    noteIS: use === "md1"
      ? "Létt og hratt: ýttu mjöðminni fram, svo út á völl. Ekki erfitt sett."
      : use === "light"
        ? "Létt og hratt, fyrst: ýttu mjöðminni fram, svo hoppin og lyfturnar. Ekki erfitt sett."
        : "Fyrst, á undan hoppum og þungum lyftum: ýttu mjöðminni beint fram, hættu settinu þegar ýtingin hægist.",
  };
  // First after the warm-up.
  let at = 0;
  while (at < blocks.length && blocks[at].type === "PREP") at++;
  blocks.splice(at, 0, block);
  const dosed = `${sets} × ${dose.reps}`;
  const yellowNote = yellow ? { en: " (yellow day: one set less)", is: " (gulur dagur: einu setti færra)" } : { en: "", is: "" };
  return [{
    ruleId: YURI_PRIMER, triggerEN: trigger.en, triggerIS: trigger.is,
    actionEN: use === "md1"
      ? `Yuri first, ${dosed} with a light band${yellowNote.en}: a short reminder of the sprint position before the pitch session. Not counted in the day's loaded reps.`
      : use === "light"
        ? `Yuri first, ${dosed} with a light band${yellowNote.en}: the day's primer, before the jumps and the lifts. Not counted in the day's loaded reps.`
        : `Yuri first, ${dosed} with a band or cable${yellowNote.en}, before the jumps and the heavy lifts.`,
    actionIS: use === "md1"
      ? `Yuri fyrst, ${dosed.replace("each leg", "á hvorn fót")} með léttri teygju${yellowNote.is}: stutt áminning um sprettstöðuna áður en farið er á völlinn. Telst ekki með í hlöðnum endurtekningum dagsins.`
      : use === "light"
        ? `Yuri fyrst, ${dosed.replace("each leg", "á hvorn fót")} með léttri teygju${yellowNote.is}: virkjun dagsins, á undan hoppum og lyftum. Telst ekki með í hlöðnum endurtekningum dagsins.`
        : `Yuri fyrst, ${dosed.replace("each leg", "á hvorn fót")} með teygju eða kapli${yellowNote.is}, á undan hoppum og þungum lyftum.`,
    evidence: YURI_EVIDENCE,
  }];
}
