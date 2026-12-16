"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { estimateSsgIntensity, bandColorClasses } from "@/lib/ssg-intensity";
import { classifyDrillStimulus, resolveDrillStimulus, stimulusInfo, stimulusColorClasses, type StimulusType } from "@/lib/drill-stimulus";
import {
  getFormatRecommendation,
  getFormatTag,
  formatGoalColorClasses,
  checkBoutDuration,
} from "@/lib/drill-recommendations";
import DrillPdfImporter from "./DrillPdfImporter";
import { isSpaceGame, suggestStimulusFromArea } from "@/lib/micropulse/pitchSession/ssgPitch";
import { useLang, type Lang } from "@/lib/lang";
import { MeasuredIntensityLine, useMeasuredIntensity } from "@/components/coach/MeasuredIntensity";
import {
  CATALOGUE_EVIDENCE_KEYS,
  CATEGORY_CODES,
  CATEGORY_LABEL,
  DEFAULT_EVIDENCE,
  GOAL_TYPES,
  GOAL_TYPE_LABEL,
  MARKINGS,
  MARKING_LABEL,
  SURFACES,
  SURFACE_LABEL,
  codeFitsCategory,
  deriveCategoryCode,
  isCategoryCode,
  isSizeClassCode,
  nextFreeCode,
  playersFromFormat,
  sizeClass,
  type CategoryCode,
} from "@/lib/micropulse/drillCatalogue";
import { RefKeyChips, RefKeyList, useRefsForKeys } from "./CiteRefs";
import type { ResolvedMedia } from "@/lib/micropulse/library/media";
import {
  drillMovementLines,
  movementValueText,
  measuredSourceText,
  codLeftPct,
  hideGpsTile,
  MOVEMENT_CITATIONS,
} from "@/lib/micropulse/drillActuals/movementRead";

// ── Football categories ──
type FootballCategory =
  | "possession"
  | "ssg"
  | "transition"
  | "running"
  | "finishing"
  | "warmup"
  | "other";

// ── Basketball categories ──
type BasketballCategory =
  | "shooting"
  | "fast_break"
  | "half_court_offense"
  | "defense"
  | "conditioning"
  | "warmup"
  | "other";

type Category = FootballCategory | BasketballCategory;

const FOOTBALL_CATEGORIES: FootballCategory[] = [
  "possession",
  "ssg",
  "transition",
  "running",
  "finishing",
  "warmup",
  "other",
];

const BASKETBALL_CATEGORIES: BasketballCategory[] = [
  "shooting",
  "fast_break",
  "half_court_offense",
  "defense",
  "conditioning",
  "warmup",
  "other",
];

const CATEGORY_LABELS_EN: Record<Category, string> = {
  // Football
  possession: "Possession",
  ssg: "SSG",
  transition: "Transition",
  running: "Running",
  finishing: "Finishing",
  // Basketball
  shooting: "Shooting",
  fast_break: "Fast Break",
  half_court_offense: "Half-Court Offense",
  defense: "Defense",
  conditioning: "Conditioning",
  // Shared
  warmup: "Warm-up",
  other: "Other",
};

const CATEGORY_LABELS_IS: Record<Category, string> = {
  possession: "Bolthald",
  ssg: "SSG",
  transition: "Umskipti",
  running: "Hlaup",
  finishing: "Klárunaræfingar",
  shooting: "Skot",
  fast_break: "Hraðupphlaup",
  half_court_offense: "Sókn á hálfum velli",
  defense: "Vörn",
  conditioning: "Þrek",
  warmup: "Upphitun",
  other: "Annað",
};

function getCategoryLabels(lang: Lang): Record<Category, string> {
  return lang === "IS" ? CATEGORY_LABELS_IS : CATEGORY_LABELS_EN;
}

function getCategoriesForSport(sport: string | null): Category[] {
  if (sport === "basketball") return BASKETBALL_CATEGORIES;
  return FOOTBALL_CATEGORIES;
}

function isFootballSport(sport: string | null): boolean {
  return sport !== "basketball";
}

export type Drill = {
  id: string;
  team_id: string;
  category: Category;
  drill_name: string;
  description: string | null;
  drill_format: string | null;
  field_length_m: number | null;
  field_width_m: number | null;
  total_players: number | null;
  reps: string | null;
  stimulus_type: string | null;
  archived_at: string | null;
  field_area_m2: number | null;
  area_per_player_m2: number | null;
  duration_min: number | null;
  distance_m: number | null;
  vel_b5: number | null;
  vel_b6: number | null;
  hir_total: number | null;
  player_load: number | null;
  player_load_per_min: number | null;
  accel_b23: number | null;
  decel_b23: number | null;
  accel_b23_avg: number | null;
  decel_b23_avg: number | null;
  accel_total: number | null;
  decel_total: number | null;
  max_velocity: number | null;
  metabolic_power_avg: number | null;
  metabolic_power_peak: number | null;
  hmld_m: number | null;
  time_above_threshold_s: number | null;
  metabolic_estimated: boolean;
  // ── Basketball BMP (Catapult) ──
  jump_count: number | null;
  ima_cod_total: number | null;
  high_ima: number | null;
  // ── IMA movement (measured from a synced session; may be absent on older rows) ──
  ima_accel?: number | null;
  ima_decel?: number | null;
  ima_accel_low?: number | null;
  ima_accel_med?: number | null;
  ima_accel_high?: number | null;
  ima_decel_low?: number | null;
  ima_decel_med?: number | null;
  ima_decel_high?: number | null;
  ima_cod_left?: number | null;
  ima_cod_right?: number | null;
  ima_cod_med?: number | null;
  ima_cod_low?: number | null;
  long_runs?: number | null;
  long_run_strides?: number | null;
  measured_on?: string | null;
  measured_players?: number | null;
  measured_no_gps?: boolean | null;
  diagram_url: string | null;
  video_url: string | null;
  cup_principle: string | null;
  source:
    | "seed"
    | "coach"
    | "catapult"
    | "public_template";
  created_by: string | null;
  created_at: string;
  updated_at: string;
  // ── Ownership (coach-owned library follows the coach; team-owned stays
  //    with the club; public is system-curated)
  owner_type?: "coach" | "team" | "public";
  owner_coach_id?: string | null;
  // Set by the list endpoint: true when an uploaded video clip (coach_media) is attached,
  // and a short-lived signed URL to that clip (for the card thumbnail + inline play).
  has_clip?: boolean;
  clip_url?: string | null;
  // ── Drill catalogue 2027 (drillCatalogue.ts): code, players, rules, evidence ──
  drill_code?: string | null;
  category_code?: string | null;
  outfield_players?: number | null;
  neutrals?: number | null;
  goalkeepers?: number | null;
  goal_type?: string | null;
  touch_limit?: number | null;
  transfer_areas?: number | null;
  marking?: string | null;
  offside?: boolean | null;
  rest_between_reps_s?: number | null;
  coach_encouragement?: boolean | null;
  surface?: string | null;
  evidence_keys?: string[] | null;
  variant_of?: string | null;
};

export type DrillScope = "all" | "my" | "team" | "public" | "general";

const DRILL_COPY = {
  EN: {
    // Scope
    scopeAll: "All",
    scopeMy: "My library",
    scopeTeam: "Team library",
    scopePublic: "Public",
    scopeGeneral: "General",
    scopeMyTitle: "Drills that follow you between clubs",
    scopeTeamTitle: "Drills owned by this team",
    scopePublicTitle: "Public MicroPulse baseline drills",
    scopeAllTitle: "Everything you can access",
    scopeGeneralTitle: "The club's shared bank (team + public)",
    scopeMyHint: "Your personal library — follows you if you switch clubs",
    scopeTeamHint: "Shared with the team • all team coaches can see",
    scopePublicHint: "Public MicroPulse baseline drills",
    scopeAllHint: "Full library (mine + team + public)",
    scopeGeneralHint: "Shared club bank • team + public (your personal drills are in My library)",
    // Header
    title: "Drill Library",
    countDrills: "drills",
    countFromCoach: "from coach",
    countArchived: "archived",
    importPdf: "Import PDF",
    newDrill: "New drill",
    archive: "Archive",
    unarchive: "Unarchive",
    archivedToggle: "Archived",
    archivedHint: "Set aside — hidden from the library + session builder, not deleted.",
    archivedEmpty: "No archived drills.",
    errArchive: "Could not archive the drill.",
    // Filters
    allCategories: "All categories",
    searchPlaceholder: "Search by name / description…",
    plMin: "PL min",
    plMax: "PL max",
    // States
    loading: "Loading…",
    noDrills: "No drills found.",
    // Badges
    badgeMineTitle: "In your personal library — follows you between clubs",
    badgeTeamTitle: "Team-owned — all team coaches can see",
    badgePublicTitle: "Public MicroPulse baseline library",
    badgeMine: "👤 Mine",
    badgeTeam: "🏟 Team",
    badgePublic: "🌐 Public",
    // Card
    field: "Field",
    edit: "Edit",
    duplicate: "Duplicate",
    delete: "Delete",
    // Confirmations / errors
    confirmDelete: "Delete this drill?",
    errAuth: "Authentication missing",
    errFetch: "Error fetching",
    errSave: "Error saving",
    errDelete: "Error deleting",
    errGeneric: "Error",
    // Detail modal
    estLoad: "Estimated load",
    bestFor: "Best suited for",
    basedOn: "Based on",
    fieldAndPlayers: "Field and players",
    fieldLxW: "Field (L × W)",
    area: "Area",
    numPlayers: "Number of players",
    numPlayersHelp: "Players on the pitch, floaters included. Not keepers, and not players on the line: write those in the format as +4L (Riboli 2020).",
    pitchRequired: "Small-sided games and possession need length, width and players: the pitch size per player sets what the game gives.",
    stimSuggested: "Suggested from pitch size",
    stimSuggestUse: "Use",
    stimSuggestNote: "Once the drill has GPS data from 3–5 sessions, the measured reading wins.",
    m2PerPlayerFradua: "m² / player (Fradua target: 65–110)",
    timeAndDistance: "Time and distance",
    reset: "Reset",
    min: "min",
    scaledLabel: "Scaled to",
    ofOriginal: "of original",
    loadGps: "Load (GPS / Catapult)",
    loadIndoor: "Load (Catapult Indoor)",
    plPerMin: "PL / min",
    metabolicEstimated: "estimated from PL",
    // Share / claim
    confirmShareTeam: "Share this drill with the team? A copy will be saved to the team library.",
    shareTitle: "Saves a copy to the team library",
    shareBtn: "🏟 Share with team",
    confirmClaim: "Copy drill to My library? The copy follows you between clubs.",
    claimTitle: "Creates a personal copy that follows you between clubs",
    claimBtn: "👤 Copy to My library",
    // Create/edit modal
    editDrill: "Edit drill",
    newDrillTitle: "New drill",
    saveMyCheckbox: "👤 Save to My library (personal)",
    saveMyHint: "— follows you between clubs. By default drills are saved to the Team library where all team coaches can see.",
    category: "Category",
    name: "Name*",
    formatLabel: "Format (e.g. 5v5+2)",
    repsLabel: "Reps (e.g. 4x75s)",
    description: "Description",
    videoLabel: "Video link (YouTube/Vimeo)",
    watchVideo: "Watch video",
    videoOr: "— or upload a video file (private) —",
    videoUpload: "Upload a video file",
    videoUploadHint: "Stored privately (max 200 MB). Prefer a link when you can — uploads use cloud storage.",
    aiGenerate: "Generate description with AI",
    aiGenerating: "Reading the video…",
    aiReadingLink: "Reading the video's title/description…",
    aiNeedVideo: "Add a video file or a YouTube/Vimeo link first.",
    aiCorsHint: "This host blocks reading the video — download it and upload the file instead.",
    aiLinkNote: "Drafted from the video's own title/description (not the footage) — review it.",
    aiDraftNote: "AI draft — review and edit before saving.",
    stimulusLabel: "Stimulus (pitch)",
    stimulusAuto: "Auto (from GPS)",
    drillClips: "Uploaded clips",
    cupLabel: "CUPs principle (Owen)",
    cupNone: "— none —",
    cupCollective: "Collective (whole team)",
    cupUnit: "Unit (line/group)",
    cupPositional: "Positional (role)",
    fieldLength: "Field length (m)",
    fieldWidth: "Field width (m)",
    m2PerPlayerComputed: "m² / player (computed)",
    duration: "Duration (min)",
    distance: "Distance (m)",
    playerLoad: "Player Load",
    plPerMinComputed: "computed",
    cancel: "Cancel",
    saving: "Saving…",
    save: "Save",
  },
  IS: {
    scopeAll: "Allt",
    scopeMy: "Mitt safn",
    scopeTeam: "Liðasafn",
    scopePublic: "Almennt",
    scopeGeneral: "General",
    scopeMyTitle: "Drillur sem fylgja þér milli klúbba",
    scopeTeamTitle: "Drillur sem eru eign þessa liðs",
    scopePublicTitle: "Almennar grunndrillur frá MicroPulse",
    scopeAllTitle: "Allt sem þú hefur aðgang að",
    scopeGeneralTitle: "Sameiginlegur banki klúbbsins (lið + almennt)",
    scopeMyHint: "Persónulegt safn þitt — fylgir þér ef þú skiptir um klúbb",
    scopeTeamHint: "Sameiginlegt lið • allir þjálfarar liðsins sjá",
    scopePublicHint: "Opin sýning á MicroPulse grunndrillum",
    scopeAllHint: "Allt safn (mitt + lið + almennt)",
    scopeGeneralHint: "Sameiginlegur klúbbbanki • lið + almennt (þínar eigin drillur eru í Mitt safn)",
    title: "Drillusafn",
    countDrills: "drillur",
    countFromCoach: "frá þjálfara",
    countArchived: "í geymslu",
    importPdf: "Flytja inn PDF",
    newDrill: "Ný drilla",
    archive: "Geyma",
    unarchive: "Taka úr geymslu",
    archivedToggle: "Geymt",
    archivedHint: "Sett til hliðar — falið úr safninu + session builder, ekki eytt.",
    archivedEmpty: "Engar drillur í geymslu.",
    errArchive: "Gat ekki geymt drilluna.",
    allCategories: "Allir flokkar",
    searchPlaceholder: "Leita eftir nafni / lýsingu…",
    plMin: "PL mín",
    plMax: "PL hám",
    loading: "Hleð…",
    noDrills: "Engar drillur fundust.",
    badgeMineTitle: "Í þínu persónulega safni — fylgir þér milli klúbba",
    badgeTeamTitle: "Eign liðsins — allir þjálfarar liðsins sjá",
    badgePublicTitle: "Almennt MicroPulse grunn-safn",
    badgeMine: "👤 Mitt",
    badgeTeam: "🏟 Lið",
    badgePublic: "🌐 Almennt",
    field: "Völlur",
    edit: "Breyta",
    duplicate: "Afrita",
    delete: "Eyða",
    confirmDelete: "Eyða þessari drillu?",
    errAuth: "Vantar auðkenningu",
    errFetch: "Villa við að sækja",
    errSave: "Villa við að vista",
    errDelete: "Villa við að eyða",
    errGeneric: "Villa",
    estLoad: "Áætlað álag",
    bestFor: "Passar best fyrir",
    basedOn: "Byggt á",
    fieldAndPlayers: "Völlur og leikmenn",
    fieldLxW: "Völlur (L × B)",
    area: "Flatarmál",
    numPlayers: "Fjöldi leikmanna",
    numPlayersHelp: "Leikmenn inni á vellinum, aukamenn meðtaldir. Ekki markverðir og ekki leikmenn á línunni: skráðu þá í form sem +4L (Riboli 2020).",
    pitchRequired: "Fámennir leikir og boltahald þurfa lengd, breidd og leikmenn: völlur á hvern leikmann ræður hvað leikurinn gefur.",
    stimSuggested: "Tillaga út frá vallarstærð",
    stimSuggestUse: "Nota",
    stimSuggestNote: "Þegar GPS-gögn eru komin úr 3–5 æfingum ræður mælingin.",
    m2PerPlayerFradua: "m² / leikm (Fradua viðmið: 65–110)",
    timeAndDistance: "Tími og vegalengd",
    reset: "Endurstilla",
    min: "mín",
    scaledLabel: "Skalað",
    ofOriginal: "af upprunalegu",
    loadGps: "Álag (GPS / Catapult)",
    loadIndoor: "Álag (Catapult Indoor)",
    plPerMin: "PL / mín",
    metabolicEstimated: "áætlað frá PL",
    confirmShareTeam: "Deila þessari drillu með liðinu? Afrit af henni verður vistað í liðsafninu.",
    shareTitle: "Vistar afrit af drillu í liðasafninu",
    shareBtn: "🏟 Deila með liði",
    confirmClaim: "Afrita drillu í Mitt safn? Afritið fylgir þér milli klúbba.",
    claimTitle: "Býr til persónulegt afrit sem fylgir þér milli klúbba",
    claimBtn: "👤 Afrita í Mitt safn",
    editDrill: "Breyta drillu",
    newDrillTitle: "Ný drilla",
    saveMyCheckbox: "👤 Vista í Mitt safn (persónulegt)",
    saveMyHint: "— fylgir þér milli klúbba. Sjálfgefið er að vista í Liðasafn þar sem allir þjálfarar liðsins sjá.",
    category: "Flokkur",
    name: "Nafn*",
    formatLabel: "Format (t.d. 5v5+2)",
    repsLabel: "Reps (t.d. 4x75sek)",
    description: "Lýsing",
    videoLabel: "Myndbandshlekkur (YouTube/Vimeo)",
    watchVideo: "Horfa á myndband",
    videoOr: "— eða hlaðið upp myndbandsskrá (einka) —",
    videoUpload: "Hlaða upp myndbandsskrá",
    videoUploadHint: "Geymt sem einkaefni (hám. 200 MB). Notaðu hlekk þegar hægt er — upphleðsla nýtir skýjapláss.",
    aiGenerate: "Búa til lýsingu með AI",
    aiGenerating: "Les myndbandið…",
    aiReadingLink: "Les titil/lýsingu myndbandsins…",
    aiNeedVideo: "Bættu fyrst við myndbandsskrá eða YouTube/Vimeo hlekk.",
    aiCorsHint: "Þessi hýsing leyfir ekki lestur myndbandsins — sæktu það og hlaðið upp skránni í staðinn.",
    aiLinkNote: "Dregið úr titli/lýsingu myndbandsins sjálfs (ekki upptökunni) — yfirfarðu það.",
    aiDraftNote: "AI drög — yfirfarðu og lagfærðu áður en þú vistar.",
    stimulusLabel: "Álagsgerð (völlur)",
    stimulusAuto: "Sjálfvirkt (úr GPS)",
    drillClips: "Upphlaðnar klippur",
    cupLabel: "CUPs-meginregla (Owen)",
    cupNone: "— engin —",
    cupCollective: "Collective (allt liðið)",
    cupUnit: "Unit (lína/hópur)",
    cupPositional: "Positional (staða)",
    fieldLength: "Lengd vallar (m)",
    fieldWidth: "Breidd vallar (m)",
    m2PerPlayerComputed: "m² / leikmann (reiknað)",
    duration: "Duration (min)",
    distance: "Distance (m)",
    playerLoad: "Player Load",
    plPerMinComputed: "reiknað",
    cancel: "Hætta við",
    saving: "Vista…",
    save: "Vista",
  },
} as const;

