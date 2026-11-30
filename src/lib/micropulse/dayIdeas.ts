/**
 * Per-day COACHING IDEAS — a thin, pure composer over existing cited libraries, used on Week Setup (and
 * fed into Build Session). For a training day it returns, in a layered read:
 *   - focus:  a plain-language one-liner of the day's physical focus (phase-aware: in-season pitch stimulus
 *             vs off-/pre-season gym-led development).
 *   - load:   a colour-codable band (low/moderate/high) + estimated duration (min) + sRPE (AU) + % of match,
 *             from `planSessionLoad` (MicroPulse's MD-day shares; load falls toward the match, Gualtieri 2024). A development fallback covers no-MD (dev) weeks.
 *   - pitch:  the first ON-PITCH implementation example (game form, pitch size per player + a pitch to mark
 *             out, bout length, or running), carrying its citation (Riboli 2020; Köklü 2016; Martín-García 2019;
 *             Casamichana 2018; de Dios-Álvarez 2024; Manzi 2026). The full list per
 *             day, including the activation / top-up / recovery days, is `pitchIdeasFor` (the PDFs print it).
 *
 * Descriptive only — never the readiness colour. Invents no new sport-science; it composes + labels the
 * cited pitch-size (`pitchSession/ssgPitch`) and planned-load science. Keep the display thin: this is the content layer.
 */
import { planSessionLoad } from "./plannedSessionLoad";
import type { StimulusType } from "@/lib/drill-stimulus";
import { pitchLabel } from "./pitchSession/ssgPitch";

export type Bi = { en: string; is: string };
export type IdeaBand = "low" | "moderate" | "high";
export type PitchForm = { form: Bi; area: Bi; bout: Bi; cite: string };
export type DayIdeaLoad = { band: IdeaBand; durationMin: number; sessionLoad: number; matchPct: number; rpe: number };
export type DayIdea = { focus: Bi; load: DayIdeaLoad | null; pitch: PitchForm[] };

// ── Plain-language focus, IN-SEASON (the stimulus is a pitch stimulus) ──────────────────────────────
const FOCUS_INSEASON: Record<StimulusType, Bi> = {
  mechanical: { en: "Acceleration/deceleration + change-of-direction — mechanical overload in tight space; low HSR (protect the hamstrings).", is: "Hröðun/hemlun + stefnubreytingar — vélrænt yfirálag í þröngu rými; lágt háhraðahlaup (verndar aftanlæri)." },
  locomotive: { en: "High-speed running / running capacity — open-space HSR and top speed.", is: "Háhraðahlaup / hlaupageta — háhraði í opnu rými og hámarkshraði." },
  mixed: { en: "Match-like mixed stimulus — balanced HSR + accel/decel.", is: "Leiklíkt blandað áreiti — jafnvægi háhraða + hröðun/hemlun." },
  technical: { en: "Technical / low-load — sharpen skills, prime without fatigue.", is: "Tæknilegt / lágt álag — skerpa færni, virkja án þreytu." },
};
// Plain-language focus, DEVELOPMENT phases (off-/pre-season — the same stimulus value means a gym-led quality)
const FOCUS_DEV: Record<StimulusType, Bi> = {
  mechanical: { en: "Strength / max-force — gym max-strength + acceleration mechanics.", is: "Styrkur / hámarkskraftur — hámarksstyrkur í sal + hröðunar-tækni." },
  mixed: { en: "Power / speed — explosive power and neural-velocity.", is: "Kraftur / hraði — sprengikraftur og tauga-hraði." },
  locomotive: { en: "Conditioning — aerobic / running base.", is: "Þol — loftháður / hlaupagrunnur." },
  technical: { en: "Technical / skills — low-load skill work.", is: "Tæknilegt / færni — léttari færniæfing." },
};
// Special (non-stimulus) days
const FOCUS_SPECIAL: Record<string, Bi> = {
  ACTIVATION: { en: "Activation / primer — sharpen and prime, do not fatigue (the lightest day before a match).", is: "Virkjun / undirbúningur — skerpa og virkja, ekki þreyta (léttasti dagur fyrir leik)." },
  TOPUP: { en: "Top-up / compensation — extra work for low-minute players; recovery for starters.", is: "Áfylling / uppbót — aukaálag fyrir fáar-mínútna leikmenn; endurheimt fyrir byrjunarlið." },
  RECOVERY: { en: "Recovery — aerobic flush / mobility; restore, don't load.", is: "Endurheimt — loftháð hreinsun / liðleiki; endurheimta, ekki hlaða." },
  OFF: { en: "Rest day — passive recovery.", is: "Frídagur — óvirk endurheimt." },
};

