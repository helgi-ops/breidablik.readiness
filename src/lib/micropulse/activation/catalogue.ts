/**
 * Activation before training — the team's 8–10 min pre-training menu (one exercise per region), shown on the
 * gym TV and on players' phones at /activation/[team]. Pure data; the page looks up each exercise's demo video
 * in `exercise_library` by `videoOf` (the library's `name`), so a clip added to the library shows up here.
 *
 * Source: Helgi's weekly-plan slide (Breiðablik, Jan 2027) + exercises added from the research on 2026-12-07
 * (`isNew`): Ebert 2017, Neto 2020, van den Tillaar 2017, Krommes 2017, Serner 2014, Juan 2024, Hébert-Losier 2012.
 * `videoApprox` = the library clip shows the base version (named on the card so players aren't misled).
 */

export type Bi = { en: string; is: string };

export type ActivationExercise = {
  name: Bi;
  dose: Bi;
  isNew?: boolean;
  /** `exercise_library.name` of the demo clip; omitted when the library has none. */
  videoOf?: string;
  /** The clip shows a base version of the exercise, not the exact variation. */
  videoApprox?: boolean;
  /** Also listed in the warm-up on the "Gym by goal" TV (the coach's call, 2026-12-09: the core exercises). */
  tvWarmUp?: boolean;
};

export type ActivationRegion = {
  id: string;
  title: Bi;
  pick: Bi;
  exercises: ActivationExercise[];
  research: string;
};

export type ActivationMenu = {
  slug: string;
  /** The team the menu belongs to (the gym TV reads the menu by team). */
  teamId: string;
  teamName: string;
  logo: string | null;
  title: Bi;
  subtitle: Bi;
  rules: Bi[];
  regions: ActivationRegion[];
};

const x = (en: string, is: string): Bi => ({ en, is });