type FormState = {
  category: Category;
  drill_name: string;
  description: string;
  drill_format: string;
  stimulus_type: string;
  video_url: string;
  cup_principle: string;
  field_length_m: number | null;
  field_width_m: number | null;
  total_players: number | null;
  reps: string;
  duration_min: number | null;
  distance_m: number | null;
  vel_b5: number | null;
  vel_b6: number | null;
  hir_total: number | null;
  player_load: number | null;
  player_load_per_min: number | null;
  accel_b23: number | null;
  decel_b23: number | null;
  accel_b23_avg: number | null;
  decel_b23_avg: number | null;
  accel_total: number | null;
  decel_total: number | null;
  max_velocity: number | null;
  metabolic_power_avg: number | null;
  metabolic_power_peak: number | null;
  hmld_m: number | null;
  time_above_threshold_s: number | null;
  // ── Basketball BMP ──
  jump_count: number | null;
  ima_cod_total: number | null;
  high_ima: number | null;
  ima_accel: number | null;
  ima_decel: number | null;
} & CatalogueForm;

/** The drill catalogue part of the form. `category_code` holds only a coach's choice; games on goals
 *  always take their size class from the pitch (Herzig 2026). */
type CatalogueForm = {
  drill_code: string;
  category_code: string;
  outfield_players: number | null;
  neutrals: number | null;
  goalkeepers: number | null;
  goal_type: string;
  touch_limit: number | null;
  transfer_areas: number | null;
  marking: string;
  offside: boolean | null;
  rest_between_reps_s: number | null;
  coach_encouragement: boolean | null;
  surface: string;
  evidence_keys: string[];
};

const emptyCatalogue: CatalogueForm = {
  drill_code: "",
  category_code: "",
  outfield_players: null,
  neutrals: null,
  goalkeepers: null,
  goal_type: "",
  touch_limit: null,
  transfer_areas: null,
  marking: "",
  offside: null,
  rest_between_reps_s: null,
  coach_encouragement: null,
  surface: "",
  evidence_keys: [],
};

function catalogueFormFrom(d: Drill): CatalogueForm {
  return {
    drill_code: d.drill_code ?? "",
    category_code: d.category_code ?? "",
    outfield_players: d.outfield_players ?? null,
    neutrals: d.neutrals ?? null,
    goalkeepers: d.goalkeepers ?? null,
    goal_type: d.goal_type ?? "",
    touch_limit: d.touch_limit ?? null,
    transfer_areas: d.transfer_areas ?? null,
    marking: d.marking ?? "",
    offside: d.offside ?? null,
    rest_between_reps_s: d.rest_between_reps_s ?? null,
    coach_encouragement: d.coach_encouragement ?? null,
    surface: d.surface ?? "",
    evidence_keys: d.evidence_keys ?? [],
  };
}

const CAT_COPY = {
  EN: {
    section: "Definition",
    sectionHint: "Set before the drill is run. The code ties Catapult periods to the drill: name each period like “S04 4v4+2 30x25 L2”.",
    code: "Drill code",
    codeNext: "Next free code",
    codeUse: "Use",
    codeMismatch: (code: string, cat: string) => `The code ${code} does not fit a ${cat} drill. Pick a ${cat} code.`,
    codeBadFormat: "A code is a letter and 2–3 digits, e.g. S04.",
    catCode: "Category code",
    catCodeAuto: "set by pitch size per player",
    catCodeNone: "— pick —",
    outfield: "Outfield players",
    neutrals: "Neutrals / floaters",
    goalkeepers: "Goalkeepers",
    fromFormat: "Fill from format",
    totalComputed: "Players counted (outfield + neutrals)",
    sizeClass: "Size class",
    goalType: "Goals",
    areas: "Areas",
    areasOne: "One area",
    areasMany: (k: number) => `${k} areas with a run across`,
    areasHelp: "Length and width are one area. m² per player is the space in the area the ball is in.",
    touch: "Touch limit",
    touchFree: "Free",
    marking: "Marking",
    offside: "Offside",
    rest: "Rest between reps (s)",
    encouragement: "Coach encouragement",
    surface: "Surface",
    yes: "Yes",
    no: "No",
    unset: "—",
    evidence: "Research",
    evidenceHint: "Suggested for this category; tap to add or remove. Rondos, passing drills and finishing have no adult load study yet.",
    evidenceDetails: "References",
    variantTitle: "Save as a new variant?",
    variantSave: (code: string | null) => (code ? `Save as new variant (${code})` : "Save as new variant"),
    variantName: "variant",
    variantChanged: "Changed",
  },
  IS: {
    section: "Skilgreining",
    sectionHint: "Sett áður en æfingin er keyrð. Kóðinn tengir Catapult-kafla við æfinguna: nefndu hvern kafla t.d. „S04 4v4+2 30x25 L2“.",
    code: "Kóði æfingar",
    codeNext: "Næsti lausi kóði",
    codeUse: "Nota",
    codeMismatch: (code: string, cat: string) => `Kóðinn ${code} passar ekki við ${cat}-æfingu. Veldu ${cat}-kóða.`,
    codeBadFormat: "Kóði er bókstafur og 2–3 tölustafir, t.d. S04.",
    catCode: "Flokkakóði",
    catCodeAuto: "ræðst af m² á leikmann",
    catCodeNone: "— veldu —",
    outfield: "Útileikmenn",
    neutrals: "Hlutlausir / aukamenn",
    goalkeepers: "Markmenn",
    fromFormat: "Fylla út úr formi",
    totalComputed: "Leikmenn taldir (útileikmenn + hlutlausir)",
    sizeClass: "Stærðarflokkur",
    goalType: "Mörk",
    areas: "Svæði",
    areasOne: "Eitt svæði",
    areasMany: (k: number) => `${k} svæði með flutningi á milli`,
    areasHelp: "Lengd og breidd eiga við eitt svæði. m² á leikmann er plássið á svæðinu sem boltinn er á.",
    touch: "Snertingar",
    touchFree: "Frjálst",
    marking: "Völdun",
    offside: "Rangstaða",
    rest: "Hvíld milli lota (s)",
    encouragement: "Hvatning þjálfara",
    surface: "Undirlag",
    yes: "Já",
    no: "Nei",
    unset: "—",
    evidence: "Rannsóknir",
    evidenceHint: "Tillaga fyrir þennan flokk; smelltu til að bæta við eða taka út. Reitir, sendingaæfingar og afgreiðsla eiga enn enga álagsrannsókn á fullorðnum.",
    evidenceDetails: "Heimildir",
    variantTitle: "Vista sem nýtt afbrigði?",
    variantSave: (code: string | null) => (code ? `Vista sem nýtt afbrigði (${code})` : "Vista sem nýtt afbrigði"),
    variantName: "afbrigði",
    variantChanged: "Breytt",
  },
} as const;

const DEFINING_LABEL: Record<string, { en: string; is: string }> = {
  field_length_m: { en: "length", is: "lengd" },
  field_width_m: { en: "width", is: "breidd" },
  total_players: { en: "players", is: "leikmenn" },
  outfield_players: { en: "outfield players", is: "útileikmenn" },
  neutrals: { en: "neutrals", is: "hlutlausir" },
  goalkeepers: { en: "goalkeepers", is: "markmenn" },
};

const triState = (v: boolean | null) => (v == null ? "" : v ? "yes" : "no");
const fromTri = (s: string): boolean | null => (s === "yes" ? true : s === "no" ? false : null);

const emptyForm: FormState = {
  ...emptyCatalogue,
  category: "possession",
  drill_name: "",
  description: "",
  drill_format: "",
  stimulus_type: "",
  video_url: "",
  cup_principle: "",
  field_length_m: null,
  field_width_m: null,
  total_players: null,
  reps: "",
  duration_min: null,
  distance_m: null,
  vel_b5: null,
  vel_b6: null,
  hir_total: null,
  player_load: null,
  player_load_per_min: null,
  accel_b23: null,
  decel_b23: null,
  accel_b23_avg: null,
  decel_b23_avg: null,
  accel_total: null,
  decel_total: null,
  max_velocity: null,
  metabolic_power_avg: null,
  metabolic_power_peak: null,
  hmld_m: null,
  time_above_threshold_s: null,
  jump_count: null,
  ima_cod_total: null,
  high_ima: null,
  ima_accel: null,
  ima_decel: null,
};

/** Classify a drill's video_url for in-modal embedding: YouTube/Vimeo → player iframe,
 *  a direct file → a <video> tag, anything else → a plain external link (fallback). */
function embedVideo(url: string): { type: "youtube" | "vimeo" | "file" | "link"; src: string } {
  const u = url.trim();
  const yt = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/i);
  if (yt) return { type: "youtube", src: `https://www.youtube.com/embed/${yt[1]}` };
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vm) return { type: "vimeo", src: `https://player.vimeo.com/video/${vm[1]}` };
  if (/\.(mp4|mov|webm|m4v|ogg)(\?|#|$)/i.test(u)) return { type: "file", src: u };
  return { type: "link", src: u };
}

/** A card thumbnail for a drill: its diagram, a YouTube poster, a Vimeo poster (resolved via oEmbed),
 *  else a generic video tile. */
function drillThumb(d: { video_url: string | null; diagram_url: string | null; has_clip?: boolean; clip_url?: string | null }): { img: string } | { vimeo: string } | { clip: string } | { video: true } | null {
  if (d.diagram_url) return { img: d.diagram_url };
  const url = (d.video_url ?? "").trim();
  if (!url) {
    // Uploaded clip → show its first frame as the poster (signed URL), else a generic video tile.
    if (d.clip_url) return { clip: d.clip_url };
    return d.has_clip ? { video: true } : null;
  }
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/i);
  if (yt) return { img: `https://img.youtube.com/vi/${yt[1]}/hqdefault.jpg` };
  if (/vimeo\.com\/(?:video\/)?\d+/i.test(url)) return { vimeo: url };
  return { video: true };
}