// ── On-pitch implementation examples ────────────────────────────────────────────────────────────────
// Pitch size per player (outfield + floaters, keepers not counted) sets what a game gives (Riboli 2020):
// under ~100 m² mostly accelerations and stops (de Dios-Álvarez 2024); ~190 m² match running with keepers,
// ~260 m² match high-speed running, ~300+ m² sprints; possession needs less (~115 / ~165 m²). The pitch
// sizes are computed by `pitchLabel` (~1.4 : 1 on goals, length over width: Casamichana 2018; possession ~1.2 : 1)
// or quoted from the paper. Possession has its own cut-offs (Asian-Clemente 2024; Köklü 2016; Qiao 2025).
type Size = [perTeam: number, areaPerPlayer: number, opts?: { gk?: boolean; floaters?: number; possession?: boolean }];
const sized = (head: Bi, sizes: Size[], tail?: Bi): Bi => ({
  en: [head.en, ...sizes.map(([n, a, o]) => pitchLabel(n, a, o)), ...(tail ? [tail.en] : [])].join(" · "),
  is: [head.is, ...sizes.map(([n, a, o]) => pitchLabel(n, a, { ...o, lang: "is" })), ...(tail ? [tail.is] : [])].join(" · "),
});
const TIGHT: Bi = { en: "tight pitch, under 100 m²/player", is: "þröngt svæði, undir 100 m²/leikm." };
const SHARP: Bi = { en: "small, sharp pitch (~30–110 m²/player)", is: "lítið, beitt svæði (~30–110 m²/leikm.)" };
const KOKLU: Bi = { en: "~90–110 m²/player · 3v3 on 30 × 18 m · 4v4 on 36 × 24 m · the 4 on the line are not counted", is: "~90–110 m²/leikm. · 3v3 á 30 × 18 m · 4v4 á 36 × 24 m · þeir 4 á línunni eru ekki taldir" };
const MATCH_RUN: Bi = { en: "~190 m²/player", is: "~190 m²/leikm." };
const HIGH_SPEED: Bi = { en: "~260 m²/player, long rather than wide", is: "~260 m²/leikm., langur frekar en breiður" };
const SPRINT_NOTE: Bi = { en: "games under ~300 m²/player fall short on sprints: add 4–6 × 30–40 m sprints", is: "leikir undir ~300 m²/leikm. ná ekki sprettum: bættu við 4–6 × 30–40 m sprettum" };