export const BREIDABLIK_ACTIVATION: ActivationMenu = {
  slug: "breidablik",
  teamId: "94b52a06-0b83-48da-8664-639ec3486a0c",
  teamName: "Breiðablik",
  logo: "/breidablik-ubk-vector-logo.png",
  title: x("Activation before training", "Virkjun fyrir æfingu"),
  subtitle: x(
    "8–10 min · one exercise per region (glutes: two) · MD-1 & match day: short, fast versions",
    "8–10 mín · ein æfing á svæði (rass: tvær) · MD-1 og leikdagur: stuttar og hraðar útgáfur",
  ),
  rules: [
    x("Holds: build up over 2 s, then push hard. Nothing to fatigue.", "Hald: byggðu upp á 2 sek, ýttu svo fast. Aldrei í þreytu."),
    x("Pain? Pick another exercise for that region and tell the physio.", "Verkur? Veldu aðra æfingu á svæðinu og láttu sjúkraþjálfara vita."),
    x("Order 1 → 9, then the team warm-up. Hip flexors and upper body optional; priming on strength days.", "Röð 1 → 9, svo upphitun liðsins. Mjaðmabeygjur og efri hluti valfrjálst; priming á styrktardögum."),
  ],
  regions: [
    {
      id: "glutes", title: x("Glutes & hips", "Rass og mjaðmir"), pick: x("2 exercises · 2 × 8–10", "2 æfingar · 2 × 8–10"),
      research: "Ebert 2017 · Neto 2020 · Krause Neto 2020 · Macadam 2015",
      exercises: [
        { name: x("Side plank + top-leg lift", "Hliðarplanki + lyfta efri fæti"), dose: x("2 × 5 each side, 3 s at top", "2 × 5 á hlið, 3 sek uppi"), isNew: true, videoOf: "Side Plank", videoApprox: true },
        { name: x("Single-leg bridge / hip-thrust hold", "Einfætt brú / hip-thrust hald"), dose: x("2 × 10 s each side", "2 × 10 sek á hlið"), videoOf: "Single-Leg Hip Thrust" },
        { name: x("Lateral or crossover step-up", "Uppstig til hliðar eða í kross"), dose: x("2 × 5 each side", "2 × 5 á hlið"), isNew: true, videoOf: "Step-Up", videoApprox: true },
        { name: x("Skater squat", "Skater squat"), dose: x("2 × 5 each side", "2 × 5 á hlið"), isNew: true },
        { name: x("Mini-band lateral walk", "Hliðarganga með teygju"), dose: x("2 × 8–10 each way", "2 × 8–10 í hvora átt") },
        { name: x("Clamshell / side-lying abduction", "Skel / fráfærsla á hlið"), dose: x("2 × 8–10", "2 × 8–10"), videoOf: "Clamshell (banded)" },
        { name: x("Standing kickbacks", "Spark aftur standandi"), dose: x("2 × 8–10", "2 × 8–10") },
        { name: x("Deep external rotators on all fours", "Djúpir útsnúningsvöðvar á fjórum"), dose: x("2 × 8–10", "2 × 8–10") },
      ],
    },
    {
      id: "hamstrings", title: x("Hamstrings", "Aftanlæri"), pick: x("1–2 exercises", "1–2 æfingar"),
      research: "van den Tillaar 2017 · McAllister 2014 · Struminger 2013",
      exercises: [
        { name: x("Hamstring iso hold", "Aftanlæris ISO hald"), dose: x("2–3 × 10 s", "2–3 × 10 sek"), videoOf: "Hamstring ISO" },
        { name: x("Single-leg hip extension at different angles", "Einfætt mjaðmarétta í mismunandi hornum"), dose: x("5 per leg", "5 á fót"), videoOf: "ISO Hip Extension (overcoming)", videoApprox: true },
        { name: x("Single-leg RDL with reaches", "Einfætt RDL með teygjum í áttir"), dose: x("5 per leg", "5 á fót"), videoOf: "Single-Leg RDL" },
        { name: x("Med-ball hamstring punches", "Aftanlæris-kýlingar með bolta"), dose: x("5 per leg", "5 á fót") },
        { name: x("Nordic, slow lowering", "Nordic, hæg niðurferð"), dose: x("1 × 3–4", "1 × 3–4"), isNew: true, videoOf: "Nordic Hamstring Curl" },
        { name: x("Lying hamstring kick", "Aftanlærisspark í legu"), dose: x("1 × 3–5 per leg", "1 × 3–5 á fót"), isNew: true },
      ],
    },
    {
      id: "adductors", title: x("Adductors", "Nári"), pick: x("1 exercise", "1 æfing"),
      research: "Krommes 2017 · Serner 2014 · Delmore 2014 · Schaber 2021",
      exercises: [
        { name: x("Adductor iso, knee straight or 45°", "Nára ISO, beint hné eða 45°"), dose: x("2–3 × 10–30 s", "2–3 × 10–30 sek"), videoOf: "Copenhagen ISO", videoApprox: true },
        { name: x("Ball squeeze, knees bent", "Boltakreista, hné beygð"), dose: x("3 × 5 s, build to max", "3 × 5 sek, upp í hámark"), isNew: true, videoOf: "Adductor Plate Squeeze" },
        { name: x("Copenhagen, short lever", "Copenhagen, stutt vogarstöng"), dose: x("1 × 5 each side", "1 × 5 á hlið"), isNew: true, videoOf: "Copenhagen Adductor" },
        { name: x("Adductor lunge", "Nára-útfall"), dose: x("5 per leg", "5 á fót"), videoOf: "Lateral Lunge", videoApprox: true },
        { name: x("Adductor lateral slide", "Nára-hliðarrennsli"), dose: x("5 per leg", "5 á fót") },
      ],
    },
    {
      id: "quads", title: x("Quads & knee", "Framlæri og hné"), pick: x("1 exercise", "1 æfing"),
      research: "Oranchuk 2019",
      exercises: [
        { name: x("Split squat iso (VMO)", "Split squat ISO (VMO)"), dose: x("3 × 5 s", "3 × 5 sek"), videoOf: "ISO Split Squat Hold" },
        { name: x("Spanish squat hold", "Spænsk hnébeygja, hald"), dose: x("3–5 × 2–3 s", "3–5 × 2–3 sek"), videoOf: "Spanish Squat" },
        { name: x("Iso split squat, drive", "ISO split squat, ýting"), dose: x("2–3 s holds", "2–3 sek hald"), videoOf: "ISO Split-Stance Drive" },
      ],
    },
    {
      id: "ankle", title: x("Ankle & calf", "Ökkli og kálfi"), pick: x("1 exercise", "1 æfing"),
      research: "Herman 2012 · Hébert-Losier 2012",
      exercises: [
        { name: x("Ankle iso", "Ökkla ISO"), dose: x("3–6 × 5 s", "3–6 × 5 sek"), videoOf: "Ankle ISO" },
        { name: x("Isometric eversion", "ISO útsnúningur ökkla"), dose: x("3–6 × 5 s", "3–6 × 5 sek") },
        { name: x("Fibularis heel raises (big-toe emphasis)", "Hælalyftur, þungi á stórutá"), dose: x("2 × 8", "2 × 8"), videoOf: "Calf Raise", videoApprox: true },
        { name: x("Bent-knee calf raise hold (soleus)", "Kálfahald með beygt hné (soleus)"), dose: x("3 × 5 s each side", "3 × 5 sek á fót"), isNew: true, videoOf: "ISO Calf Raise Hold (Single-Leg)", videoApprox: true },
        { name: x("Pogo jumps", "Pogo hopp"), dose: x("15 pogos", "15 hopp"), videoOf: "Pogo Jump" },
      ],
    },
    {
      id: "trunk", title: x("Trunk", "Bolur"), pick: x("All exercises", "Allar æfingar"),
      research: "Oliva-Lozano & Muyor 2020",
      exercises: [
        { name: x("Pallof press + reactive", "Pallof press + viðbragð"), dose: x("10 + 5", "10 + 5"), videoOf: "Pallof Press", tvWarmUp: true },
        { name: x("Overhead side plank + reactive", "Hliðarplanki, hendi upp + viðbragð"), dose: x("10 + 5 each side", "10 + 5 á hlið"), videoOf: "Side Plank", videoApprox: true, tvWarmUp: true },
        { name: x("Overhead plank", "Planki, hendur upp"), dose: x("10 + 5", "10 + 5"), videoOf: "Plank", videoApprox: true, tvWarmUp: true },
        { name: x("Med-ball oblique throw (+ lateral step)", "Boltakast á ská (+ hliðarskref)"), dose: x("5 throws each side", "5 köst á hlið"), videoOf: "Medicine Ball Rotational Throw", videoApprox: true },
      ],
    },
    {
      id: "hipflexors", title: x("Hip flexors", "Mjaðmabeygjur"), pick: x("Optional · 1 exercise", "Valfrjálst · 1 æfing"),
      research: "Juan 2024 (sit-ups barely load the hip flexors)",
      exercises: [
        { name: x("Standing knee-drive hold, knee at 90°", "Hnélyfta standandi, hald í 90°"), dose: x("2 × 10 s each side", "2 × 10 sek á fót"), isNew: true, videoOf: "ISO Hip Flexion (overcoming)", videoApprox: true },
        { name: x("Straight-leg raise hold, leg turned out", "Beinfótalyfta, hald, fótur snúinn út"), dose: x("2 × 10 s each side", "2 × 10 sek á fót"), isNew: true },
        { name: x("Lying double-leg lift, slow", "Tvífótalyfta í legu, hæg"), dose: x("2 × 6", "2 × 6"), isNew: true },
      ],
    },
    {
      id: "upper", title: x("Upper body", "Efri hluti"), pick: x("Optional", "Valfrjálst"),
      research: "Breiðablik practice",
      exercises: [
        { name: x("Med-ball chest passes at different angles", "Bringukast með bolta, mismunandi horn"), dose: x("2 × 5, 5 s between", "2 × 5, 5 sek á milli"), videoOf: "Medicine Ball Chest Pass" },
        { name: x("Isometric pulls", "ISO tog"), dose: x("2 × 5", "2 × 5") },
        { name: x("Plyo push-ups", "Sprengiarmbeygjur"), dose: x("2 × 5", "2 × 5"), videoOf: "Plyo Push-Up" },
      ],
    },
    {
      id: "priming", title: x("Priming", "Priming"), pick: x("Strength day only", "Aðeins á styrktardegi"),
      research: "Russell 2015 · Zois 2011",
      exercises: [
        { name: x("DB snatch, 1 arm", "Hantel snatch, ein hönd"), dose: x("5 per arm", "5 á hönd"), videoOf: "DB Snatch" },
        { name: x("Or iso mid-thigh pull 1 s", "Eða ISO mid-thigh pull 1 sek"), dose: x("× 10", "× 10"), videoOf: "ISO Mid-Thigh Pull" },
        { name: x("Box jumps (if not in the strength programme)", "Kassastökk (ef ekki í styrktarprógrammi)"), dose: x("5", "5"), videoOf: "Box Jump" },
      ],
    },
  ],
};

const MENUS: Record<string, ActivationMenu> = { breidablik: BREIDABLIK_ACTIVATION };

export function activationMenu(slug: string): ActivationMenu | null {
  return MENUS[slug.toLowerCase()] ?? null;
}

/** The team's activation menu, by team id (null when the team has none). */
export function activationMenuForTeam(teamId: string): ActivationMenu | null {
  return Object.values(MENUS).find((m) => m.teamId === teamId) ?? null;
}

/** The menu's exercises also listed in the gym TV's warm-up (`tvWarmUp`), in the menu's order. */
export function tvWarmUpExercises(menu: ActivationMenu): ActivationExercise[] {
  return menu.regions.flatMap((r) => r.exercises.filter((e) => e.tvWarmUp));
}

/** Every library name the menu needs a clip for (one query). */
export function videoNames(menu: ActivationMenu): string[] {
  return [...new Set(menu.regions.flatMap((r) => r.exercises.map((e) => e.videoOf).filter((v): v is string => !!v)))];
}