/** Does this drill have a playable video (an external link OR an uploaded clip)? */
function hasPlayableVideo(d: { video_url: string | null; has_clip?: boolean }): boolean {
  return !!(d.video_url && d.video_url.trim()) || !!d.has_clip;
}

/** Bilingual labels for the pitch-stimulus axis (form dropdown). */
const STIM_LABEL: Record<StimulusType, { en: string; is: string }> = {
  mechanical: { en: "Mechanical", is: "Vélrænt" },
  locomotive: { en: "Locomotive", is: "Hlaupaálag" },
  mixed: { en: "Mixed", is: "Blandað" },
  technical: { en: "Technical", is: "Tæknilegt" },
};
const STIM_OPTS: StimulusType[] = ["mechanical", "locomotive", "mixed", "technical"];

/** "Archived today / 1 day ago / N days ago" for a drill's archived_at timestamp. */
function archivedAgoLabel(archivedAt: string | null, isIS: boolean): string | null {
  if (!archivedAt) return null;
  const then = new Date(archivedAt).getTime();
  if (!Number.isFinite(then)) return null;
  const days = Math.max(0, Math.floor((Date.now() - then) / 86_400_000));
  if (isIS) return days === 0 ? "Geymt í dag" : days === 1 ? "Geymt fyrir 1 degi" : `Geymt fyrir ${days} dögum`;
  return days === 0 ? "Archived today" : days === 1 ? "Archived 1 day ago" : `Archived ${days} days ago`;
}

/** Module cache: Vimeo URL → resolved poster (null = resolved-but-none, so we never refetch). */
const vimeoThumbCache = new Map<string, string | null>();

