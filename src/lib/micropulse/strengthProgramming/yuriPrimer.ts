/**
 * The day's primer (the coach's rule: the Yuri 2026-12-06; IMTP the main primer since 2026-12-08), first in the
 * session after the warm-up, before the jumps and the heavy lifts.
 *
 *   - IMTP is the primer (2026-12-08, the coach's call): 3 s pulls at full effort against a fixed bar. The Yuri takes
 *     the slot on a day IMTP is already in the session (a goal lift, the MD-2 / MD-1 isometric primer) or a safety
 *     rule rules IMTP out, and is a swap option while the players learn it. DB snatch and the jump shrug are options.
 *   - An 8-week acceleration goal (pre-/off-season, while the plan runs) on MD-4 / MD-3 (and the days built like MD-4):
 *     3 sets (the Yuri 3 × 4 each leg with a band or cable).
 *   - Everyone on every other gym day: 2 sets, light (the Yuri 2 × 3 each leg with a light band) — MD-5 … MD-1,
 *     MD+2 … MD+4 and OFF. Not on MD+1 (the recovery / isometric day).
 *
 * On only when the coach has put the Yuri in the team's power list (`PRIMER_ONLY_IDS`: the list turns the rule on; the
 * Yuri never fills another exercise's spot and is never a player pick). A yellow day takes one set off; a red / hold
 * day gets none. A safety rule that rules an option out leaves it out. The new-exercise rule runs after this one, so a
 * player who has never logged the primer learns it in the MD-4 warm-up first (newExercise.ts). Not counted in the
 * day's loaded reps, never trimmed for time (it is the day's primer). Every option in the slot takes a primer dose
 * (`primerDose`), never its own working dose. Pure; mutates `blocks`.
 */

import type { AppliedAdaptation, PlayerStrengthSnapshot, PrescribedExercise, SessionBlock } from "./types";
import { DAY_RULES } from "./dayRules";
import { getExercise } from "./exerciseLibrary";
import { goalSeasonOf } from "./playerGoal";

export const YURI_ID = "ex_yuri";
export const IMTP_ID = "ex_imtp_iso";
export const YURI_PRIMER = "YURI_PRIMER";
const BLOCK_ID = "yuri-primer";

export const YURI_EVIDENCE =
  "MicroPulse rule (the coach's call: the Yuri primer 2026-12-06; every gym day but MD+1, and IMTP the main primer with the Yuri an option while players learn it, since 2026-12-08). " +
  "IMTP: brief maximal isometric pulls build force with little fatigue (Lum & Barbosa 2019), and brief maximal isometric efforts can lift jump performance minutes later (Tsoukos 2016). " +
  "The Yuri: no study has tested it itself (Cal Dietz's Triphasic exercise). Indirect support: in acceleration, pointing force forward matters (Hicks 2020), and a hip thrust before sprinting made the sprint faster right after (Lin 2026, a review of 20 trials " +
  "with low certainty), with more sets and ≥ 4 min rest. The light band version is a technical primer; its acute effect " +
  "is unproven. Doses and days are MicroPulse's.";

/**
 * The primer options in order of choice (the coach's call, 2026-12-08): IMTP, then the Yuri (the slot when IMTP is
 * already in the session; an option while the players learn it), DB snatch, the jump shrug. The phone offers the
 * others as a swap (no team-list binding: the coach chose them for the slot); the gym TV shows them as "or".
 */
export const PRIMER_OPTIONS: readonly string[] = [IMTP_ID, YURI_ID, "ex_db_snatch", "ex_jump_shrug"];
export const PRIMER_ALT_IDS: ReadonlySet<string> = new Set(PRIMER_OPTIONS);

export type PrimerKind = "accel" | "light";
export type PrimerAltDose = { sets: number; reps: string; intensity: string; rest: string };

/**
 * A primer option's dose: the day's sets (3 for an acceleration goal's heavy day, else 2; a yellow day one less) and a
 * small rep count, light and fast, never the lift's own working dose. IMTP: 3 s pulls at full effort, 90 s rest (the
 * library's lightest dose; brief maximal efforts, Tsoukos 2016). Doses are MicroPulse's.
 */
export function primerDose(id: string, kind: PrimerKind, sets: number): PrimerAltDose | null {
  const accel = kind === "accel";
  const n = accel ? 4 : 3;
  const rest = accel ? "60s" : "30s";
  switch (id) {
    case IMTP_ID: return { sets, reps: "3s × 1", intensity: "100% MVC", rest: "90s" };
    case YURI_ID: return { sets, reps: `${n} each leg`, intensity: accel ? "Band or cable, fast drive" : "Light band, fast drive", rest };
    case "ex_db_snatch": return { sets, reps: `${n} each side`, intensity: "Light, fast", rest };
    case "ex_jump_shrug": return { sets, reps: String(n), intensity: "30% 1RM (deadlift), fast", rest };
    default: return null;
  }
}