// IN-SEASON (the stimulus is a pitch stimulus; game forms and pitch sizes from the SSG guide's papers)
const PITCH_INSEASON: Record<StimulusType, PitchForm[]> = {
  mechanical: [
    { form: { en: "Small-sided games 4v4–5v5 with keepers", is: "Fámennir leikir 4v4–5v5 með markvörðum" }, area: sized(TIGHT, [[5, 75, { gk: true }], [4, 75, { gk: true }]]), bout: { en: "4–6 × 3–4 min · 1.5–2 min rest · small games miss the hardest stops from high speed", is: "4–6 × 3–4 mín · 1,5–2 mín hvíld · litlir leikir ná ekki hörðustu stoppunum af miklum hraða" }, cite: "Riboli 2020; de Dios-Álvarez 2024; Manzi 2026" },
    { form: { en: "Possession 3v3–4v4 with 4 support players on the line: highest heart rate", is: "Boltahald 3v3–4v4 með 4 stuðningsmönnum á línunni: hæsti púlsinn" }, area: KOKLU, bout: { en: "4–6 × 3–4 min · 2–3 min rest", is: "4–6 × 3–4 mín · 2–3 mín hvíld" }, cite: "Köklü 2016; Qiao 2025" },
    { form: { en: "Positional game 9v9 + 2 floaters on a small pitch: many accelerations, mostly gentle", is: "Stöðuleikur 9v9 + 2 aukamenn á litlum velli: margar hraðanir, flestar vægar" }, area: sized({ en: "under 60 m²/player", is: "undir 60 m²/leikm." }, [[9, 55, { floaters: 2, possession: true }]]), bout: { en: "8 min · max 2 touches", is: "8 mín · mest 2 snertingar" }, cite: "Asian-Clemente 2024" },
  ],
  locomotive: [
    { form: { en: "Large games 8v8–10v10 with keepers on a long pitch", is: "Stórir leikir 8v8–10v10 með markvörðum á löngum velli" }, area: sized(HIGH_SPEED, [[10, 260, { gk: true }], [8, 260, { gk: true }]]), bout: { en: "2–3 × 8–12 min · 3 min rest · " + SPRINT_NOTE.en, is: "2–3 × 8–12 mín · 3 mín hvíld · " + SPRINT_NOTE.is }, cite: "Riboli 2020; Casamichana 2018" },
    { form: { en: "10v10 with keepers on 105 × 65 m: sprints at match level", is: "10v10 með markvörðum á 105 × 65 m: sprettir á við leik" }, area: { en: "~340 m²/player · a full pitch", is: "~340 m²/leikm. · heill völlur" }, bout: { en: "1–2 × 10–12 min", is: "1–2 × 10–12 mín" }, cite: "Martín-García 2019; Riboli 2020" },
    { form: { en: "Interval running: 15 s on / 15 s off, or 4 × 4 min", is: "Interval hlaup: 15 s á / 15 s af, eða 4 × 4 mín" }, area: { en: "open space / track", is: "opið svæði / braut" }, bout: { en: "2–3 sets · 3 min between sets", is: "2–3 sett · 3 mín á milli setta" }, cite: "Buchheit & Laursen 2013" },
  ],
  mixed: [
    { form: { en: "Match-like games 6v6–8v8 with keepers", is: "Leiklíkir leikir 6v6–8v8 með markvörðum" }, area: sized(MATCH_RUN, [[8, 190, { gk: true }], [6, 190, { gk: true }]]), bout: { en: "2–4 × 6–10 min · 2–3 min rest · running and accelerations both", is: "2–4 × 6–10 mín · 2–3 mín hvíld · bæði hlaup og hraðanir" }, cite: "Riboli 2020" },
    { form: { en: "Possession 6v6 + 3 floaters", is: "Boltahald 6v6 + 3 hlutlausir" }, area: sized({ en: "~115 m²/player", is: "~115 m²/leikm." }, [[6, 115, { floaters: 3, possession: true }]]), bout: { en: "3–4 × 4–6 min · 2 min rest", is: "3–4 × 4–6 mín · 2 mín hvíld" }, cite: "Riboli 2020" },
    { form: { en: "Wave game: attack 6v5, then defend the counter", is: "Bylgjuleikur: sókn 6v5, svo varist skyndisókn" }, area: { en: "~100–200 m²/player", is: "~100–200 m²/leikm." }, bout: { en: "8–12 min bouts · running and accelerations both", is: "8–12 mín lotur · bæði hlaup og hraðanir" }, cite: "Riboli 2020" },
  ],
  technical: [{ form: { en: "Rondos / possession + finishing on a small, sharp area", is: "Rondó / boltahald + klárun á litlu, beittu svæði" }, area: SHARP, bout: { en: "short, high-touch · low physical load", is: "stutt, mikil snerting · lágt líkamlegt álag" }, cite: "Hill-Haas 2011" },
    { form: { en: "Rondo 5v2 / 6v3 with a one- or two-touch limit", is: "Rondó 5v2 / 6v3 með einni eða tveimur snertingum" }, area: SHARP, bout: { en: "short rounds · rotate the middle", is: "stuttar umferðir · skipta um í miðjunni" }, cite: "Hill-Haas 2011" },
    { form: { en: "Passing patterns into a finish, no opposition", is: "Sendingamynstur sem enda á skoti, án mótherja" }, area: { en: "half pitch, team shape", is: "hálfur völlur, liðsuppstilling" }, bout: { en: "short reps · low physical load", is: "stuttar endurtekningar · lágt líkamlegt álag" }, cite: "" },
  ],
};
// On-pitch / gym examples, DEVELOPMENT phases (gym-led + running, not match-prep SSG)
const PITCH_DEV: Record<StimulusType, PitchForm[]> = {
  mechanical: [{ form: { en: "Gym max-strength + short sprint / acceleration mechanics", is: "Hámarksstyrkur í sal + stutt spretta / hröðunar-tækni" }, area: { en: "gym + short track", is: "salur + stutt braut" }, bout: { en: "heavy sets · long rest", is: "þungar lotur · löng hvíld" }, cite: "Issurin 2010; Suchomel 2017" },
    { form: { en: "Possession 3v3–4v4 (+4 on the line) after the gym session", is: "Boltahald 3v3–4v4 (+4 á línunni) eftir salinn" }, area: KOKLU, bout: { en: "4–6 × 3–4 min · 2–3 min rest", is: "4–6 × 3–4 mín · 2–3 mín hvíld" }, cite: "Köklü 2016" },
  ],
  mixed: [{ form: { en: "Jumps / throws + short small-sided games", is: "Stökk / köst + stuttir fámennir leikir" }, area: { en: "gym + small area", is: "salur + lítið svæði" }, bout: { en: "explosive · full recovery", is: "sprengikraftur · full endurheimt" }, cite: "Cormie 2011" },
    { form: { en: "Match-like games 6v6–8v8 with keepers, short bouts", is: "Leiklíkir leikir 6v6–8v8 með markvörðum, stuttar lotur" }, area: sized(MATCH_RUN, [[8, 190, { gk: true }], [6, 190, { gk: true }]]), bout: { en: "2–4 × 6–10 min · 2–3 min rest", is: "2–4 × 6–10 mín · 2–3 mín hvíld" }, cite: "Riboli 2020" },
  ],
  locomotive: [{ form: { en: "Extensive or interval running (aerobic base)", is: "Löng eða interval hlaup (loftháður grunnur)" }, area: { en: "open space / track", is: "opið svæði / braut" }, bout: { en: "continuous, or 3–4 min intervals", is: "samfellt, eða 3–4 mín interval" }, cite: "Buchheit & Laursen 2013" },
    { form: { en: "Large games 8v8–10v10 with keepers: running with the ball", is: "Stórir leikir 8v8–10v10 með markvörðum: hlaup með bolta" }, area: sized(HIGH_SPEED, [[10, 260, { gk: true }], [8, 260, { gk: true }]]), bout: { en: "2–3 × 8–12 min · " + SPRINT_NOTE.en, is: "2–3 × 8–12 mín · " + SPRINT_NOTE.is }, cite: "Riboli 2020; Casamichana 2018" },
  ],
  technical: [{ form: { en: "Rondos / low-load ball work", is: "Rondó / léttari boltavinna" }, area: { en: "small area", is: "lítið svæði" }, bout: { en: "short, high-touch", is: "stutt, mikil snerting" }, cite: "Hill-Haas 2011" },
    { form: { en: "Passing patterns into a finish, no opposition", is: "Sendingamynstur sem enda á skoti, án mótherja" }, area: { en: "half pitch", is: "hálfur völlur" }, bout: { en: "short reps · low physical load", is: "stuttar endurtekningar · lágt líkamlegt álag" }, cite: "" },
  ],
};