/** Lazily resolves + renders a Vimeo poster (oEmbed via the server), falling back to a video tile. */
function VimeoThumb({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(() => vimeoThumbCache.get(url) ?? null);
  useEffect(() => {
    if (vimeoThumbCache.has(url)) return; // the initializer already read the cached value (stable key per card)
    let alive = true;
    (async () => {
      try {
        const token = await getAuthToken();
        if (!token) return;
        const res = await fetch(`/api/coach/drill-library/vimeo-thumb?url=${encodeURIComponent(url)}`, { headers: { Authorization: `Bearer ${token}` } });
        const j = await res.json().catch(() => null);
        const resolved = res.ok && j?.ok ? (j.thumbnail as string) : null;
        vimeoThumbCache.set(url, resolved);
        if (alive) setSrc(resolved);
      } catch { vimeoThumbCache.set(url, null); }
    })();
    return () => { alive = false; };
  }, [url]);
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />;
  return <div className="flex h-full w-full items-center justify-center text-2xl text-slate-400">🎬</div>;
}

function n(v: number | null | undefined, digits = 1) {
  if (v == null || Number.isNaN(Number(v))) return "–";
  return Number(v).toFixed(digits);
}

async function getAuthToken(): Promise<string | null> {
  const supabase = getSupabaseClient();
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token ?? null;
}

export default function CoachDrillLibrary({
  teamId,
  mineOnly = false,
  teamSport = null,
  archivedView = false,
}: {
  teamId: string;
  mineOnly?: boolean;
  teamSport?: string | null;
  /** The dedicated "Archived" tab — shows ONLY archived drills (across scopes), with Unarchive/Delete. */
  archivedView?: boolean;
}) {
  const [lang] = useLang();
  const t = DRILL_COPY[lang];
  // Measured intensity over every GPS run of each drill (mean per minute) — beside the library numbers.
  const measured = useMeasuredIntensity(!!teamId);
  const tc = CAT_COPY[lang];
  const ALL_CATEGORY_LABELS = getCategoryLabels(lang);
  const categories = getCategoriesForSport(teamSport);
  const isFootball = isFootballSport(teamSport);
  const [drills, setDrills] = useState<Drill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filterCategory, setFilterCategory] = useState<Category | "all">("all");
  // General Library tab defaults to the shared club bank (team + public), NOT the coach's
  // personal drills — those live in the My library tab. "All" is still reachable via the pills.
  const [scope, setScope] = useState<DrillScope>(archivedView ? "all" : (mineOnly ? "my" : "general"));
  // Archived view is driven by the dedicated "Archived" tab (prop), not a per-library toggle —
  // one shared home for all archived drills across My / Team / Public.
  const showArchived = archivedView;
  const [search, setSearch] = useState("");
  const [plMin, setPlMin] = useState("");
  const [plMax, setPlMax] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saveToMyLibrary, setSaveToMyLibrary] = useState(false);
  // The coach has edited the research list; until then the category's suggested research is shown.
  const [evidenceTouched, setEvidenceTouched] = useState(false);
  // A save that would re-define a drill that has been run: offered as a new variant instead.
  const [variantPrompt, setVariantPrompt] = useState<{ changed: string[]; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  // Transient label shown on the save button while a staged video is compressed/uploaded.
  const [savePhase, setSavePhase] = useState<string | null>(null);
  // A video FILE staged in the form; uploaded to the private bucket + linked to the
  // drill (coach_media, drill_id) AFTER the drill is saved (so a new drill has an id).
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiStatus, setAiStatus] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [detail, setDetail] = useState<Drill | null>(null);
  // Video lightbox — play a drill's video inline WITHOUT opening the full drill detail.
  // `src` is the resolved player source; "loading" while an uploaded clip's signed URL is fetched.
  const [lightbox, setLightbox] = useState<
    { drill: Drill; kind: "youtube" | "vimeo" | "file" | "loading" | "none"; src: string } | null
  >(null);
  // Uploaded clips attached to the open drill (coach_media with drill_id), signed URLs.
  const [detailMedia, setDetailMedia] = useState<ResolvedMedia[]>([]);
  const [durationOverride, setDurationOverride] = useState<number | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showPdfImporter, setShowPdfImporter] = useState(false);

  // Who can edit/archive/delete a drill — mirrors the API's ownership rule (drill-library/[id]):
  // the creator, OR the owner of a personal-library (coach-owned) drill, OR an admin. This lets a
  // coach edit any drill in THEIR OWN library — e.g. set the pitch size — even if it was created
  // by someone else (an admin upload, or a drill claimed into My library).
  const canEditDrill = (d: Drill): boolean =>
    isAdmin ||
    (currentUserId != null &&
      (d.created_by === currentUserId || (d.owner_type === "coach" && d.owner_coach_id === currentUserId)));

  const refresh = useCallback(async () => {
    if (!teamId) return;
    setLoading(true);
    setError(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error(t.errAuth);
      const params = new URLSearchParams({ team_id: teamId, scope });
      if (showArchived) params.set("archived", "1");
      const res = await fetch(`/api/coach/drill-library?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || t.errFetch);
      setDrills(json.drills ?? []);
      if (json.currentUserId) setCurrentUserId(json.currentUserId);
      setIsAdmin(Boolean(json.isAdmin));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [teamId, scope, showArchived, t.errAuth, t.errFetch]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const filtered = useMemo(() => {
    const min = plMin ? parseFloat(plMin) : -Infinity;
    const max = plMax ? parseFloat(plMax) : Infinity;
    const q = search.trim().toLowerCase();
    return drills.filter((d) => {
      if (filterCategory !== "all" && d.category !== filterCategory) return false;
      if (q) {
        const hay = `${d.drill_name} ${d.description ?? ""} ${d.drill_format ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const pl = d.player_load ?? null;
      if (pl != null && (pl < min || pl > max)) return false;
      return true;
    });
  }, [drills, filterCategory, search, plMin, plMax]);

  const grouped = useMemo(() => {
    const map = new Map<Category, Drill[]>();
    for (const c of categories) map.set(c, []);
    for (const d of filtered) {
      if (map.has(d.category)) {
        map.get(d.category)!.push(d);
      } else {
        // Drill from another sport — put in "other"
        map.get("other")!.push(d);
      }
    }
    return map;
  }, [filtered, categories]);

  // When a drill detail opens, load its uploaded clips (coach_media, drill_id) with
  // signed URLs. Inline async IIFE keeps setState off the effect's sync path.
  useEffect(() => {
    const id = detail?.id;
    if (!id) { setDetailMedia([]); return; }
    let alive = true;
    (async () => {
      const token = await getAuthToken();
      if (!token || !alive) return;
      const res = await fetch(`/api/coach/library/media?team_id=${encodeURIComponent(teamId)}&drill_id=${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json().catch(() => null);
      if (alive && res.ok && json?.ok) setDetailMedia((json.media ?? []) as ResolvedMedia[]);
    })();
    return () => { alive = false; };
  }, [detail?.id, teamId]);

  // Play a drill's video inline (lightbox) without opening the full drill detail.
  const openLightbox = useCallback(async (d: Drill) => {
    const url = (d.video_url ?? "").trim();
    if (url) {
      const emb = embedVideo(url);
      if (emb.type === "youtube" || emb.type === "vimeo" || emb.type === "file") {
        setLightbox({ drill: d, kind: emb.type, src: emb.src });
      } else {
        // A plain external link isn't embeddable — open it in a new tab.
        window.open(emb.src, "_blank", "noopener,noreferrer");
      }
      return;
    }
    // Uploaded clip: the list already signed the first clip — play it straight away.
    if (d.clip_url) { setLightbox({ drill: d, kind: "file", src: d.clip_url }); return; }
    // Otherwise resolve the signed URL on demand, then play it.
    setLightbox({ drill: d, kind: "loading", src: "" });
    const token = await getAuthToken();
    if (!token) { setLightbox({ drill: d, kind: "none", src: "" }); return; }
    const res = await fetch(
      `/api/coach/library/media?team_id=${encodeURIComponent(teamId)}&drill_id=${encodeURIComponent(d.id)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const json = await res.json().catch(() => null);
    const media = (res.ok && json?.ok ? (json.media ?? []) : []) as ResolvedMedia[];
    const clip = media.find((m) => m.kind === "video" && m.url);
    setLightbox({ drill: d, kind: clip?.url ? "file" : "none", src: clip?.url ?? "" });
  }, [teamId]);

  function openAdd() {
    setEditingId(null);
    setForm({ ...emptyForm, category: categories[0] });
    setSaveToMyLibrary(scope === "my");
    setEvidenceTouched(false);
    setVariantPrompt(null);
    setVideoFile(null);
    setModalOpen(true);
  }

  function openEdit(d: Drill) {
    setEditingId(d.id);
    setVideoFile(null);
    setEvidenceTouched(false);
    setVariantPrompt(null);
    setForm({
      ...catalogueFormFrom(d),
      category: d.category,
      drill_name: d.drill_name,
      description: d.description ?? "",
      drill_format: d.drill_format ?? "",
      stimulus_type: d.stimulus_type ?? "",
      video_url: d.video_url ?? "",
      cup_principle: d.cup_principle ?? "",
      field_length_m: d.field_length_m,
      field_width_m: d.field_width_m,
      total_players: d.total_players,
      reps: d.reps ?? "",
      duration_min: d.duration_min,
      distance_m: d.distance_m,
      vel_b5: d.vel_b5,
      vel_b6: d.vel_b6,
      hir_total: d.hir_total,
      player_load: d.player_load,
      player_load_per_min: d.player_load_per_min,
      accel_b23: d.accel_b23,
      decel_b23: d.decel_b23,
      accel_b23_avg: d.accel_b23_avg,
      decel_b23_avg: d.decel_b23_avg,
      accel_total: d.accel_total,
      decel_total: d.decel_total,
      max_velocity: d.max_velocity,
      metabolic_power_avg: d.metabolic_power_avg,
      metabolic_power_peak: d.metabolic_power_peak,
      hmld_m: d.hmld_m,
      time_above_threshold_s: d.time_above_threshold_s,
      jump_count: d.jump_count,
      ima_cod_total: d.ima_cod_total,
      high_ima: d.high_ima,
      ima_accel: d.ima_accel ?? null,
      ima_decel: d.ima_decel ?? null,
    });
    setModalOpen(true);
  }

  function openDuplicate(d: Drill) {
    setEditingId(null);
    setEvidenceTouched(false);
    setVariantPrompt(null);
    setForm({
      // A copy is a new drill: it gets its own code.
      ...catalogueFormFrom(d),
      drill_code: "",
      category: d.category,
      drill_name: `${d.drill_name} (${lang === "IS" ? "afrit" : "copy"})`,
      description: d.description ?? "",
      drill_format: d.drill_format ?? "",
      stimulus_type: d.stimulus_type ?? "",
      video_url: d.video_url ?? "",
      cup_principle: d.cup_principle ?? "",
      field_length_m: d.field_length_m,
      field_width_m: d.field_width_m,
      total_players: d.total_players,
      reps: d.reps ?? "",
      duration_min: d.duration_min,
      distance_m: d.distance_m,
      vel_b5: d.vel_b5,
      vel_b6: d.vel_b6,
      hir_total: d.hir_total,
      player_load: d.player_load,
      player_load_per_min: d.player_load_per_min,
      accel_b23: d.accel_b23,
      decel_b23: d.decel_b23,
      accel_b23_avg: d.accel_b23_avg,
      decel_b23_avg: d.decel_b23_avg,
      accel_total: d.accel_total,
      decel_total: d.decel_total,
      max_velocity: d.max_velocity,
      metabolic_power_avg: d.metabolic_power_avg,
      metabolic_power_peak: d.metabolic_power_peak,
      hmld_m: d.hmld_m,
      time_above_threshold_s: d.time_above_threshold_s,
      jump_count: d.jump_count,
      ima_cod_total: d.ima_cod_total,
      high_ima: d.high_ima,
      ima_accel: d.ima_accel ?? null,
      ima_decel: d.ima_decel ?? null,
    });
    setModalOpen(true);
  }

  // AI "Generate description" from whatever video source the coach supplied: an uploaded FILE or a
  // direct .mp4/.mov URL → frames are read in the browser and sent to Claude vision; a YouTube/Vimeo
  // link → the video's own title/description is read (oEmbed) and drafted as text. Fills in the
  // description (+ empty name/format/category) with an editable AI draft; load numbers stay manual.
  async function generateDescription() {
    const link = form.video_url.trim();
    const isYouTubeVimeo = /(?:youtube\.com|youtu\.be|vimeo\.com)/i.test(link);
    const isDirectFile = /\.(mp4|mov|webm|m4v|ogg)(\?|#|$)/i.test(link);
    if (!videoFile && !link) { setAiError(t.aiNeedVideo); return; }
    setAiBusy(true); setAiError(null); setAiStatus(null);
    try {
      const token = await getAuthToken();
      if (!token) { setAiError(t.errAuth); return; }
      type DraftRead = { suggestedName: string; category: string; format: string | null; playersEst: number | null; description: { en: string; is: string }; stimulusType: string | null };
      let read: DraftRead | null = null;

      if (videoFile || isDirectFile) {
        // Frames in the browser → vision. (A direct URL may be CORS-blocked → clear hint.)
        setAiStatus(t.aiGenerating);
        const { extractFilmFrames, FrameExtractError } = await import("@/lib/video/extractFilmFrames");
        let ex;
        try {
          ex = await extractFilmFrames(videoFile ?? link, { count: 6, maxWidth: 960, quality: 0.7 });
        } catch (e) {
          if (e instanceof FrameExtractError && e.code === "CORS_BLOCKED") { setAiError(t.aiCorsHint); return; }
          throw e;
        }
        const res = await fetch("/api/coach/drill-library/video-read", {
          method: "POST", headers: { "content-type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ frames: ex.frames, durationSec: ex.durationSec, lang }),
        });
        const j = await res.json().catch(() => null);
        if (!res.ok || !j?.ok) { setAiError(j?.error ?? t.aiNeedVideo); return; }
        read = j.read as DraftRead;
      } else if (isYouTubeVimeo) {
        setAiStatus(t.aiReadingLink);
        const res = await fetch("/api/coach/drill-library/link-read", {
          method: "POST", headers: { "content-type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ url: link, lang }),
        });
        const j = await res.json().catch(() => null);
        if (!res.ok || !j?.ok) { setAiError(j?.error ?? t.aiNeedVideo); return; }
        read = j.read as DraftRead;
      } else {
        setAiError(t.aiNeedVideo);
        return;
      }

      if (read) {
        const draftDesc = (lang === "IS" ? read.description.is : read.description.en) || "";
        const catOk = (categories as string[]).includes(read.category);
        setForm((f) => ({
          ...f,
          description: draftDesc || f.description,
          drill_name: f.drill_name.trim() ? f.drill_name : read!.suggestedName,
          drill_format: f.drill_format.trim() ? f.drill_format : (read!.format ?? ""),
          total_players: f.total_players != null ? f.total_players : (read!.playersEst ?? null),
          category: (!f.category || f.category === categories[0]) && catOk ? (read!.category as Category) : f.category,
          stimulus_type: f.stimulus_type || (read!.stimulusType ?? ""),
        }));
      }
    } catch {
      setAiError(t.aiNeedVideo);
    } finally { setAiBusy(false); setAiStatus(null); }
  }

  // asVariant: the edit re-defines a drill that has been run, so it is saved as a new drill
  // (variant_of → the original, the next free code) and the original keeps its history.
  async function handleSave(asVariant = false) {
    if (isFootball && isSpaceGame(form.category) && computedAreaPerPlayer == null) return;
    if (codeProblem) return;
    const variantOf = asVariant ? editingId : null;
    const update = editingId != null && !asVariant;
    setSaving(true);
    setError(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error(t.errAuth);
      const original = variantOf ? drills.find((d) => d.id === variantOf) : null;
      const body: Record<string, unknown> = {
        ...saveBody(),
        // Only include owner_type on create (PATCH can't change ownership)
        ...(update
          ? {}
          : { owner_type: original ? (original.owner_type === "coach" ? "coach" : "team") : saveToMyLibrary ? "coach" : "team" }),
      };
      if (variantOf) {
        body.variant_of = variantOf;
        body.drill_name = `${form.drill_name} (${tc.variantName})`;
        body.drill_code = formCode && effCategoryCode ? nextFreeCode(drills.map((d) => d.drill_code ?? null), effCategoryCode) : null;
      }
      const res = await fetch(
        update
          ? `/api/coach/drill-library/${editingId}`
          : `/api/coach/drill-library`,
        {
          method: update ? "PATCH" : "POST",
          headers: {
            "content-type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
        }
      );
      const json = await res.json();
      const msg = (lang === "EN" && json?.error_en) || json?.error || t.errSave;
      if (res.status === 409 && json?.code === "needs_variant") {
        setVariantPrompt({ changed: Array.isArray(json.changed) ? json.changed : [], message: msg });
        return;
      }
      if (!res.ok || !json.ok) throw new Error(msg);
      setVariantPrompt(null);
      // If a video file was staged, upload it now that the drill has an id and link it
      // to the drill (private bucket via coach_media). Non-fatal: the drill is saved
      // either way; an upload failure just surfaces as an error.
      const drillId = (update ? editingId : null) ?? (json.drill as { id?: string } | undefined)?.id ?? null;
      if (videoFile && drillId) {
        // Compress in the browser first (720p webm) — a raw phone clip (.mov) is far over the
        // storage object-size limit ("The object exceeded the maximum allowed size"). Same path the
        // admin upload + "Read a drill from video" use. If the browser can't decode this codec,
        // fall back to the raw file (the upload may then reject it with the size error).
        let clip: File = videoFile;
        try {
          const { compressVideoClip } = await import("@/lib/video/compressVideoClip");
          clip = await compressVideoClip(videoFile, {
            maxHeight: 720,
            bitsPerSecond: 1_500_000, // 720p @ ~1.5 Mbps keeps even a 4-min clip under the storage cap
            maxSeconds: 300,          // never truncate within the allowed ~4-min window (default is 45s)
            onProgress: (f) => setSavePhase(
              lang === "IS" ? `Þjappa myndbandi… ${Math.round(f * 100)}%` : `Compressing video… ${Math.round(f * 100)}%`,
            ),
          });
        } catch {
          clip = videoFile;
        }
        setSavePhase(lang === "IS" ? "Hleð upp myndbandi…" : "Uploading video…");
        const fd = new FormData();
        fd.set("file", clip);
        fd.set("title", `${form.drill_name || "Drill"} — video`);
        fd.set("team_id", teamId);
        fd.set("drill_id", drillId);
        const up = await fetch(`/api/coach/library/media/upload`, {
          method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd,
        });
        const upJson = await up.json().catch(() => ({}));
        if (!up.ok || !upJson.ok) throw new Error(upJson.error || t.errSave);
      }
      setSavePhase(null);
      setVideoFile(null);
      setModalOpen(false);
      await refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSavePhase(null);
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm(t.confirmDelete)) return;
    try {
      const token = await getAuthToken();
      if (!token) throw new Error(t.errAuth);
      const res = await fetch(`/api/coach/drill-library/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || t.errDelete);
      await refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  // Archive (hide, keep) or unarchive a drill — reversible, never deletes. Mirrors handleDelete's
  // ownership gating (enforced server-side too). After it, refresh re-fetches the current view.
  async function handleArchive(id: string, archived: boolean) {
    try {
      const token = await getAuthToken();
      if (!token) throw new Error(t.errAuth);
      const res = await fetch(`/api/coach/drill-library/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ archived }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || t.errArchive);
      await refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const computedPlPerMin =
    form.player_load && form.duration_min && form.duration_min > 0
      ? Number(form.player_load) / Number(form.duration_min)
      : null;

  // Players counted for area per player: outfield + neutrals once outfield players are set (keepers never
  // counted; Riboli 2020), else the older single number. The database keeps total_players the same way.
  const effTotalPlayers =
    isFootball && form.outfield_players != null
      ? form.outfield_players + (form.neutrals ?? 0)
      : form.total_players;
  const computedAreaPerPlayer =
    form.field_length_m && form.field_width_m && effTotalPlayers
      ? (Number(form.field_length_m) * Number(form.field_width_m)) /
        Number(effTotalPlayers)
      : null;
  // Catalogue code: games on goals take their size class from the pitch; other categories default from
  // the library category and the coach may pick another (e.g. R for a rondo).
  const effCategoryCode: CategoryCode | null = !isFootball
    ? null
    : form.category === "ssg"
      ? sizeClass(computedAreaPerPlayer)
      : isCategoryCode(form.category_code) && !isSizeClassCode(form.category_code)
        ? form.category_code
        : deriveCategoryCode(form.category, null);
  const formCode = form.drill_code.trim().toUpperCase();
  const otherCodes = drills.filter((d) => d.id !== editingId).map((d) => d.drill_code ?? null);
  const suggestedCode = effCategoryCode ? nextFreeCode(otherCodes, effCategoryCode) : null;
  const codeProblem: string | null = !formCode
    ? null
    : !/^[A-Z][0-9]{2,3}$/.test(formCode)
      ? tc.codeBadFormat
      : effCategoryCode && !codeFitsCategory(formCode, effCategoryCode)
        ? tc.codeMismatch(formCode, effCategoryCode)
        : null;
  const shownEvidence: string[] =
    evidenceTouched || form.evidence_keys.length > 0
      ? form.evidence_keys
      : (effCategoryCode ? DEFAULT_EVIDENCE[effCategoryCode] ?? [] : []);
  const formatPlayers = isFootball ? playersFromFormat(form.drill_format, form.category) : null;

  /** The request body for a create or an edit: catalogue values resolved as shown in the form. */
  function saveBody(): Record<string, unknown> {
    return {
      ...form,
      total_players: effTotalPlayers,
      drill_code: isFootball ? formCode || null : null,
      category_code: effCategoryCode,
      evidence_keys: isFootball ? shownEvidence : [],
      team_id: teamId,
    };
  }
  // Pitch size per player sets what a small-sided game gives (Riboli 2020), so it's required for them.
  const pitchMissing = isFootball && isSpaceGame(form.category) && computedAreaPerPlayer == null;
  const formStimSuggestion = isFootball
    ? suggestStimulusFromArea({ category: form.category, areaPerPlayer: computedAreaPerPlayer, format: form.drill_format })
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{t.title}</h2>
          <p className="text-sm text-gray-500">
            {showArchived ? (
              <>{drills.length} {t.countArchived} · <span className="text-gray-400">{t.archivedHint}</span></>
            ) : (
              <>{drills.length} {t.countDrills} ·{" "}{drills.filter((d) => d.source === "coach").length} {t.countFromCoach}</>
            )}
          </p>
        </div>
        {!showArchived && (
          <div className="flex gap-2">
            <button
              onClick={() => setShowPdfImporter(!showPdfImporter)}
              className="rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              📄 {t.importPdf}
            </button>
            <button
              onClick={openAdd}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
            >
              + {t.newDrill}
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-white p-1 text-sm">
        {(
          // General tab: shared bank first, then narrower views, then "All" (incl. personal).
          // "My library" is omitted here — it is its own outer tab.
          mineOnly
            ? (["my"] as DrillScope[])
            : archivedView
              ? (["all", "my", "team", "public"] as DrillScope[])
              : (["general", "team", "public", "all"] as DrillScope[])
        ).map((s) => {
          const active = scope === s;
          const scopeLabel =
            s === "my" ? t.scopeMy :
            s === "team" ? t.scopeTeam :
            s === "public" ? t.scopePublic :
            s === "general" ? t.scopeGeneral : t.scopeAll;
          const scopeTitle =
            s === "my" ? t.scopeMyTitle :
            s === "team" ? t.scopeTeamTitle :
            s === "public" ? t.scopePublicTitle :
            s === "general" ? t.scopeGeneralTitle : t.scopeAllTitle;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={
                "rounded-md px-3 py-1.5 font-medium transition " +
                (active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-700 hover:bg-gray-100")
              }
              title={scopeTitle}
            >
              {scopeLabel}
            </button>
          );
        })}
        <span className="ml-auto text-xs text-gray-500">
          {scope === "my" && t.scopeMyHint}
          {scope === "team" && t.scopeTeamHint}
          {scope === "public" && t.scopePublicHint}
          {scope === "general" && t.scopeGeneralHint}
          {scope === "all" && t.scopeAllHint}
        </span>
      </div>

      <div className="flex flex-wrap gap-2 rounded-lg border bg-white p-3">
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value as Category | "all")}
          className="rounded border px-2 py-1 text-sm"
        >
          <option value="all">{t.allCategories}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {ALL_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        <input
          placeholder={t.searchPlaceholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-w-[200px] flex-1 rounded border px-2 py-1 text-sm"
        />
        <input
          type="number"
          placeholder={t.plMin}
          value={plMin}
          onChange={(e) => setPlMin(e.target.value)}
          className="w-24 rounded border px-2 py-1 text-sm"
        />
        <input
          type="number"
          placeholder={t.plMax}
          value={plMax}
          onChange={(e) => setPlMax(e.target.value)}
          className="w-24 rounded border px-2 py-1 text-sm"
        />
      </div>

      {showPdfImporter && (
        <DrillPdfImporter
          teamId={teamId}
          onImported={() => {
            setShowPdfImporter(false);
            refresh();
          }}
        />
      )}

      {error && (
        <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {loading && <div className="text-sm text-gray-500">{t.loading}</div>}

      {!loading && (
        <div className="space-y-6">
          {categories.map((cat) => {
            const list = grouped.get(cat) ?? [];
            if (list.length === 0) return null;
            return (
              <div key={cat}>
                <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-700">
                  {ALL_CATEGORY_LABELS[cat]} ({list.length})
                </h3>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {list.map((d) => (
                    <div
                      key={d.id}
                      onClick={() => { setDetail(d); setDurationOverride(null); }}
                      className="cursor-pointer rounded-lg border bg-white p-3 shadow-sm transition hover:border-blue-400 hover:shadow-md"
                    >
                      {(() => {
                        const th = drillThumb(d);
                        if (!th) return null;
                        const playable = hasPlayableVideo(d);
                        return (
                          <div className="group relative mb-2 aspect-video w-full overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                            {"img" in th ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={th.img} alt="" className="h-full w-full object-cover" loading="lazy" />
                            ) : "vimeo" in th ? (
                              <VimeoThumb url={th.vimeo} />
                            ) : "clip" in th ? (
                              // Uploaded clip: a muted, metadata-only <video> seeked to its first frame
                              // acts as the poster (no separate image needed).
                              <video
                                src={`${th.clip}#t=0.1`}
                                muted
                                playsInline
                                preload="metadata"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-2xl text-slate-400">🎬</div>
                            )}
                            {playable && (
                              <button
                                type="button"
                                title={t.watchVideo}
                                aria-label={t.watchVideo}
                                onClick={(e) => { e.stopPropagation(); void openLightbox(d); }}
                                className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/25"
                              >
                                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 pl-0.5 text-lg text-[#14181c] shadow-md transition group-hover:scale-105">
                                  ▶
                                </span>
                              </button>
                            )}
                          </div>
                        );
                      })()}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {d.drill_code && (
                              <span className="shrink-0 rounded bg-[#14181c] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white" title={tc.code}>
                                {d.drill_code}
                              </span>
                            )}
                            <span className="truncate font-medium">{d.drill_name}</span>
                            {d.video_url && <span title={t.watchVideo} className="shrink-0 text-xs">🎬</span>}
                          </div>
                          {(d.drill_format || (isFootball && d.category_code)) && (
                            <div className="text-xs text-gray-500">
                              {d.drill_format}
                              {isFootball && d.category_code && isCategoryCode(d.category_code) && (
                                <span title={lang === "IS" ? CATEGORY_LABEL[d.category_code].is : CATEGORY_LABEL[d.category_code].en}>
                                  {d.drill_format ? " · " : ""}
                                  {lang === "IS" ? CATEGORY_LABEL[d.category_code].is : CATEGORY_LABEL[d.category_code].en}
                                </span>
                              )}
                            </div>
                          )}
                          {isFootball && (d.evidence_keys?.length ?? 0) > 0 && (
                            <div className="mt-0.5 text-[10px] text-slate-500" onClick={(e) => e.stopPropagation()}>
                              <RefKeyChips keys={d.evidence_keys} is={lang === "IS"} />
                            </div>
                          )}
                          {showArchived && archivedAgoLabel(d.archived_at, lang === "IS") && (
                            <div className="mt-1 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              🗄 {archivedAgoLabel(d.archived_at, lang === "IS")}
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          {d.owner_type === "coach" && d.owner_coach_id === currentUserId ? (
                            <span
                              className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700"
                              title={t.badgeMineTitle}
                            >
                              {t.badgeMine}
                            </span>
                          ) : d.owner_type === "team" ? (
                            <span
                              className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700"
                              title={t.badgeTeamTitle}
                            >
                              {t.badgeTeam}
                            </span>
                          ) : d.owner_type === "public" ? (
                            <span
                              className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700"
                              title={t.badgePublicTitle}
                            >
                              {t.badgePublic}
                            </span>
                          ) : null}
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] ${
                              d.source === "coach"
                                ? "bg-blue-100 text-blue-700"
                                : d.source === "catapult"
                                ? "bg-purple-100 text-purple-700"
                                : d.source === "public_template"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {d.source}
                          </span>
                          {isFootball ? (() => {
                            const type = resolveDrillStimulus(d);
                            if (!type) {
                              const sug = suggestStimulusFromArea({ category: d.category, areaPerPlayer: d.area_per_player_m2, format: d.drill_format });
                              if (!sug) return null;
                              const info = stimulusInfo(sug.type);
                              return (
                                <span
                                  className="rounded border border-dashed border-slate-400 px-1.5 py-0.5 text-[10px] text-slate-600"
                                  title={`${t.stimSuggested}. ${lang === "IS" ? sug.why.is : sug.why.en}`}
                                >
                                  {info.shortLabel}?
                                </span>
                              );
                            }
                            const info = stimulusInfo(type);
                            const c = stimulusColorClasses(type);
                            return (
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${c.bg} ${c.text} ${c.border}`}
                                title={info.description}
                              >
                                {info.shortLabel}
                              </span>
                            );
                          })() : null}
                          {isFootball ? (() => {
                            const tag = getFormatTag(d.total_players);
                            if (!tag) return null;
                            const c = formatGoalColorClasses(tag.goal);
                            return (
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] ${c.bg} ${c.text} ${c.border}`}
                                title={`${tag.format}: ${tag.goalLabel} (Lacome et al.)`}
                              >
                                {tag.format}
                              </span>
                            );
                          })() : null}
                        </div>
                      </div>

                      {isFootball ? (() => {
                        const est = estimateSsgIntensity(d.total_players, d.area_per_player_m2);
                        if (!est) return null;
                        const c = bandColorClasses(est.band);
                        return (
                          <div
                            className={`mt-2 flex items-center justify-between rounded border px-2 py-1 text-[11px] ${c.bg} ${c.text} ${c.border}`}
                            title={est.description}
                          >
                            <span className="font-medium">~{Math.round(est.estHrMaxPct)}% HRmax</span>
                            <span className="opacity-80">{est.suitableMdDays.join(" · ")}</span>
                          </div>
                        );
                      })() : null}

                      <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-xs">
                        <Metric label="PL" value={n(d.player_load, 0)} />
                        <Metric label="PL/min" value={n(d.player_load_per_min, 1)} />
                        <Metric label="Dur (min)" value={n(d.duration_min, 1)} />
                        {!hideGpsTile(d, d.distance_m) && <Metric label="Dist (m)" value={n(d.distance_m, 0)} />}
                        {isFootball && !hideGpsTile(d, d.hir_total) && <Metric label="HIR" value={n(d.hir_total, 0)} />}
                        {isFootball && (
                          <Metric
                            label={t.field}
                            value={
                              d.field_length_m && d.field_width_m
                                ? `${n(d.field_length_m, 0)}×${n(d.field_width_m, 0)}`
                                : "–"
                            }
                          />
                        )}
                        {isFootball && <Metric label="m²/leikm" value={n(d.area_per_player_m2, 0)} />}
                        <Metric label="Leikm" value={d.total_players ?? "–"} />
                        {isFootball && (
                          <Metric
                            label={d.metabolic_estimated ? "HMLD (est)" : "HMLD"}
                            value={d.hmld_m != null ? `${n(d.hmld_m, 0)}m` : "–"}
                          />
                        )}
                        {isFootball && !hideGpsTile(d, d.accel_b23_avg) && <Metric label="Acc B2-3 Avg" value={n(d.accel_b23_avg, 0)} />}
                        {isFootball && !hideGpsTile(d, d.decel_b23_avg) && <Metric label="Dec B2-3 Avg" value={n(d.decel_b23_avg, 0)} />}
                        {isFootball && d.max_velocity != null && <Metric label="Max km/h" value={n(d.max_velocity, 1)} />}
                        {isFootball && !hideGpsTile(d, d.metabolic_power_avg) && <Metric label="MetPwr" value={d.metabolic_power_avg != null ? `${n(d.metabolic_power_avg, 1)}W/kg` : "–"} />}
                      </div>
                      {/* Movement (IMA) — inertial, so real indoors too. Plain words, per player, with
                          where the numbers came from. Hidden when nothing was measured. */}
                      <DrillMovementBlock d={isFootball ? d : basketballMovement(d)} lang={lang} />
                      {measured.has(String(d.id)) ? (
                        <div className="mt-2 border-t border-slate-100 pt-2">
                          <MeasuredIntensityLine d={measured.get(String(d.id))} is={lang === "IS"} compact />
                        </div>
                      ) : null}

                      <div className="mt-3 flex gap-1 text-xs">
                        {canEditDrill(d) && (
                          <button
                            onClick={(e) => { e.stopPropagation(); openEdit(d); }}
                            className="rounded bg-gray-100 px-2 py-1 hover:bg-gray-200"
                          >
                            {t.edit}
                          </button>
                        )}
                        <button
                          onClick={(e) => { e.stopPropagation(); openDuplicate(d); }}
                          className="rounded bg-gray-100 px-2 py-1 hover:bg-gray-200"
                        >
                          {t.duplicate}
                        </button>
                        {canEditDrill(d) && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleArchive(d.id, !showArchived); }}
                            className="rounded bg-amber-50 px-2 py-1 text-amber-800 hover:bg-amber-100"
                          >
                            {showArchived ? t.unarchive : t.archive}
                          </button>
                        )}
                        {canEditDrill(d) && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDelete(d.id); }}
                            className="rounded bg-red-50 px-2 py-1 text-red-700 hover:bg-red-100"
                          >
                            {t.delete}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="text-sm text-gray-500">{showArchived ? t.archivedEmpty : t.noDrills}</div>
          )}
        </div>
      )}

      {/* Video lightbox — plays a drill's clip without opening the full drill detail. */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
          onClick={() => setLightbox(null)}
        >
          <div className="w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="truncate text-sm font-semibold text-white">{lightbox.drill.drill_name}</span>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label={lang === "IS" ? "Loka" : "Close"}
                className="rounded-md bg-white/15 px-2 py-1 text-sm font-semibold text-white hover:bg-white/25"
              >
                ✕
              </button>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-700 bg-black">
              {lightbox.kind === "loading" ? (
                <div className="flex h-full w-full items-center justify-center text-sm text-slate-300">
                  {lang === "IS" ? "Sæki myndband…" : "Loading video…"}
                </div>
              ) : lightbox.kind === "none" ? (
                <div className="flex h-full w-full items-center justify-center text-sm text-slate-300">
                  {lang === "IS" ? "Ekkert myndband fannst" : "No video found"}
                </div>
              ) : lightbox.kind === "file" ? (
                <video src={lightbox.src} controls autoPlay className="h-full w-full" />
              ) : (
                <iframe
                  src={`${lightbox.src}${lightbox.src.includes("?") ? "&" : "?"}autoplay=1`}
                  title={lightbox.drill.drill_name}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {detail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setDetail(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-semibold">
                  {detail.drill_code && (
                    <span className="rounded bg-[#14181c] px-1.5 py-0.5 font-mono text-xs font-semibold text-white">{detail.drill_code}</span>
                  )}
                  <span>{detail.drill_name}</span>
                </h3>
                {(detail.drill_format || (isFootball && isCategoryCode(detail.category_code))) && (
                  <div className="text-sm text-gray-500">
                    {detail.drill_format}
                    {isFootball && isCategoryCode(detail.category_code) && (
                      <>{detail.drill_format ? " · " : ""}{lang === "IS" ? CATEGORY_LABEL[detail.category_code].is : CATEGORY_LABEL[detail.category_code].en}</>
                    )}
                  </div>
                )}
                {isFootball && (detail.evidence_keys?.length ?? 0) > 0 && (
                  <div className="mt-0.5 text-xs text-slate-500">
                    {tc.evidence}: <RefKeyChips keys={detail.evidence_keys} is={lang === "IS"} />
                  </div>
                )}
                <div className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                  <span className="rounded bg-gray-100 px-1.5 py-0.5">
                    {ALL_CATEGORY_LABELS[detail.category] ?? detail.category}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 ${
                      detail.source === "coach"
                        ? "bg-blue-100 text-blue-700"
                        : detail.source === "catapult"
                        ? "bg-purple-100 text-purple-700"
                        : detail.source === "public_template"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {detail.source}
                  </span>
                  {detail.reps && <span>· {detail.reps}</span>}
                </div>
              </div>
              <button
                onClick={() => setDetail(null)}
                className="text-gray-500 hover:text-gray-900"
              >
                ✕
              </button>
            </div>

            {detail.diagram_url && (
              <div className="mb-4 flex justify-center">
                <div className="max-w-md overflow-hidden rounded-lg border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={detail.diagram_url}
                    alt={`Diagram: ${detail.drill_name}`}
                    className="w-full"
                  />
                </div>
              </div>
            )}

            {detail.video_url && (() => {
              const emb = embedVideo(detail.video_url);
              if (emb.type === "youtube" || emb.type === "vimeo") {
                return (
                  <div className="mb-4 mx-auto aspect-video w-full max-w-md overflow-hidden rounded-lg border border-slate-200 bg-black">
                    <iframe
                      src={emb.src}
                      title={detail.drill_name}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                  </div>
                );
              }
              if (emb.type === "file") {
                return <video src={emb.src} controls className="mb-4 mx-auto block w-full max-w-md rounded-lg border border-slate-200" />;
              }
              return (
                <a
                  href={emb.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mb-4 inline-flex items-center gap-1.5 rounded-lg bg-[#2740e6] px-3 py-1.5 text-sm font-semibold text-white"
                >
                  🎬 {t.watchVideo}
                </a>
              );
            })()}

            {detailMedia.length > 0 && (
              <div className="mb-4">
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{t.drillClips}</div>
                <div className="space-y-2">
                  {detailMedia.map((m) => (
                    <div key={m.id}>
                      {m.url ? (
                        m.kind === "video" && m.uploaded ? (
                          <video src={m.url} controls className="mx-auto block w-full max-w-md rounded-lg border border-slate-200" />
                        ) : (
                          <a href={m.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2740e6] hover:underline">
                            🎬 {m.title}
                          </a>
                        )
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detail.description && (
              <p className="mb-4 rounded bg-slate-50 p-3 text-sm text-slate-700 whitespace-pre-line">
                {detail.description}
              </p>
            )}

            {isFootball ? (() => {
              const est = estimateSsgIntensity(detail.total_players, detail.area_per_player_m2);
              if (!est) return null;
              const c = bandColorClasses(est.band);
              return (
                <div className={`mb-4 rounded-lg border p-3 ${c.bg} ${c.border}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className={`text-sm font-semibold ${c.text}`}>
                        {t.estLoad}: ~{est.estHrMaxPct}% HRmax · {est.label}
                      </div>
                      <div className="mt-1 text-xs text-gray-700">
                        {t.bestFor}: <strong>{est.suitableMdDays.join(", ")}</strong>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 text-[11px] leading-snug text-gray-600">
                    Byggt á Hill-Haas et al. (2011), <em>Physiology of Small-Sided Games Training in Football: A Systematic Review</em>, Sports Med 41(3).
                  </div>
                </div>
              );
            })() : null}

            {isFootball ? (() => {
              const metric = classifyDrillStimulus(detail.vel_b5, detail.vel_b6, detail.accel_b23, detail.decel_b23);
              const type = resolveDrillStimulus(detail);
              if (!type) return null;
              const info = stimulusInfo(type);
              const c = stimulusColorClasses(type);
              return (
                <div className={`mb-4 rounded-lg border p-3 ${c.bg} ${c.border}`}>
                  <div className={`text-sm font-semibold ${c.text}`}>
                    Stimulus: {info.label}
                  </div>
                  {metric ? (
                    <div className="mt-1 text-xs text-gray-700">
                      HSR (v5+v6): <strong>{metric.hsrM} m</strong> · Accel+Decel B2-3: <strong>{metric.accDec}</strong>
                    </div>
                  ) : (
                    <div className="mt-1 text-xs text-gray-500">
                      {lang === "IS" ? "Flokkað eigindlega (engar GPS-tölur enn)." : "Classified qualitatively (no GPS metrics yet)."}
                    </div>
                  )}
                  <div className="mt-1 text-xs text-gray-700">
                    {t.bestFor}: <strong>{info.suitableMdDays.join(", ")}</strong>
                  </div>
                  <div className="mt-1 text-[11px] leading-snug text-gray-600">
                    {info.description}
                  </div>
                </div>
              );
            })() : null}

            {isFootball ? (() => {
              const rec = getFormatRecommendation(detail.total_players, detail.area_per_player_m2);
              if (!rec || !rec.format) return null;
              const c = formatGoalColorClasses(rec.goal);
              const boutWarn = checkBoutDuration(detail.total_players, detail.duration_min);
              return (
                <div className={`mb-4 rounded-lg border p-3 ${c.bg} ${c.border}`}>
                  <div className={`text-sm font-semibold ${c.text}`}>
                    Format: {rec.format} — {rec.goalLabel}
                  </div>
                  {rec.positionSummary && (
                    <div className="mt-1 text-xs text-gray-700">
                      <strong>Position emphasis:</strong> {rec.positionSummary}
                    </div>
                  )}
                  {rec.boutGuidance && (
                    <div className="mt-1 text-xs text-gray-700">
                      <strong>Bout guidance:</strong> {rec.boutGuidance}
                    </div>
                  )}
                  {boutWarn && (
                    <div className="mt-2 rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-800 ring-1 ring-amber-200">
                      ⚠ {boutWarn}
                    </div>
                  )}
                  {rec.warnings.map((w, i) => (
                    <div key={i} className="mt-2 rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-800 ring-1 ring-amber-200">
                      ⚠ {w}
                    </div>
                  ))}
                  <div className="mt-2 text-[10px] leading-snug text-gray-500">
                    {t.basedOn} {rec.citation}
                  </div>
                </div>
              );
            })() : null}

            <div className="space-y-4">
              {isFootball && (
                <Section title={t.fieldAndPlayers}>
                  <DetailRow
                    label={t.fieldLxW}
                    value={
                      detail.field_length_m && detail.field_width_m
                        ? `${n(detail.field_length_m, 0)} × ${n(detail.field_width_m, 0)} m`
                        : "–"
                    }
                  />
                  <DetailRow
                    label={t.area}
                    value={detail.field_area_m2 ? `${n(detail.field_area_m2, 0)} m²` : "–"}
                  />
                  {detail.outfield_players != null ? (
                    <DetailRow
                      label={`${tc.outfield} + ${tc.neutrals.toLowerCase()}`}
                      value={`${detail.outfield_players} + ${detail.neutrals ?? 0}${detail.goalkeepers != null ? ` · ${tc.goalkeepers.toLowerCase()} ${detail.goalkeepers}` : ""}`}
                    />
                  ) : (
                    <DetailRow label={t.numPlayers} value={detail.total_players ?? "–"} />
                  )}
                  <DetailRow
                    label={t.m2PerPlayerFradua}
                    value={detail.area_per_player_m2 ? `${n(detail.area_per_player_m2, 1)} m²` : "–"}
                    highlight={detail.area_per_player_m2 != null ? (
                      detail.area_per_player_m2 < 65 ? "low" :
                      detail.area_per_player_m2 > 110 ? "high" : "ok"
                    ) : undefined}
                  />
                  {(() => {
                    const L = (b: { en: string; is: string }) => (lang === "IS" ? b.is : b.en);
                    const rules: Array<[string, string]> = [];
                    const gt = detail.goal_type as keyof typeof GOAL_TYPE_LABEL | null | undefined;
                    if (gt && GOAL_TYPE_LABEL[gt]) rules.push([tc.goalType, L(GOAL_TYPE_LABEL[gt])]);
                    if (detail.transfer_areas) rules.push([tc.areas, tc.areasMany(detail.transfer_areas)]);
                    if (detail.touch_limit != null) rules.push([tc.touch, String(detail.touch_limit)]);
                    const mk = detail.marking as keyof typeof MARKING_LABEL | null | undefined;
                    if (mk && MARKING_LABEL[mk]) rules.push([tc.marking, L(MARKING_LABEL[mk])]);
                    if (detail.offside != null) rules.push([tc.offside, detail.offside ? tc.yes : tc.no]);
                    if (detail.rest_between_reps_s != null) rules.push([tc.rest, String(detail.rest_between_reps_s)]);
                    if (detail.coach_encouragement != null) rules.push([tc.encouragement, detail.coach_encouragement ? tc.yes : tc.no]);
                    const sf = detail.surface as keyof typeof SURFACE_LABEL | null | undefined;
                    if (sf && SURFACE_LABEL[sf]) rules.push([tc.surface, L(SURFACE_LABEL[sf])]);
                    return rules.map(([k, v]) => <DetailRow key={k} label={k} value={v} />);
                  })()}
                  {(detail.evidence_keys?.length ?? 0) > 0 && (
                    <details className="mt-2 rounded border border-slate-200 px-2 py-1.5">
                      <summary className="cursor-pointer text-xs font-semibold text-slate-700">{tc.evidenceDetails}</summary>
                      <div className="mt-1.5"><RefKeyList keys={detail.evidence_keys} is={lang === "IS"} /></div>
                    </details>
                  )}
                </Section>
              )}

              {/* ── Duration scaler ── */}
              {(() => {
                const baseDur = detail.duration_min;
                const scale = (baseDur && baseDur > 0 && durationOverride && durationOverride > 0)
                  ? durationOverride / baseDur
                  : 1;
                const isScaled = scale !== 1;
                const sv = (v: number | null, dec: number) =>
                  v != null ? n(Math.round(v * scale * (10 ** dec)) / (10 ** dec), dec) : "–";
                return (
                  <>
                    <Section title={t.timeAndDistance}>
                      <div className="flex items-center justify-between py-1">
                        <span className="text-sm text-gray-600">Duration</span>
                        <div className="flex items-center gap-2">
                          {baseDur ? (
                            <>
                              <input
                                type="number"
                                min={1}
                                step={1}
                                className="w-20 rounded border px-2 py-0.5 text-right text-sm focus:outline-none focus:ring-2 focus:ring-black/20"
                                value={durationOverride ?? baseDur ?? ""}
                                onChange={(e) => {
                                  const v = parseFloat(e.target.value);
                                  if (!isNaN(v) && v > 0) setDurationOverride(v);
                                  else if (e.target.value === "") setDurationOverride(null);
                                }}
                              />
                              <span className="text-sm text-gray-500">{t.min}</span>
                              {isScaled && (
                                <button
                                  onClick={() => setDurationOverride(null)}
                                  className="ml-1 text-xs text-gray-400 hover:text-gray-600"
                                  title={t.reset}
                                >↺</button>
                              )}
                            </>
                          ) : (
                            <span className="text-sm text-gray-400">–</span>
                          )}
                        </div>
                      </div>
                      {isScaled && (
                        <div className="mb-1 rounded bg-blue-50 px-2 py-1 text-xs text-blue-700">
                          {t.scaledLabel} {n(scale * 100, 0)}% {t.ofOriginal} ({n(baseDur!, 1)} {t.min} → {n(durationOverride!, 1)} {t.min})
                        </div>
                      )}
                      <DetailRow
                        label="Distance"
                        value={detail.distance_m ? (
                          isScaled
                            ? `${sv(detail.distance_m, 0)} m (↔ ${n(detail.distance_m, 0)})`
                            : `${n(detail.distance_m, 0)} m`
                        ) : "–"}
                      />
                    </Section>

                    <Section title={isFootball ? t.loadGps : t.loadIndoor}>
                      <DetailRow
                        label="Player Load (PL)"
                        value={detail.player_load != null ? (
                          isScaled
                            ? `${sv(detail.player_load, 1)} (↔ ${n(detail.player_load, 1)})`
                            : n(detail.player_load, 1)
                        ) : "–"}
                      />
                      <DetailRow label={t.plPerMin} value={n(detail.player_load_per_min, 2)} />
                      {measured.has(String(detail.id)) ? (
                        <div className="py-1.5">
                          <MeasuredIntensityLine d={measured.get(String(detail.id))} is={lang === "IS"} minutes={durationOverride ?? detail.duration_min} />
                        </div>
                      ) : null}
                      {isFootball && (
                        <DetailRow
                          label="HIR total"
                          value={detail.hir_total ? (
                            isScaled
                              ? `${sv(detail.hir_total, 0)} m (↔ ${n(detail.hir_total, 0)})`
                              : `${n(detail.hir_total, 0)} m`
                          ) : "–"}
                        />
                      )}
                      {isFootball && (
                        <DetailRow
                          label="Vel B5 (>19.8 km/h)"
                          value={detail.vel_b5 ? (
                            isScaled
                              ? `${sv(detail.vel_b5, 0)} m (↔ ${n(detail.vel_b5, 0)})`
                              : `${n(detail.vel_b5, 0)} m`
                          ) : "–"}
                        />
                      )}
                      {isFootball && (
                        <DetailRow
                          label="Vel B6 (>25.2 km/h)"
                          value={detail.vel_b6 ? (
                            isScaled
                              ? `${sv(detail.vel_b6, 0)} m (↔ ${n(detail.vel_b6, 0)})`
                              : `${n(detail.vel_b6, 0)} m`
                          ) : "–"}
                        />
                      )}
                      <DetailRow
                        label="Accel total"
                        value={detail.accel_total != null ? (
                          isScaled
                            ? `${sv(detail.accel_total, 0)} (↔ ${n(detail.accel_total, 0)})`
                            : n(detail.accel_total, 0)
                        ) : "–"}
                      />
                      <DetailRow
                        label="Decel total"
                        value={detail.decel_total != null ? (
                          isScaled
                            ? `${sv(detail.decel_total, 0)} (↔ ${n(detail.decel_total, 0)})`
                            : n(detail.decel_total, 0)
                        ) : "–"}
                      />
                      <DetailRow
                        label={isFootball ? "Accel B2–3 total" : "IMA Accel high"}
                        value={detail.accel_b23 != null ? (
                          isScaled
                            ? `${sv(detail.accel_b23, 0)} (↔ ${n(detail.accel_b23, 0)})`
                            : n(detail.accel_b23, 0)
                        ) : "–"}
                      />
                      <DetailRow
                        label={isFootball ? "Decel B2–3 total" : "IMA Decel high"}
                        value={detail.decel_b23 != null ? (
                          isScaled
                            ? `${sv(detail.decel_b23, 0)} (↔ ${n(detail.decel_b23, 0)})`
                            : n(detail.decel_b23, 0)
                        ) : "–"}
                      />
                      {isFootball && (
                        <DetailRow
                          label="Accel B2–3 avg/sess"
                          value={detail.accel_b23_avg != null ? n(detail.accel_b23_avg, 0) : "–"}
                        />
                      )}
                      {isFootball && (
                        <DetailRow
                          label="Decel B2–3 avg/sess"
                          value={detail.decel_b23_avg != null ? n(detail.decel_b23_avg, 0) : "–"}
                        />
                      )}
                      {isFootball && detail.max_velocity != null && (
                        <DetailRow
                          label="Max velocity"
                          value={`${n(detail.max_velocity, 1)} km/h`}
                        />
                      )}
                    </Section>
                  </>
                );
              })()}

              {/* IMA — the "Driver" layer (GPS is the Engine, IMA the Driver). Inertial, so it is
                  real indoors. By intensity, left vs right, per minute, sensor terms and citations. */}
              <DrillMovementDetail d={isFootball ? detail : basketballMovement(detail)} lang={lang} />

              {isFootball && (
                <Section title={`Metabolic Power (Osgnach 2010)${detail.metabolic_estimated ? ` · ${t.metabolicEstimated}` : ""}`}>
                  <DetailRow
                    label="Avg MetPwr"
                    value={detail.metabolic_power_avg != null ? `${n(detail.metabolic_power_avg, 1)} W/kg` : "–"}
                  />
                  <DetailRow
                    label="Peak MetPwr"
                    value={detail.metabolic_power_peak != null ? `${n(detail.metabolic_power_peak, 1)} W/kg` : "–"}
                  />
                  <DetailRow
                    label="HMLD (>25.5 W/kg)"
                    value={detail.hmld_m != null ? `${n(detail.hmld_m, 0)} m` : "–"}
                  />
                  <DetailRow
                    label="Time > threshold"
                    value={detail.time_above_threshold_s != null ? `${n(detail.time_above_threshold_s, 0)} s` : "–"}
                  />
                </Section>
              )}
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {/* Coach-owned drill → allow sharing a team snapshot */}
              {detail.owner_type === "coach" &&
                detail.owner_coach_id === currentUserId && (
                  <button
                    onClick={async () => {
                      const d = detail;
                      if (!confirm(t.confirmShareTeam)) return;
                      try {
                        const token = await getAuthToken();
                        if (!token) throw new Error(t.errAuth);
                        const res = await fetch(
                          `/api/coach/drill-library/${d.id}/share-to-team`,
                          {
                            method: "POST",
                            headers: {
                              "Content-Type": "application/json",
                              Authorization: `Bearer ${token}`,
                            },
                            body: JSON.stringify({ team_id: teamId }),
                          },
                        );
                        const json = await res.json();
                        if (!res.ok || !json.ok)
                          throw new Error(json.error || t.errGeneric);
                        setDetail(null);
                        await refresh();
                      } catch (e) {
                        alert(e instanceof Error ? e.message : String(e));
                      }
                    }}
                    className="rounded bg-amber-600 px-3 py-2 text-sm text-white hover:bg-amber-700"
                    title={t.shareTitle}
                  >
                    {t.shareBtn}
                  </button>
                )}

              {/* Team-owned or public drill → allow claiming into Mitt safn */}
              {(detail.owner_type === "team" || detail.owner_type === "public") && (
                <button
                  onClick={async () => {
                    const d = detail;
                    if (!confirm(t.confirmClaim)) return;
                    try {
                      const token = await getAuthToken();
                      if (!token) throw new Error(t.errAuth);
                      const res = await fetch(
                        `/api/coach/drill-library/${d.id}/claim`,
                        {
                          method: "POST",
                          headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${token}`,
                          },
                        },
                      );
                      const json = await res.json();
                      if (!res.ok || !json.ok)
                        throw new Error(json.error || t.errGeneric);
                      setDetail(null);
                      setScope("my");
                      await refresh();
                    } catch (e) {
                      alert(e instanceof Error ? e.message : String(e));
                    }
                  }}
                  className="rounded bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700"
                  title={t.claimTitle}
                >
                  {t.claimBtn}
                </button>
              )}

              <button
                onClick={() => { const d = detail; setDetail(null); openDuplicate(d); }}
                className="rounded bg-gray-100 px-3 py-2 text-sm hover:bg-gray-200"
              >
                {t.duplicate}
              </button>
              {canEditDrill(detail) && (
                <button
                  onClick={() => { const d = detail; setDetail(null); openEdit(d); }}
                  className="rounded bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700"
                >
                  {t.edit}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold">
                {editingId ? t.editDrill : t.newDrillTitle}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-gray-500 hover:text-gray-900"
              >
                ✕
              </button>
            </div>

            {!editingId && (
              <div className="mb-3 rounded-md border border-blue-100 bg-blue-50 p-2 text-xs">
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    checked={saveToMyLibrary}
                    onChange={(e) => setSaveToMyLibrary(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="font-medium text-blue-900">
                      {t.saveMyCheckbox}
                    </span>
                    <span className="ml-1 text-blue-800">
                      {t.saveMyHint}
                    </span>
                  </span>
                </label>
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-2">
              <Field label={t.category}>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as Category, category_code: "" })}
                  className="w-full rounded border px-2 py-1"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {ALL_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t.name}>
                <input
                  value={form.drill_name}
                  onChange={(e) => setForm({ ...form, drill_name: e.target.value })}
                  className="w-full rounded border px-2 py-1"
                />
              </Field>

              <Field label={t.formatLabel}>
                <input
                  value={form.drill_format}
                  onChange={(e) => setForm({ ...form, drill_format: e.target.value })}
                  className="w-full rounded border px-2 py-1"
                />
              </Field>
              <Field label={t.repsLabel}>
                <input
                  value={form.reps}
                  onChange={(e) => setForm({ ...form, reps: e.target.value })}
                  className="w-full rounded border px-2 py-1"
                />
              </Field>

              <div className="md:col-span-2">
                <Field label={t.description}>
                  <textarea
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    rows={6}
                    className="w-full rounded border px-2 py-1"
                  />
                </Field>
              </div>

              {isFootball && (
                <Field label={t.stimulusLabel}>
                  <select
                    value={form.stimulus_type}
                    onChange={(e) => setForm({ ...form, stimulus_type: e.target.value })}
                    className="w-full rounded border px-2 py-1"
                  >
                    <option value="">{t.stimulusAuto}</option>
                    {STIM_OPTS.map((s) => (
                      <option key={s} value={s}>{lang === "IS" ? STIM_LABEL[s].is : STIM_LABEL[s].en}</option>
                    ))}
                  </select>
                  {formStimSuggestion && form.stimulus_type !== formStimSuggestion.type && (
                    <div className="mt-1.5 rounded border border-dashed border-[#2740e6]/40 bg-[#2740e6]/5 px-2 py-1.5 text-[11px] text-slate-700">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>
                          {t.stimSuggested}:{" "}
                          <b>{lang === "IS" ? STIM_LABEL[formStimSuggestion.type].is : STIM_LABEL[formStimSuggestion.type].en}</b>
                        </span>
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, stimulus_type: formStimSuggestion.type })}
                          className="rounded border border-[#2740e6]/40 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#2740e6] hover:bg-[#2740e6]/10"
                        >
                          {t.stimSuggestUse}
                        </button>
                      </div>
                      <div className="mt-0.5 text-slate-500">{lang === "IS" ? formStimSuggestion.why.is : formStimSuggestion.why.en} {t.stimSuggestNote}</div>
                    </div>
                  )}
                </Field>
              )}

              <div className="md:col-span-2">
                <Field label={t.videoLabel}>
                  <input
                    type="url"
                    inputMode="url"
                    placeholder="https://youtu.be/…"
                    value={form.video_url}
                    onChange={(e) => setForm({ ...form, video_url: e.target.value })}
                    className="w-full rounded border px-2 py-1"
                  />
                </Field>
                <div className="mt-1.5 text-xs text-slate-500">{t.videoOr}</div>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
                  className="mt-1 w-full text-xs text-slate-600"
                  aria-label={t.videoUpload}
                />
                {videoFile && <div className="mt-1 text-[11px] text-slate-500">↑ {videoFile.name}</div>}
                <div className="mt-1 text-[10px] text-slate-400">{t.videoUploadHint}</div>

                {/* AI: read the video (file / direct URL = frames→vision; YouTube/Vimeo = title/description)
                    and draft the description + empty fields. Qualitative only — load numbers stay manual. */}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void generateDescription()}
                    disabled={aiBusy || (!videoFile && !form.video_url.trim())}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#7a5cc4]/40 bg-[#7a5cc4]/10 px-2.5 py-1 text-xs font-semibold text-[#7a5cc4] hover:bg-[#7a5cc4]/15 disabled:opacity-50"
                  >
                    <span className="rounded bg-[#7a5cc4]/20 px-1 text-[9px] font-bold uppercase tracking-wide">AI</span>
                    {aiBusy ? (aiStatus ?? t.aiGenerating) : t.aiGenerate}
                  </button>
                  <span className="text-[10px] text-slate-400">
                    {/(?:youtube\.com|youtu\.be|vimeo\.com)/i.test(form.video_url) && !videoFile ? t.aiLinkNote : t.aiDraftNote}
                  </span>
                </div>
                {aiError && <p className="mt-1 rounded bg-[#a83e28]/10 px-2 py-1 text-[11px] text-[#a83e28]">{aiError}</p>}
              </div>

              <Field label={t.cupLabel}>
                <select
                  value={form.cup_principle}
                  onChange={(e) => setForm({ ...form, cup_principle: e.target.value })}
                  className="w-full rounded border px-2 py-1"
                >
                  <option value="">{t.cupNone}</option>
                  <option value="collective">{t.cupCollective}</option>
                  <option value="unit">{t.cupUnit}</option>
                  <option value="positional">{t.cupPositional}</option>
                </select>
              </Field>

              {isFootball && (
                <Field label={t.fieldLength}>
                  <NumInput
                    value={form.field_length_m}
                    onChange={(v) => setForm({ ...form, field_length_m: v })}
                  />
                </Field>
              )}
              {isFootball && (
                <Field label={t.fieldWidth}>
                  <NumInput
                    value={form.field_width_m}
                    onChange={(v) => setForm({ ...form, field_width_m: v })}
                  />
                </Field>
              )}
              <Field label={isFootball && form.outfield_players != null ? tc.totalComputed : t.numPlayers}>
                {isFootball && form.outfield_players != null ? (
                  <div className="rounded border bg-gray-50 px-2 py-1 text-gray-600">{effTotalPlayers}</div>
                ) : (
                  <NumInput
                    value={form.total_players}
                    onChange={(v) => setForm({ ...form, total_players: v })}
                    integer
                  />
                )}
                {isFootball && <div className="mt-1 text-[10px] text-slate-500">{t.numPlayersHelp}</div>}
              </Field>
              {isFootball && (
                <Field label={t.m2PerPlayerComputed}>
                  <div className="rounded border bg-gray-50 px-2 py-1 text-gray-600">
                    {computedAreaPerPlayer != null ? computedAreaPerPlayer.toFixed(1) : "–"}
                    {form.category === "ssg" && sizeClass(computedAreaPerPlayer) && (
                      <span className="ml-2 text-[11px] text-slate-500">
                        {tc.sizeClass}: <b>{sizeClass(computedAreaPerPlayer)}</b> · {lang === "IS" ? CATEGORY_LABEL[sizeClass(computedAreaPerPlayer)!].is : CATEGORY_LABEL[sizeClass(computedAreaPerPlayer)!].en} (Herzig 2026)
                      </span>
                    )}
                  </div>
                </Field>
              )}

              {isFootball && (
                <DefinitionSection
                  form={form}
                  setForm={setForm}
                  lang={lang}
                  effCategoryCode={effCategoryCode}
                  suggestedCode={suggestedCode}
                  codeProblem={codeProblem}
                  formatPlayers={formatPlayers}
                  shownEvidence={shownEvidence}
                  onEvidence={(keys) => { setEvidenceTouched(true); setForm({ ...form, evidence_keys: keys }); }}
                />
              )}

              <Field label="Duration (min)">
                <NumInput
                  value={form.duration_min}
                  onChange={(v) => setForm({ ...form, duration_min: v })}
                />
              </Field>
              <Field label="Distance (m)">
                <NumInput
                  value={form.distance_m}
                  onChange={(v) => setForm({ ...form, distance_m: v })}
                />
              </Field>
              <Field label="Player Load">
                <NumInput
                  value={form.player_load}
                  onChange={(v) => setForm({ ...form, player_load: v })}
                />
              </Field>
              <Field
                label={`PL/min ${
                  computedPlPerMin != null ? `(${t.plPerMinComputed}: ${computedPlPerMin.toFixed(2)})` : ""
                }`}
              >
                <NumInput
                  value={form.player_load_per_min}
                  onChange={(v) => setForm({ ...form, player_load_per_min: v })}
                />
              </Field>
              {isFootball && (
                <Field label="Vel B5 (m)">
                  <NumInput value={form.vel_b5} onChange={(v) => setForm({ ...form, vel_b5: v })} />
                </Field>
              )}
              {isFootball && (
                <Field label="Vel B6 (m)">
                  <NumInput value={form.vel_b6} onChange={(v) => setForm({ ...form, vel_b6: v })} />
                </Field>
              )}
              {isFootball && (
                <Field label="HIR total (m)">
                  <NumInput
                    value={form.hir_total}
                    onChange={(v) => setForm({ ...form, hir_total: v })}
                  />
                </Field>
              )}
              <Field label={lang === "IS" ? "Hraðaaukningar, IMA (fjöldi)" : "Accelerations, IMA (count)"}>
                <NumInput
                  value={form.ima_accel}
                  onChange={(v) => setForm({ ...form, ima_accel: v })}
                />
              </Field>
              <Field label={lang === "IS" ? "Hemlun, IMA (fjöldi)" : "Braking, IMA (count)"}>
                <NumInput
                  value={form.ima_decel}
                  onChange={(v) => setForm({ ...form, ima_decel: v })}
                />
              </Field>
              <Field label="Accel total (count)">
                <NumInput
                  value={form.accel_total}
                  onChange={(v) => setForm({ ...form, accel_total: v })}
                />
              </Field>
              <Field label="Decel total (count)">
                <NumInput
                  value={form.decel_total}
                  onChange={(v) => setForm({ ...form, decel_total: v })}
                />
              </Field>
              <Field label={isFootball ? "Accel B2-3 total" : "IMA Accel high (count)"}>
                <NumInput
                  value={form.accel_b23}
                  onChange={(v) => setForm({ ...form, accel_b23: v })}
                />
              </Field>
              <Field label={isFootball ? "Decel B2-3 total" : "IMA Decel high (count)"}>
                <NumInput
                  value={form.decel_b23}
                  onChange={(v) => setForm({ ...form, decel_b23: v })}
                />
              </Field>
              {isFootball && (
                <Field label="Accel B2-3 avg/sess">
                  <NumInput
                    value={form.accel_b23_avg}
                    onChange={(v) => setForm({ ...form, accel_b23_avg: v })}
                  />
                </Field>
              )}
              {isFootball && (
                <Field label="Decel B2-3 avg/sess">
                  <NumInput
                    value={form.decel_b23_avg}
                    onChange={(v) => setForm({ ...form, decel_b23_avg: v })}
                  />
                </Field>
              )}
              {isFootball && (
                <Field label="Max velocity (km/h)">
                  <NumInput
                    value={form.max_velocity}
                    onChange={(v) => setForm({ ...form, max_velocity: v })}
                  />
                </Field>
              )}
              {isFootball && (
                <Field label="Avg MetPwr (W/kg)">
                  <NumInput
                    value={form.metabolic_power_avg}
                    onChange={(v) => setForm({ ...form, metabolic_power_avg: v })}
                  />
                </Field>
              )}
              {isFootball && (
                <Field label="Peak MetPwr (W/kg)">
                  <NumInput
                    value={form.metabolic_power_peak}
                    onChange={(v) => setForm({ ...form, metabolic_power_peak: v })}
                  />
                </Field>
              )}
              {isFootball && (
                <Field label="HMLD (m)">
                  <NumInput
                    value={form.hmld_m}
                    onChange={(v) => setForm({ ...form, hmld_m: v })}
                  />
                </Field>
              )}
              {isFootball && (
                <Field label="Time > HML (s)">
                  <NumInput
                    value={form.time_above_threshold_s}
                    onChange={(v) => setForm({ ...form, time_above_threshold_s: v })}
                  />
                </Field>
              )}
              {!isFootball && (
                <Field label="Jump Count">
                  <NumInput
                    value={form.jump_count}
                    onChange={(v) => setForm({ ...form, jump_count: v })}
                    integer
                  />
                </Field>
              )}
              {!isFootball && (
                <Field label="IMA COD total">
                  <NumInput
                    value={form.ima_cod_total}
                    onChange={(v) => setForm({ ...form, ima_cod_total: v })}
                    integer
                  />
                </Field>
              )}
              {!isFootball && (
                <Field label="High-IMA (≥3.5 m/s²)">
                  <NumInput
                    value={form.high_ima}
                    onChange={(v) => setForm({ ...form, high_ima: v })}
                    integer
                  />
                </Field>
              )}
            </div>

            {pitchMissing && (
              <p className="mt-4 rounded border border-[#de9328]/40 bg-[#de9328]/10 px-2 py-1.5 text-xs text-[#8a5a14]">{t.pitchRequired}</p>
            )}
            {error && !variantPrompt && (
              <p className="mt-4 rounded border border-[#a83e28]/40 bg-[#a83e28]/10 px-2 py-1.5 text-xs text-[#a83e28]">{error}</p>
            )}
            {variantPrompt && (
              <div className="mt-4 rounded border border-[#de9328]/50 bg-[#de9328]/10 px-3 py-2 text-xs text-[#14181c]">
                <p className="font-semibold">{tc.variantTitle}</p>
                <p className="mt-0.5">{variantPrompt.message}</p>
                {variantPrompt.changed.length > 0 && (
                  <p className="mt-0.5 text-slate-600">
                    {tc.variantChanged}: {variantPrompt.changed.map((k) => (lang === "IS" ? DEFINING_LABEL[k]?.is : DEFINING_LABEL[k]?.en) ?? k).join(", ")}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSave(true)}
                    disabled={saving}
                    className="rounded bg-[#2740e6] px-3 py-1.5 font-semibold text-white hover:bg-[#1f33c0] disabled:opacity-50"
                  >
                    {tc.variantSave(formCode && effCategoryCode ? nextFreeCode(drills.map((d) => d.drill_code ?? null), effCategoryCode) : null)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVariantPrompt(null)}
                    className="rounded border bg-white px-3 py-1.5 hover:bg-gray-50"
                  >
                    {t.cancel}
                  </button>
                </div>
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setModalOpen(false)}
                className="rounded border px-4 py-2 hover:bg-gray-50"
              >
                {t.cancel}
              </button>
              <button
                onClick={() => void handleSave()}
                disabled={saving || !form.drill_name || pitchMissing || !!codeProblem || !!variantPrompt}
                className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? (savePhase ?? t.saving) : t.save}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
        {title}
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </div>
  );
}

function DetailRow({
  label,
  value,
  highlight,
}: {
  label: string;
  value: React.ReactNode;
  highlight?: "low" | "ok" | "high";
}) {
  const color =
    highlight === "low"
      ? "text-orange-700"
      : highlight === "high"
      ? "text-red-700"
      : highlight === "ok"
      ? "text-emerald-700"
      : "text-slate-900";
  return (
    <div className="flex items-center justify-between px-3 py-2 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className={`font-medium ${color}`}>{value}</span>
    </div>
  );
}

/** Basketball drills typed in before the IMA columns existed kept accelerations in accel_total /
 *  decel_total (labelled "IMA" on the old card). Read the real IMA columns first, those as fallback. */
function basketballMovement(d: Drill): Drill {
  return { ...d, ima_accel: d.ima_accel ?? d.accel_total, ima_decel: d.ima_decel ?? d.decel_total };
}

/** The card's movement block: plain lines per player + where the numbers came from. */
function DrillMovementBlock({ d, lang }: { d: Drill; lang: Lang }) {
  const lines = drillMovementLines(d);
  const source = measuredSourceText(d, lang);
  if (!lines.length && !source) return null;
  return (
    <div className="mt-2 rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs">
      {lines.length > 0 && (
        <>
          <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            {lang === "IS" ? "Hreyfing, á leikmann" : "Movement, per player"}
          </div>
          <div className="space-y-0.5">
            {lines.map((l) => (
              <div key={l.key} className="flex justify-between gap-2" title={l.note ? `${lang === "IS" ? l.note.is : l.note.en} — ${l.tech}` : l.tech}>
                <span className="text-gray-500">{lang === "IS" ? l.label.is : l.label.en}</span>
                <span className="font-medium tabular-nums">{movementValueText(l, d, lang)}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {source && <div className="mt-1 text-[10px] text-slate-500">{source}</div>}
    </div>
  );
}

/** Detail panel: by intensity, left vs right, per minute, sensor terms and citations. */
function DrillMovementDetail({ d, lang }: { d: Drill; lang: Lang }) {
  const lines = drillMovementLines(d);
  const source = measuredSourceText(d, lang);
  const IS = lang === "IS";
  const r = (v: number | null) => (v == null ? "–" : Math.abs(v) >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10));
  const left = codLeftPct(d);
  return (
    <Section title={IS ? "Hreyfing (IMA) · á leikmann" : "Movement (IMA) · per player"}>
      {lines.length === 0 ? (
        <div className="px-3 py-2 text-sm text-slate-500">
          {IS
            ? "Engar hreyfitölur enn. Þær koma þegar æfing með þessari drillu er samstillt: æfingunni skipt í lotur í OpenField, æfing byggð hér þann dag og lotan heitir sama nafni og drillan."
            : "No movement numbers yet. They arrive when a session with this drill syncs: the session split into periods in OpenField, a session built here for that day, and the period named exactly like the drill."}
        </div>
      ) : (
        lines.map((l) => (
          <div key={l.key} className="px-3 py-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">{IS ? l.label.is : l.label.en}</span>
              <span className="font-medium text-slate-900">
                {r(l.value)}
                {l.perMin != null && <span className="ml-1 text-xs font-normal text-slate-500">({r(l.perMin)}/{IS ? "mín" : "min"})</span>}
              </span>
            </div>
            {l.bands && (
              <div className="mt-0.5 text-xs text-slate-500">
                {IS ? "Lág / mið / hörð" : "Low / medium / hard"}: {r(l.bands.low)} / {r(l.bands.med)} / {r(l.bands.hard)}
              </div>
            )}
            {l.key === "longRuns" && l.strides != null && (
              <div className="mt-0.5 text-xs text-slate-500">
                {IS ? "Skref í þeim" : "Strides in them"}: {r(l.strides)}
              </div>
            )}
            {l.note && <div className="mt-0.5 text-xs text-slate-500">{IS ? l.note.is : l.note.en}</div>}
            {l.key === "cod" && left != null && (
              <div className="mt-0.5 text-xs text-slate-500">
                {IS ? "Vinstri / hægri" : "Left / right"}: {r(d.ima_cod_left ?? null)} / {r(d.ima_cod_right ?? null)} ({left}% / {100 - left}%)
              </div>
            )}
            <div className="mt-0.5 text-[10px] text-slate-400">{l.tech}</div>
          </div>
        ))
      )}
      {source && <div className="px-3 py-2 text-xs text-slate-500">{source}</div>}
      {lines.length > 0 && (
        <div className="px-3 py-2 text-[10px] leading-snug text-slate-400">
          {(IS ? "Heimildir: " : "Sources: ") + MOVEMENT_CITATIONS.join(" · ")}
        </div>
      )}
    </Section>
  );
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs font-medium text-gray-700">{label}</span>
      {children}
    </label>
  );
}

function NumInput({
  value,
  onChange,
  integer = false,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  integer?: boolean;
}) {
  return (
    <input
      type="number"
      step={integer ? 1 : "any"}
      value={value ?? ""}
      onChange={(e) => {
        const raw = e.target.value;
        if (raw === "") return onChange(null);
        const parsed = integer ? parseInt(raw, 10) : parseFloat(raw);
        onChange(Number.isNaN(parsed) ? null : parsed);
      }}
      className="w-full rounded border px-2 py-1"
    />
  );
}

/**
 * Drill catalogue 2027 — the drill's definition, set before it is run: code (ties Catapult periods to the
 * drill), category code, players (keepers never counted in area per player), rules and the research it
 * rests on. Values are plain; nothing here is computed by AI.
 */
function DefinitionSection({
  form,
  setForm,
  lang,
  effCategoryCode,
  suggestedCode,
  codeProblem,
  formatPlayers,
  shownEvidence,
  onEvidence,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  lang: Lang;
  effCategoryCode: CategoryCode | null;
  suggestedCode: string | null;
  codeProblem: string | null;
  formatPlayers: { outfield: number; neutrals: number; goalkeepers: number | null } | null;
  shownEvidence: string[];
  onEvidence: (keys: string[]) => void;
}) {
  const tc = CAT_COPY[lang];
  const L = (b: { en: string; is: string }) => (lang === "IS" ? b.is : b.en);
  const refs = useRefsForKeys(CATALOGUE_EVIDENCE_KEYS);
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));
  const setPlayers = (patch: Partial<Pick<FormState, "outfield_players" | "neutrals" | "goalkeepers">>) =>
    setForm((f) => {
      const next = { ...f, ...patch };
      if (next.outfield_players != null) next.total_players = next.outfield_players + (next.neutrals ?? 0);
      return next;
    });
  const codeLocked = form.category === "ssg";
  const selectCls = "w-full rounded border px-2 py-1";
  const formCode = form.drill_code.trim().toUpperCase();

  return (
    <div className="rounded-lg border border-[#2740e6]/25 bg-[#2740e6]/[0.03] p-3 md:col-span-2">
      <div className="mb-2">
        <div className="text-sm font-semibold text-[#14181c]">{tc.section}</div>
        <div className="text-[11px] text-slate-600">{tc.sectionHint}</div>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label={tc.code}>
          <input
            value={form.drill_code}
            onChange={(e) => set({ drill_code: e.target.value.toUpperCase().replace(/\s+/g, "") })}
            placeholder={suggestedCode ?? "S04"}
            maxLength={4}
            className={`w-full rounded border px-2 py-1 font-mono ${codeProblem ? "border-[#de9328]" : ""}`}
          />
          {suggestedCode && formCode !== suggestedCode && (!formCode || !!codeProblem) && (
            <span className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-600">
              {tc.codeNext}: <b className="font-mono">{suggestedCode}</b>
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); set({ drill_code: suggestedCode }); }}
                className="rounded border border-[#2740e6]/40 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#2740e6] hover:bg-[#2740e6]/10"
              >
                {tc.codeUse}
              </button>
            </span>
          )}
          {codeProblem && <span className="mt-1 block text-[11px] text-[#8a5a14]">{codeProblem}</span>}
        </Field>
        <Field label={tc.catCode}>
          {codeLocked ? (
            <div className="rounded border bg-gray-50 px-2 py-1 text-gray-700">
              {effCategoryCode ? <><b>{effCategoryCode}</b> · {L(CATEGORY_LABEL[effCategoryCode])}</> : "–"}
              <span className="block text-[10px] text-slate-500">{tc.catCodeAuto} (Herzig 2026)</span>
            </div>
          ) : (
            <select
              value={effCategoryCode ?? ""}
              onChange={(e) => set({ category_code: e.target.value })}
              className={selectCls}
            >
              <option value="">{tc.catCodeNone}</option>
              {CATEGORY_CODES.filter((c) => !isSizeClassCode(c)).map((c) => (
                <option key={c} value={c}>{c} · {L(CATEGORY_LABEL[c])}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label={tc.goalType}>
          <select value={form.goal_type} onChange={(e) => set({ goal_type: e.target.value })} className={selectCls}>
            <option value="">{tc.unset}</option>
            {GOAL_TYPES.map((g) => <option key={g} value={g}>{L(GOAL_TYPE_LABEL[g])}</option>)}
          </select>
        </Field>

        <Field label={tc.outfield}>
          <NumInput value={form.outfield_players} onChange={(v) => setPlayers({ outfield_players: v })} integer />
        </Field>
        <Field label={tc.neutrals}>
          <NumInput value={form.neutrals} onChange={(v) => setPlayers({ neutrals: v })} integer />
        </Field>
        <Field label={tc.goalkeepers}>
          <NumInput value={form.goalkeepers} onChange={(v) => setPlayers({ goalkeepers: v })} integer />
        </Field>
        {formatPlayers && form.outfield_players == null && (
          <div className="md:col-span-3 -mt-1">
            <button
              type="button"
              onClick={() => setPlayers({
                outfield_players: formatPlayers.outfield,
                neutrals: formatPlayers.neutrals,
                ...(formatPlayers.goalkeepers != null ? { goalkeepers: formatPlayers.goalkeepers } : {}),
              })}
              className="rounded border border-[#2740e6]/40 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#2740e6] hover:bg-[#2740e6]/10"
            >
              {tc.fromFormat} ({form.drill_format.trim()} → {formatPlayers.outfield} + {formatPlayers.neutrals}
              {formatPlayers.goalkeepers != null ? ` · GK ${formatPlayers.goalkeepers}` : ""})
            </button>
          </div>
        )}

        <Field label={tc.areas}>
          <select
            value={form.transfer_areas ?? ""}
            onChange={(e) => set({ transfer_areas: e.target.value ? Number(e.target.value) : null })}
            className={selectCls}
          >
            <option value="">{tc.areasOne}</option>
            {[2, 3, 4].map((k) => <option key={k} value={k}>{tc.areasMany(k)}</option>)}
          </select>
          <div className="mt-1 text-[10px] text-slate-500">{tc.areasHelp}</div>
        </Field>
        <Field label={tc.touch}>
          <select
            value={form.touch_limit ?? ""}
            onChange={(e) => set({ touch_limit: e.target.value ? Number(e.target.value) : null })}
            className={selectCls}
          >
            <option value="">{tc.touchFree}</option>
            {[1, 2, 3, 4, 5].map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </Field>
        <Field label={tc.marking}>
          <select value={form.marking} onChange={(e) => set({ marking: e.target.value })} className={selectCls}>
            <option value="">{tc.unset}</option>
            {MARKINGS.map((m) => <option key={m} value={m}>{L(MARKING_LABEL[m])}</option>)}
          </select>
        </Field>
        <Field label={tc.offside}>
          <select value={triState(form.offside)} onChange={(e) => set({ offside: fromTri(e.target.value) })} className={selectCls}>
            <option value="">{tc.unset}</option>
            <option value="yes">{tc.yes}</option>
            <option value="no">{tc.no}</option>
          </select>
        </Field>
        <Field label={tc.rest}>
          <NumInput value={form.rest_between_reps_s} onChange={(v) => set({ rest_between_reps_s: v })} integer />
        </Field>
        <Field label={tc.encouragement}>
          <select
            value={triState(form.coach_encouragement)}
            onChange={(e) => set({ coach_encouragement: fromTri(e.target.value) })}
            className={selectCls}
          >
            <option value="">{tc.unset}</option>
            <option value="yes">{tc.yes}</option>
            <option value="no">{tc.no}</option>
          </select>
        </Field>
        <Field label={tc.surface}>
          <select value={form.surface} onChange={(e) => set({ surface: e.target.value })} className={selectCls}>
            <option value="">{tc.unset}</option>
            {SURFACES.map((s) => <option key={s} value={s}>{L(SURFACE_LABEL[s])}</option>)}
          </select>
        </Field>

        <div className="md:col-span-3">
          <div className="mb-1 text-xs font-medium text-gray-700">{tc.evidence}</div>
          <div className="mb-1.5 text-[10px] text-slate-500">{tc.evidenceHint}</div>
          <div className="flex flex-wrap gap-1.5">
            {(refs ?? []).map((r) => {
              const on = shownEvidence.includes(r.key);
              return (
                <button
                  key={r.key}
                  type="button"
                  aria-pressed={on}
                  title={r.cite}
                  onClick={() => onEvidence(on ? shownEvidence.filter((k) => k !== r.key) : [...shownEvidence, r.key])}
                  className={`rounded-full border px-2 py-0.5 text-[11px] ${
                    on
                      ? "border-[#2740e6] bg-[#2740e6] text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:border-[#2740e6]/60"
                  }`}
                >
                  {r.short}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