/** The dose an option takes in the day's primer's place (the swap on the phone): the primer's sets and kind. */
export function primerAlternativeDose(altId: string, primer: { sets: number; kind?: PrimerKind | null }): PrimerAltDose | null {
  return primerDose(altId, primer.kind ?? "light", primer.sets);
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

/** Puts the day's primer (IMTP, else the Yuri) first in today's session when the rule applies. Returns the audit line. */
export function applyYuriPrimer(blocks: SessionBlock[], snap: PlayerStrengthSnapshot, isRuledOut: (id: string) => boolean): AppliedAdaptation[] {
  if (!(snap.teamPalette?.power_explosive ?? []).includes(YURI_ID)) return [];
  if (!blocks.length || blocks.some((b) => b.id === BLOCK_ID)) return [];
  const use = yuriDayOf(snap);
  if (!use) return [];
  if (snap.verdict === "RECOVERY" || snap.verdict === "HOLD") return [];
  const kind: PrimerKind = use === "acceleration" ? "accel" : "light";
  const md = snap.mdContext;
  const trigger = use === "acceleration"
    ? { en: `8-week goal: acceleration, ${md} (the team list has the Yuri: the primer rule is on)`, is: `8 vikna markmið: hröðun, ${md} (Yuri á æfingalista liðsins: virkjunarreglan er á)` }
    : { en: `${md}: the primer for everyone (the team list has the Yuri: the primer rule is on)`, is: `${md}: virkjun fyrir alla (Yuri á æfingalista liðsins: virkjunarreglan er á)` };
  const yellow = snap.verdict === "MODIFIED" || snap.verdict === "REDUCED";
  const yellowNote = yellow ? { en: " (yellow day: one set less)", is: " (gulur dagur: einu setti færra)" } : { en: "", is: "" };
  const after = use === "md1"
    ? { en: "before the pitch session", is: "áður en farið er á völlinn" }
    : { en: "before the jumps and the lifts", is: "á undan hoppum og lyftum" };
  // The day's own isometric primer (the MD-2 / MD-1 templates start with IMTP): that block is the primer, first after
  // the warm-up, with its own dose; nothing is added.
  const tmpl = blocks.find((b) => b.type === "POWER_PRIMER" && b.exercises.some((e) => e.exerciseId === IMTP_ID));
  if (tmpl && !isRuledOut(IMTP_ID)) {
    const imtp = tmpl.exercises.find((e) => e.exerciseId === IMTP_ID)!;
    imtp.primer = kind;
    const others = tmpl.exercises.filter((e) => e !== imtp);
    const primerBlock: SessionBlock = { ...tmpl, id: BLOCK_ID, exercises: [imtp] };
    if (others.length) tmpl.exercises = others; else blocks.splice(blocks.indexOf(tmpl), 1);
    let at0 = 0;
    while (at0 < blocks.length && blocks[at0].type === "PREP") at0++;
    blocks.splice(at0, 0, primerBlock);
    return [{
      ruleId: YURI_PRIMER, triggerEN: trigger.en, triggerIS: trigger.is,
      actionEN: `IMTP first, ${imtp.dose.sets} × ${imtp.dose.reps} (the day's isometric primer): ${after.en}. The Yuri, DB snatch or jump shrug can take its place.`,
      actionIS: `IMTP fyrst, ${imtp.dose.sets} × ${imtp.dose.reps} (ísómetrísk virkjun dagsins): ${after.is}. Yuri, DB snatch eða jump shrug geta komið í staðinn.`,
      evidence: YURI_EVIDENCE,
    }];
  }
  // IMTP first; the Yuri when IMTP is already in today's session as a working lift (a goal lift) or a safety rule
  // rules it out (the coach's call, 2026-12-08).
  const inSession = new Set(blocks.flatMap((b) => b.exercises.map((e) => e.exerciseId)));
  const imtpWhy = inSession.has(IMTP_ID)
    ? { en: "IMTP is already in today's session", is: "IMTP er þegar í æfingu dagsins" }
    : isRuledOut(IMTP_ID) ? { en: "a safety rule rules IMTP out", is: "öryggisregla útilokar IMTP" } : null;
  const id = !imtpWhy ? IMTP_ID : !inSession.has(YURI_ID) && !isRuledOut(YURI_ID) ? YURI_ID : null;
  if (!id) {
    return [{
      ruleId: YURI_PRIMER, triggerEN: trigger.en, triggerIS: trigger.is,
      actionEN: `No primer today: ${imtpWhy!.en}, and a safety rule (hamstring or groin) rules the Yuri out.`,
      actionIS: `Engin virkjun í dag: ${imtpWhy!.is}, og öryggisregla (aftanlæri eða nári) útilokar Yuri.`,
      evidence: YURI_EVIDENCE,
    }];
  }
  const lib = getExercise(id);
  const sets = Math.max(1, (kind === "accel" ? 3 : 2) - (yellow ? 1 : 0));
  const d = primerDose(id, kind, sets)!;
  const dose: PrescribedExercise["dose"] = { sets: d.sets, reps: d.reps, intensity: d.intensity, rest: d.rest };
  const isImtp = id === IMTP_ID;
  const ex: PrescribedExercise = {
    exerciseId: lib.id, nameEN: lib.nameEN, nameIS: lib.nameIS, category: lib.category, dose,
    rationale: lib.evidence, isAdaptiveAddition: true, primer: kind,
    modificationReason: use === "acceleration" ? `Primer: ${isImtp ? "IMTP" : "Yuri"} (acceleration goal)` : `Primer: ${isImtp ? "IMTP" : "Yuri"} (${md})`,
  };
  const block: SessionBlock = {
    id: BLOCK_ID,
    titleEN: `Primer: ${isImtp ? "IMTP" : "Yuri"}`,
    titleIS: `Virkjun: ${isImtp ? "IMTP" : "Yuri"}`,
    type: "POWER_PRIMER",
    exercises: [ex],
    noteEN: isImtp
      ? (use === "md1" ? "Pull the fixed bar as hard and as fast as you can for 3 s, then on to the pitch. Short and hard, not tiring." : "Pull the fixed bar as hard and as fast as you can for 3 s, then the jumps and the lifts. Short and hard, not tiring.")
      : use === "md1"
        ? "Light and fast: drive the hips forward, then on to the pitch. Not a hard set."
        : use === "light"
          ? "Light and fast, first: drive the hips forward, then the jumps and the lifts. Not a hard set."
          : "First, before the jumps and the heavy lifts: drive the hips straight forward, stop a set when the drive slows.",
    noteIS: isImtp
      ? (use === "md1" ? "Togaðu í fasta stöngina eins fast og hratt og þú getur í 3 s, svo út á völl. Stutt og hart, ekki þreytandi." : "Togaðu í fasta stöngina eins fast og hratt og þú getur í 3 s, svo hoppin og lyfturnar. Stutt og hart, ekki þreytandi.")
      : use === "md1"
        ? "Létt og hratt: ýttu mjöðminni fram, svo út á völl. Ekki erfitt sett."
        : use === "light"
          ? "Létt og hratt, fyrst: ýttu mjöðminni fram, svo hoppin og lyfturnar. Ekki erfitt sett."
          : "Fyrst, á undan hoppum og þungum lyftum: ýttu mjöðminni beint fram, hættu settinu þegar ýtingin hægist.",
  };
  // First after the warm-up.
  let at = 0;
  while (at < blocks.length && blocks[at].type === "PREP") at++;
  blocks.splice(at, 0, block);
  if (isImtp) {
    return [{
      ruleId: YURI_PRIMER, triggerEN: trigger.en, triggerIS: trigger.is,
      actionEN: `IMTP first, ${sets} × 3 s at full effort${yellowNote.en}: the day's primer, ${after.en}. The Yuri, DB snatch or jump shrug can take its place.`,
      actionIS: `IMTP fyrst, ${sets} × 3 s á fullu${yellowNote.is}: virkjun dagsins, ${after.is}. Yuri, DB snatch eða jump shrug geta komið í staðinn.`,
      evidence: YURI_EVIDENCE,
    }];
  }
  const dosed = `${sets} × ${dose.reps}`;
  const band = kind === "accel" ? { en: "with a band or cable", is: "með teygju eða kapli" } : { en: "with a light band", is: "með léttri teygju" };
  return [{
    ruleId: YURI_PRIMER, triggerEN: trigger.en, triggerIS: trigger.is,
    actionEN: `Yuri first, ${dosed} ${band.en}${yellowNote.en}: the day's primer, ${after.en} (${imtpWhy!.en}). Not counted in the day's loaded reps.`,
    actionIS: `Yuri fyrst, ${dosed.replace("each leg", "á hvorn fót")} ${band.is}${yellowNote.is}: virkjun dagsins, ${after.is} (${imtpWhy!.is}). Telst ekki með í hlöðnum endurtekningum dagsins.`,
    evidence: YURI_EVIDENCE,
  }];
}