// On-pitch examples for the days with no pitch stimulus of their own (MD-1 activation, MD+1 top-up / recovery).
// The pitch size and the load level carry a citation; the game form itself is a coaching example, so an
// example with nothing in the literature behind it prints no citation rather than a borrowed one.
const PITCH_SPECIAL: Record<string, PitchForm[]> = {
  ACTIVATION: [
    { form: { en: "Rondo 5v2 + reaction sprints over 5–10 m", is: "Rondó 5v2 + viðbragðssprettir yfir 5–10 m" }, area: SHARP, bout: { en: "short rounds · stop while still fresh", is: "stuttar umferðir · hætta meðan leikmenn eru ferskir" }, cite: "Hill-Haas 2011" },
    { form: { en: "Set pieces + team shape, then a short game at match tempo", is: "Föst leikatriði + liðsuppstilling, svo stuttur leikur á leikhraða" }, area: { en: "half pitch", is: "hálfur völlur" }, bout: { en: "keep it short · the lightest day before the match", is: "hafa það stutt · léttasti dagurinn fyrir leik" }, cite: "Martín-García 2018" },
  ],
  TOPUP: [
    { form: { en: "Low-minute players: small-sided game 4v4–5v5 with keepers", is: "Þeir sem spiluðu lítið: fámennur leikur 4v4–5v5 með markvörðum" }, area: sized({ en: "~30–60 m²/player", is: "~30–60 m²/leikm." }, [[5, 45, { gk: true }]]), bout: { en: "3–5 min bouts · 90–120 s rest · then the runs below", is: "3–5 mín lotur · 90–120 s hvíld · svo hlaupin hér fyrir neðan" }, cite: "Martín-García 2018" },
    { form: { en: "Low-minute players: fast runs over 60–80 m after the game: the small game gives no high-speed running", is: "Þeir sem spiluðu lítið: hröð hlaup yfir 60–80 m eftir leikinn: litli leikurinn gefur engin hraðahlaup" }, area: { en: "open space", is: "opið svæði" }, bout: { en: "a few reps · walk back between", is: "fáar endurtekningar · ganga til baka á milli" }, cite: "" },
    { form: { en: "Starters: easy jog or bike + mobility", is: "Byrjunarlið: létt skokk eða hjól + liðleiki" }, area: { en: "anywhere", is: "hvar sem er" }, bout: { en: "easy · no hard running", is: "rólegt · engin hörð hlaup" }, cite: "" },
  ],
  RECOVERY: [
    { form: { en: "Easy jog or bike + mobility", is: "Létt skokk eða hjól + liðleiki" }, area: { en: "anywhere", is: "hvar sem er" }, bout: { en: "easy · no hard running", is: "rólegt · engin hörð hlaup" }, cite: "" },
    { form: { en: "Light rondo or football tennis", is: "Létt rondó eða fótboltatennis" }, area: { en: "small area", is: "lítið svæði" }, bout: { en: "low intensity · keep it fun", is: "lítil ákefð · hafa það skemmtilegt" }, cite: "" },
  ],
};
const isDevPhase = (phase?: string | null) => phase === "offseason" || phase === "preseason";

/** Every on-pitch example for a day: the stimulus days by phase, the activation / top-up / recovery days
 *  from their own list. A rest day has none. `dayIdea` shows the first; the PDFs print them all. */
export function pitchIdeasFor(input: { stimulus: StimulusType | null; character?: string | null; phase?: string | null }): PitchForm[] {
  const char = String(input.character ?? "").toUpperCase();
  if (char === "OFF") return [];
  if (input.stimulus) return (isDevPhase(input.phase) ? PITCH_DEV : PITCH_INSEASON)[input.stimulus];
  return PITCH_SPECIAL[char] ?? [];
}

const to3Band = (b: string): IdeaBand => (b === "light" ? "low" : b === "moderate" ? "moderate" : "high");

/** No-MD (development / manual) fallback — a sensible band + nominal duration by focus, so dev weeks still
 *  show a planned load. sRPE = rpe × duration; matchPct 0 (no match to reference). */
function devLoad(stimulus: StimulusType | null, character: string): DayIdeaLoad {
  if (character === "RECOVERY") return mkLoad("low", 35, 4);
  if (character === "ACTIVATION" || character === "TOPUP") return mkLoad("low", 40, 5);
  const byStim: Record<StimulusType, { band: IdeaBand; min: number; rpe: number }> = {
    mechanical: { band: "high", min: 75, rpe: 7 },     // strength / max-force
    mixed: { band: "moderate", min: 70, rpe: 6 },       // power / speed
    locomotive: { band: "moderate", min: 65, rpe: 6 },  // conditioning
    technical: { band: "low", min: 50, rpe: 5 },
  };
  const b = stimulus ? byStim[stimulus] : { band: "moderate" as IdeaBand, min: 60, rpe: 6 };
  return mkLoad(b.band, b.min, b.rpe);
}
const mkLoad = (band: IdeaBand, durationMin: number, rpe: number): DayIdeaLoad => ({ band, durationMin, rpe, sessionLoad: rpe * durationMin, matchPct: 0 });

/** Compose the per-day idea. `stimulus` is the caller's characterToStimulus(character) (null for
 *  activation/top-up/recovery/off); `character` is the raw day-character token (upper-cased inside);
 *  `phase` gates the in-season vs development vocabulary. */
export function dayIdea(input: {
  stimulus: StimulusType | null;
  character?: string | null;
  mdDay: string | null;
  dayType: string | null;
  focus: string | null;
  phase?: string | null;
}): DayIdea {
  const char = String(input.character ?? "").toUpperCase();
  const dt = String(input.dayType ?? "").toUpperCase();
  const isOff = char === "OFF" || dt === "OFF" || dt === "GAME";
  const isDev = isDevPhase(input.phase);

  // Focus line: stimulus day → phase-aware map; otherwise the special-day focus.
  const focus: Bi = input.stimulus
    ? (isDev ? FOCUS_DEV : FOCUS_INSEASON)[input.stimulus]
    : (FOCUS_SPECIAL[char] ?? FOCUS_SPECIAL.OFF);

  // Load band + duration: the planned-load model when an MD anchors the day; else a dev fallback (unless OFF).
  let load: DayIdeaLoad | null = null;
  if (!isOff) {
    const psl = planSessionLoad({ mdDay: input.mdDay, dayType: input.dayType, focus: input.focus });
    load = psl.applicable
      ? { band: to3Band(psl.band), durationMin: psl.durationMin, sessionLoad: psl.sessionLoad, matchPct: psl.matchPct, rpe: psl.rpe }
      : devLoad(input.stimulus, char);
  }

  // On-pitch examples: only for stimulus training days (not OFF / activation-only / recovery).
  // The first one only: the day cards stay a glance. `pitchIdeasFor` carries the rest.
  const pitch: PitchForm[] = input.stimulus && !isOff ? (isDev ? PITCH_DEV : PITCH_INSEASON)[input.stimulus].slice(0, 1) : [];

  return { focus, load, pitch };
}

/** Bilingual label + a traffic-safe colour token for a load band (coach colour-coding). Never the
 *  readiness colour — this is a PLANNED-load legibility aid (green=low, cobalt=moderate, amber=high). */
export const LOAD_BAND_META: Record<IdeaBand, { label: Bi; color: string }> = {
  low: { label: { en: "Low", is: "Lágt" }, color: "#1c7a4a" },
  moderate: { label: { en: "Moderate", is: "Miðlungs" }, color: "#2740e6" },
  high: { label: { en: "High", is: "Hátt" }, color: "#de9328" },
};

/** The estimated session-RPE shown as a ±1 target band on the Borg CR-10 scale (clamped 1–10),
 *  e.g. 7 → "6–8". A range reads honestly as planning latitude, not false point-precision. */
export const rpeRange = (rpe: number): string => {
  const r = Math.round(rpe);
  return `${Math.max(1, r - 1)}–${Math.min(10, r + 1)}`;
};
