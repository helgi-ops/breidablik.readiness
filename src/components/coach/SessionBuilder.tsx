"use client";

import { DRILL_LIBRARY_CHANGED } from "./QuickDrillForm";
import { authFetch } from "@/lib/client/authFetch";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { downloadSessionPdf, type SessionPdfPlanMetric } from "./SessionPdf";
import { estimateSsgIntensity, bandColorClasses } from "@/lib/ssg-intensity";
import { getDrillCategoriesForSport, drillCategoryLabels, type DrillCategory } from "@/lib/drillCategories";
import {
  classifyDrillStimulus,
  resolveDrillStimulus,
  stimulusColorClasses,
  buildStimulusDistribution,
  type StimulusType,
} from "@/lib/drill-stimulus";
import {
  getFormatRecommendation,
  formatGoalColorClasses,
  checkBoutDuration,
} from "@/lib/drill-recommendations";
import { useLang, type Lang } from "@/lib/lang";
import { MeasuredIntensityLine, useMeasuredIntensity } from "@/components/coach/MeasuredIntensity";
import SessionForecastCard, { ForecastRowLine } from "@/components/coach/SessionForecast";
import { forecastItem, type ForecastItem } from "@/lib/micropulse/drillIntensity/sessionForecast";
import { sumSessionDrillLoad, comparePlannedToTarget } from "@/lib/micropulse/pitchSession/drillLoad";
import { profileFromDrillLoadRow, sessionLoadProfile, mergeLoadFactors, DEFAULT_LOAD_FACTORS, type DrillLoadProfile, type LoadCategory, type LoadFactors } from "@/lib/micropulse/load/drillLoadProfile";
import { classifyDrillLoadType, drillFitForMdDay, type DrillLoadSignal, type DrillMdFit } from "@/lib/micropulse/load/drillMdFit";
import { planSessionLoad } from "@/lib/micropulse/plannedSessionLoad";
import { LOAD_BAND_META, type DayIdea } from "@/lib/micropulse/dayIdeas";
import LoadFactorEditor from "@/components/coach/LoadFactorEditor";
import DrillRecommenderPanel from "@/components/coach/DrillRecommenderPanel";
import SessionFitAdvisory from "@/components/coach/SessionFitAdvisory";
import SessionPublishDialog from "@/components/coach/SessionPublishDialog";
import {
  unionOfGroups,
  type RosterRow,
  type SessionGroup,
} from "@/lib/micropulse/pitchSession/sessionRecipients";
import {
  aggregateSessionType, stimulusToIntended, dayTargetFromPlanned,
  type BuiltSessionSummary, type DayLoadTarget, type DrillForFit,
} from "@/lib/micropulse/periodization/sessionFitCheck";
import type { IntendedType } from "@/lib/micropulse/periodization/periodizationModel";
import { suggestLowerLoadSwap, type SwapSuggestion } from "@/lib/micropulse/pitchSession/drillSwap";
import { aggregateWarmupCorrectives, type PlayerCorrectives } from "@/lib/micropulse/pitchSession/warmupCorrectives";
import { aggregateGapDrills, type PlayerGapRecs, type TeamGapDrill } from "@/lib/micropulse/pitchSession/gapDrills";
import { areaFitForDay, type DaySessionType } from "@/lib/micropulse/pitchSession/dayDrillPicker";
import { pitchCheckForDay } from "@/lib/micropulse/pitchSession/ssgPitch";
import WeekRuleCard, { type WeekRuleKeep } from "@/components/coach/WeekRuleCard";
import type { ThreeInARowCheck } from "@/lib/micropulse/weekSetup/weekRules";
import type { KpiTarget, LoadKpi } from "@/lib/micropulse/loadPlan";
import {
  matchTeamConstraintsToDrills,
  playerDecisionToConstraintInput,
  type PlayerConstraintInput,
  type TeamBlockConflictSummary,
  type BlockConflictResult,
  type DrillSessionItem,
} from "@/lib/micropulse/sessionWorkflow";

const SB_COPY = {
  IS: {
    other: "Annað",
    missingAuth: "Vantar auðkenningu",
    fetchError: "Villa við að sækja",
    clearConfirm: "Hreinsa æfinguna?",
    durationMin: "Duration (mín)",
    plPerMin: "PL / mín",
    sessionFallback: "æfing",
    pdfError: "Villa við að búa til PDF",
    sessionNamePlaceholder: "Nafn á æfingu…",
    creating: "Býr til…",
    clear: "Hreinsa",
    teamHistory: "Liðs-saga",
    sessions: "æfingar",
    players: "leikmenn",
    band: "band",
    fetchingHistory: "Sæki liðs-sögu…",
    noHistoryData: "Engin söguleg gögn fyrir",
    min: "mín",
    plVsHistory: "Player Load vs",
    history: "saga",
    inBand: "í bandi",
    low: "lágt",
    stimulusDistribution: "Stimulus dreifing",
    noData: "án gagna",
    addToSession: "Bæta í æfingu",
    up: "Upp",
    down: "Niður",
    reduceSets: "Minnka sets",
    remove: "Fjarlægja",
    increaseSets: "Fjölga sets",
    removeDrill: "Fjarlægja drillu",
    pitchPlayers: "Völlur / leikmenn",
    pitch: "Völlur",
    playersLabel: "Leikmenn",
    sqmPerPlayer: "m² / leikm",
    timeDist: "Tími / vegalengd",
    loadGps: "Álag (GPS)",
    close: "Loka",
    metricsVsHistory: "Breytur vs",
    allInBand: "Öll gildi eru innan söguLegs álags fyrir",
    missing: "Vantar",
    mdTargetTitle: "Álag vs MD-target",
    mdTargetSub: "æfa eins og þú spilar",
    ofTarget: "af target",
    tgtMatchPct: "af leikálagi",
    tgtUnder: "undir",
    tgtOn: "á target",
    tgtOver: "yfir",
    warmupTitle: "Upphitun — sérsniðin prehab",
    warmupSub: "úr hallaskrá",
    warmupTeamCommon: "Sameiginlegt (lið)",
    warmupPlayers: "leikmenn",
    warmupFoldIn: "Bætist við upphitunina ykkar",
    warmupAdd: "Engin upphitunar-drilla — bættu einni við til að hýsa þetta",
    gapTitle: "Gap-drillur",
    gapSub: "æfa eins og þú spilar",
    gapClosesFor: "lokar gati fyrir",
    gapPlayers: "leikmenn",
    gapInSession: "í æfingu",
    myLibrary: "Mitt library",
    allCategories: "Allir flokkar",
    search: "Leita…",
    drillSingular: "drilla",
    drillPlural: "drillur",
    noDrills: "Engar drillur fundust.",
    session: "Æfing",
    noDrillsSelected: "Engar drillur valdar. Smelltu á \"+\" til vinstri.",
    estimatedLoad: "Áætlað álag",
    bestFor: "Passar best fyrir",
    basedOn: "Byggt á Hill-Haas et al. (2011), Sports Med 41(3)",
    loading: "Hleð…",
    save: "Vista",
    saving: "Vista…",
    saved: "Vistað!",
    saveError: "Villa við að vista",
    emptyTitle: "Tilbúinn að byggja æfingu?",
    emptyStep1: "1. Veldu MD-day efst (t.d. MD-1, MD-3, MD+1) — kerfið dregur upp team-sögu og setur sjálfvirkt target PL",
    emptyStep2: "2. Bættu við 3–5 drillum úr safninu til vinstri — smelltu á + eða á drilluna sjálfa",
    emptyStep3: "3. Skoðaðu totals og PL band bar sem birtast efst, vista síðan og hlaða niður PDF",
    emptyTip: "Tip: drillur eru flokkaðar eftir stimulus (LOC / MECH / MIX / TECH) — einföld blanda er 1 LOC + 1 MECH + 1 MIX",
    quickStart: "Fljót-byrja með sniðmáti",
    tplMD1Name: "MD-1 · Aktivering",
    tplMD1Desc: "Stutt, létt, beitt — focus á TECH/MIX, ~250 PL",
    tplMD3Name: "MD-3 · Styrkur",
    tplMD3Desc: "Hátt álag, MECH-ráðandi — accel/decel work, ~500 PL",
    tplMDplus1Name: "MD+1 · Endurheimt",
    tplMDplus1Desc: "Mjög lágt álag, mestmegnis LOC — flow + breath, ~150 PL",
    weekPlanTitle: "Vikuskipulag → æfingar",
    weekPlanSub: "úr Vikuskipulagi",
    weekPlanUse: "Nota þennan dag",
    weekPlanDrills: "Uppástungur að drillum",
    weekPlanNone: "Ekkert vikuskipulag sett — stilltu MD-daga í Vikuskipulagi.",
    weekPlanNoDrills: "Engar drillur pössuðu — bættu við drillum með þessum stimulus.",
    bestToday: "best í dag",
    fitIdeal: "kjörið",
    fitOk: "í lagi",
    fitOff: "röng áhersla",
    catTitle: "Álagsjafnvægi",
    catSub: "orkukerfi (Mohr)",
    catAerobic: "Loftháð",
    catAnaerobic: "Háhraða",
    catSpeed: "Hraði",
    catMuscular: "Vöðva–liða",
    catHeuristic: "Mohr margföldunarstuðla-viðmið — lýsandi, ekki löggilt mæling. Aldrei viðbragðsliturinn.",
    catAerobicProxy: "Loftháð úr hraðaáætlun (ekki púls) — vísbending, ekki mæld.",
    catNoSpeed: "Hraði krefst hámarkshraða per leikmann — sýnt á leikmannaskjá.",
  },
  EN: {
    other: "Other",
    missingAuth: "Missing authentication",
    fetchError: "Error fetching",
    clearConfirm: "Clear the session?",
    durationMin: "Duration (min)",
    plPerMin: "PL / min",
    sessionFallback: "session",
    pdfError: "Error creating PDF",
    sessionNamePlaceholder: "Session name…",
    creating: "Creating…",
    clear: "Clear",
    teamHistory: "Team history",
    sessions: "sessions",
    players: "players",
    band: "band",
    fetchingHistory: "Fetching team history…",
    noHistoryData: "No historical data for",
    min: "min",
    plVsHistory: "Player Load vs",
    history: "history",
    inBand: "in band",
    low: "low",
    stimulusDistribution: "Stimulus distribution",
    noData: "no data",
    addToSession: "Add to session",
    up: "Up",
    down: "Down",
    reduceSets: "Reduce sets",
    remove: "Remove",
    increaseSets: "Increase sets",
    removeDrill: "Remove drill",
    pitchPlayers: "Pitch / players",
    pitch: "Pitch",
    playersLabel: "Players",
    sqmPerPlayer: "m² / player",
    timeDist: "Time / distance",
    loadGps: "Load (GPS)",
    close: "Close",
    mdTargetTitle: "Load vs MD target",
    mdTargetSub: "train-like-you-play",
    ofTarget: "of target",
    tgtMatchPct: "of match demand",
    tgtUnder: "under",
    tgtOn: "on",
    tgtOver: "over",
    warmupTitle: "Warm-up — individualised prehab",
    warmupSub: "from the deficit ledger",
    warmupTeamCommon: "Team-common",
    warmupPlayers: "players",
    warmupFoldIn: "Rides your existing warm-up",
    warmupAdd: "No warm-up drill yet — add one to host these",
    gapTitle: "Gap drills",
    gapSub: "train-like-you-play",
    gapClosesFor: "closes the gap for",
    gapPlayers: "players",
    gapInSession: "in session",
    metricsVsHistory: "Metrics vs",
    allInBand: "All values within historical load for",
    missing: "Missing",
    myLibrary: "My library",
    allCategories: "All categories",
    search: "Search…",
    drillSingular: "drill",
    drillPlural: "drills",
    noDrills: "No drills found.",
    session: "Session",
    noDrillsSelected: "No drills selected. Click \"+\" on the left.",
    estimatedLoad: "Estimated load",
    bestFor: "Best suited for",
    basedOn: "Based on Hill-Haas et al. (2011), Sports Med 41(3)",
    loading: "Loading…",
    save: "Save",
    saving: "Saving…",
    saved: "Saved!",
    saveError: "Error saving session",
    emptyTitle: "Ready to build a session?",
    emptyStep1: "1. Pick an MD day above (e.g. MD-1, MD-3, MD+1) — we'll load team history and auto-set target PL",
    emptyStep2: "2. Add 3–5 drills from the library on the left — click + or the drill itself",
    emptyStep3: "3. Watch totals and the PL band bar appear at the top, then save and download the PDF",
    emptyTip: "Tip: drills are tagged by stimulus (LOC / MECH / MIX / TECH) — a simple blend is 1 LOC + 1 MECH + 1 MIX",
    quickStart: "Quick-start with a template",
    tplMD1Name: "MD-1 · Activation",
    tplMD1Desc: "Short, light, sharp — focus on TECH/MIX, ~250 PL",
    tplMD3Name: "MD-3 · Strength",
    tplMD3Desc: "High load, MECH-dominated — accel/decel work, ~500 PL",
    tplMDplus1Name: "MD+1 · Recovery",
    tplMDplus1Desc: "Very low load, mostly LOC — flow + breath, ~150 PL",
    weekPlanTitle: "Week plan → sessions",
    weekPlanSub: "from Week Setup",
    weekPlanUse: "Use this day",
    weekPlanDrills: "Suggested drills",
    weekPlanNone: "No week plan set — assign MD days in Week Setup.",
    weekPlanNoDrills: "No drills matched — add drills with this stimulus.",
    bestToday: "best today",
    fitIdeal: "ideal",
    fitOk: "ok",
    fitOff: "off",
    catTitle: "Load balance",
    catSub: "energy systems (Mohr)",
    catAerobic: "Aerobic",
    catAnaerobic: "High-speed",
    catSpeed: "Speed",
    catMuscular: "Muscular–joint",
    catHeuristic: "Mohr multiplying-factor heuristic — descriptive context, not a validated instrument. Never the readiness colour.",
    catAerobicProxy: "Aerobic from a speed-based proxy (no HR) — a proxy, not measured.",
    catNoSpeed: "Speed needs each player's max sprint speed — shown on the player app.",
  },
} as const;

type Category = DrillCategory;

type Drill = {
  id: string;
  category: Category;
  drill_name: string;
  drill_format: string | null;
  stimulus_type: string | null;
  reps: string | null;
  duration_min: number | null;
  distance_m: number | null;
  hir_total: number | null;
  player_load: number | null;
  player_load_per_min: number | null;
  accel_b23: number | null;
  decel_b23: number | null;
  accel_total: number | null;
  decel_total: number | null;
  vel_b5: number | null;
  vel_b6: number | null;
  field_length_m: number | null;
  field_width_m: number | null;
  total_players: number | null;
  area_per_player_m2: number | null;
  metabolic_power_avg: number | null;
  metabolic_power_peak: number | null;
  hmld_m: number | null;
  time_above_threshold_s: number | null;
  metabolic_estimated: boolean;
};

type AreaFit = "ideal" | "ok" | "off" | "unknown";
/** A suggested drill for a day — the FULL drill row + how its pitch size fits the day.
 * areaPerPlayerEff / areaEstimated carry the per-format ESTIMATE used when no pitch is recorded. */
type WeekPlanDrill = Drill & { stimulus: string | null; areaFit: AreaFit; areaWhy?: { en: string; is: string }; areaPerPlayerEff?: number | null; areaEstimated?: boolean };
/** One day of the week-plan → session-setup read (from /api/coach/session-builder/week-plan). */
type WeekPlanDay = {
  date: string;
  /** Raw week_plans day_type (TRAIN / OFF / GAME / RECOVERY) — lets the builder flag an OFF/match day. */
  dayType?: string | null;
  mdDay: string | null;
  theme: string | null;
  sessionType: "mechanical" | "locomotive" | "mixed" | "technical" | null;
  blend: Partial<Record<string, number>>;
  targetPl: number | null;
  note: { en: string; is: string };
  drills: WeekPlanDrill[];
  recovery?: boolean; // post-match top-up / regen day — label as recovery, not the raw stimulus
  // MD+1 squad split by last-match minutes: <60′ (incl. DNP) get the top-up, ≥60′ recover.
  topUpPlayers?: Array<{ name: string; minutes: number }> | null;
  recoveryPlayers?: Array<{ name: string; minutes: number }> | null;
  prevMatch?: string | null;
  /** Coaching idea for the day (focus + planned load band/duration + on-pitch example) — from Week Setup. */
  idea?: DayIdea | null;
};


function n(v: number | null | undefined, digits = 1) {
  if (v == null || Number.isNaN(Number(v))) return "–";
  return Number(v).toFixed(digits);
}

async function getAuthToken(): Promise<string | null> {
  const supabase = getSupabaseClient();
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token ?? null;
}

type SessionItem = {
  uid: string; // local id to allow duplicates
  drill: Drill;
  sets: number;
};

// Basketball: map the day's planned stimulus → the categories to emphasise.
const BB_FOCUS_CATEGORIES: Record<string, string[]> = {
  locomotive: ["conditioning", "fast_break"],
  mechanical: ["defense", "fast_break"],
  mixed: ["half_court_offense", "fast_break"],
  technical: ["shooting", "half_court_offense"],
};
const BB_CAT_ORDER = ["shooting", "fast_break", "half_court_offense", "defense", "conditioning", "warmup", "other"];

/**
 * Basketball drill ideas — the indoor replacement for the football playing-style + worst-case
 * recommender. Groups the (sport-filtered) library drills by category, flags the categories
 * recommended for the day's planned stimulus, and one-click adds a drill to the session. Reads
 * the drills already fetched for the picker — no GPS, no match-demand; load shown on the Titan
 * Load Index scale.
 */
function BasketballDrillIdeas({ drills, onAdd, inSessionIds, lang, catLabels, mdFocus }: {
  drills: Drill[]; onAdd: (d: Drill) => void; inSessionIds: Set<string>;
  lang: "IS" | "EN"; catLabels: Record<string, string>; mdFocus: string | null;
}) {
  const is = lang === "IS";
  const byCat = new Map<string, Drill[]>();
  for (const d of drills) {
    const k = String(d.category);
    const list = byCat.get(k) ?? [];
    list.push(d);
    byCat.set(k, list);
  }
  const cats = BB_CAT_ORDER.filter((c) => byCat.has(c));
  if (cats.length === 0) return null;
  const rec = new Set(mdFocus ? (BB_FOCUS_CATEGORIES[mdFocus.toLowerCase()] ?? []) : []);
  const num = (v: number | null) => (v == null ? null : Math.round(v));
  return (
    <details className="group rounded-xl border border-slate-200 bg-white" open>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-slate-900">
        <span className="text-[#2740e6] transition-transform group-open:rotate-90">▸</span>
        {is ? "Körfubolta drilluhugmyndir" : "Basketball drill ideas"}
        <span className="ml-1 text-[11px] font-normal text-slate-400">{is ? "— úr drillusafninu, eftir flokki" : "— from the library, by category"}</span>
      </summary>
      <div className="space-y-3 border-t border-slate-100 px-4 py-3">
        {rec.size > 0 && (
          <p className="text-[12px] text-slate-500">
            {is ? "Mælt með fyrir áætlun dagsins: " : "Recommended for today's plan: "}
            <span className="font-semibold text-slate-700">{[...rec].map((c) => catLabels[c] ?? c).join(", ")}</span>
          </p>
        )}
        {cats.map((c) => (
          <div key={c}>
            <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {catLabels[c] ?? c}
              {rec.has(c) && <span className="rounded-full bg-[#2740e6]/10 px-1.5 py-0.5 text-[9px] font-bold text-[#2740e6]">{is ? "mælt með" : "recommended"}</span>}
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {byCat.get(c)!.map((d) => {
                const added = inSessionIds.has(String(d.id));
                return (
                  <div key={d.id} className="rounded-lg border border-slate-200 bg-slate-50/50 p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[13px] font-semibold text-slate-900">{d.drill_name}</span>
                      <button type="button" onClick={() => onAdd(d)} disabled={added}
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${added ? "bg-emerald-100 text-emerald-700" : "bg-[#2740e6] text-white hover:bg-[#1e34c0]"}`}>
                        {added ? (is ? "✓ Í æfingu" : "✓ Added") : (is ? "+ Bæta við" : "+ Add")}
                      </button>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {[d.drill_format, d.duration_min != null ? `${num(d.duration_min)} min` : null, d.player_load != null ? `${num(d.player_load)} ${is ? "álag" : "load"}` : null, d.reps].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <p className="text-[11px] text-slate-400">{is ? "Lýsandi hugmyndir úr drillusafninu — álag á Titan Load Index skala, ekki GPS. Snertir ekki readiness." : "Descriptive ideas from the drill library — load on the Titan Load Index scale, not GPS. Never touches readiness."}</p>
      </div>
    </details>
  );
}

export default function SessionBuilder({ teamId, teamSport = null }: { teamId: string; teamSport?: string | null }) {
  const [lang] = useLang();
  const t = SB_COPY[lang];
  // Measured intensity over every GPS run of each drill (mean per minute) — shown beside the planned numbers, never
  // in place of them; the session's planned load still comes from the library.
  const measured = useMeasuredIntensity(!!teamId);
  const catLabels = drillCategoryLabels(lang === "IS" ? "IS" : "EN");
  // Sport-appropriate category chips (basketball: shooting/fast-break/defense…).
  const sportCategories = getDrillCategoriesForSport(teamSport);
  // Basketball is indoor with no GPS, so the GPS/football-only panels (match-demand gap
  // drills, playing-style + worst-case recommender) don't apply and the load anchor reads
  // as "Load" not "Player Load".
  const isBasketball = String(teamSport ?? "").toLowerCase() === "basketball";
  const [drills, setDrills] = useState<Drill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<Category | "all">("all");
  const [filterStimulus, setFilterStimulus] = useState<"all" | "locomotive" | "mechanical" | "mixed" | "technical">("all");
  const [idealOnly, setIdealOnly] = useState(false); // show only drills that fit the selected MD day ("ideal")
  const [pickerOpen, setPickerOpen] = useState(false); // drill library opens in a modal — session is the page
  const [source, setSource] = useState<"mine" | "team">("mine");
  const storageKey = `session-builder:${teamId}`;
  const [sessionName, setSessionName] = useState("");
  const [mdDay, setMdDay] = useState<string>("");
  const [mdFocus, setMdFocus] = useState<string>(""); // stimulus of a day loaded from the week plan (mechanical/locomotive/mixed/technical)
  // The PLANNED pitch stimulus for the loaded week day (coach's Week Setup choice, via the
  // week-plan route). Compared against the actual drill distribution on the stimulus strip.
  const [plannedStimulus, setPlannedStimulus] = useState<StimulusType | null>(null);
  const [targetPL, setTargetPL] = useState<string>("");
  // The detailed analysis panels are folded behind one "Analysis" toggle so the main builder view
  // stays clean (matches the design handoff). Collapsed by default; no functionality is removed.
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [items, setItems] = useState<SessionItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [detailDrill, setDetailDrill] = useState<Drill | null>(null);

  // Drag & drop state for reordering items
  const dragItemRef = useRef<string | null>(null);
  const [dragOverUid, setDragOverUid] = useState<string | null>(null);

  // Restore session state from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as {
          sessionName?: string;
          mdDay?: string;
          mdFocus?: string;
          targetPL?: string;
          items?: SessionItem[];
          savedForDate?: string;
        };
        // Only RESUME a session saved TODAY. A build persisted on an earlier day is stale —
        // resurrecting it (e.g. showing "Wed 7 Oct · MD-4 · locomotive" on Thu 8 Oct, an OFF
        // day) misreads the plan and fights the OFF/match banner. Start clean so today's plan
        // (or the rest banner) shows; the coach re-picks a day from the week strip / banner.
        const today = new Date().toISOString().slice(0, 10);
        if (saved.savedForDate === today) {
          if (saved.sessionName) setSessionName(saved.sessionName);
          if (saved.mdDay) setMdDay(saved.mdDay);
          if (saved.mdFocus) setMdFocus(saved.mdFocus);
          if (saved.targetPL) setTargetPL(saved.targetPL);
          if (Array.isArray(saved.items)) setItems(saved.items);
        } else {
          try { localStorage.removeItem(storageKey); } catch { /* ignore */ }
        }
      }
    } catch {
      /* ignore */
    }
    setHydrated(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId]);

  // Persist session state whenever it changes (after hydration)
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ sessionName, mdDay, mdFocus, targetPL, items, savedForDate: new Date().toISOString().slice(0, 10) })
      );
    } catch {
      /* ignore */
    }
  }, [hydrated, storageKey, sessionName, mdDay, mdFocus, targetPL, items]);
  type PlanMetric = {
    metric: string;
    mean: number;
    stdDev: number;
    low: number;
    high: number;
    min: number;
    max: number;
    sampleSize: number;
    unit: string;
  };
  const [mdPlanning, setMdPlanning] = useState<{
    metrics: Record<string, PlanMetric>;
    sessionCount: number;
    playerCount: number;
  } | null>(null);
  const [mdLoading, setMdLoading] = useState(false);
  // Periodization / train-like-you-play TARGET (per-KPI, per-player, MD-scaled) —
  // distinct from the historical band above. Read-only from the load-plan engine.
  const [mdTarget, setMdTarget] = useState<{ targets: KpiTarget[]; matchPct: number; mdLabel: string | null } | null>(null);

  const refresh = useCallback(async () => {
    if (!teamId) return;
    setLoading(true);
    setError(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error(t.missingAuth);
      const params = new URLSearchParams({ team_id: teamId });
      if (source === "mine") params.set("mine", "1");
      // Basketball's own drills are few; include the shared (public) basketball bank so the
      // picker + drill-ideas panel surface the standard library too.
      else if (isBasketball) params.set("scope", "general");
      const res = await fetch(`/api/coach/drill-library?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || t.fetchError);
      setDrills(json.drills ?? []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [teamId, source, isBasketball]);

  useEffect(() => {
    refresh();
    // A drill made with the quick form above the builder shows up without losing the session being built.
    window.addEventListener(DRILL_LIBRARY_CHANGED, refresh);
    return () => window.removeEventListener(DRILL_LIBRARY_CHANGED, refresh);
  }, [refresh]);

  // Fetch historical MD-day load when MD day changes
  useEffect(() => {
    if (!teamId || !mdDay) {
      setMdPlanning(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setMdLoading(true);
      try {
        const res = await authFetch(
          `/api/coach/md-planning?teamId=${encodeURIComponent(
            teamId
          )}&mdDay=${encodeURIComponent(mdDay)}`
        );
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok || json.error) {
          setMdPlanning(null);
          return;
        }
        const metricsArr = (json.metrics ?? []) as PlanMetric[];
        const metrics: Record<string, PlanMetric> = {};
        for (const m of metricsArr) metrics[m.metric] = m;
        if (Object.keys(metrics).length > 0) {
          setMdPlanning({
            metrics,
            sessionCount: json.sessionCount ?? 0,
            playerCount: json.playerCount ?? 0,
          });
          // Auto-populate target PL if not manually set
          const pl = metrics.totalPlayerLoad;
          if (pl && pl.mean > 0) {
            setTargetPL((prev) => (prev ? prev : pl.mean.toFixed(0)));
          }
        } else {
          setMdPlanning(null);
        }
      } catch {
        if (!cancelled) setMdPlanning(null);
      } finally {
        if (!cancelled) setMdLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [teamId, mdDay]);

  // Fetch the periodization / train-like-you-play TARGET when MD day changes.
  // buildLoadPlan derives per-KPI targets (matchRef × matchPct × emphasis) from the
  // team's own match demand; we compare the planned drill load against it. Read-only.
  useEffect(() => {
    if (!teamId || !mdDay) {
      setMdTarget(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const token = await getAuthToken();
        if (!token) return;
        const today = new Date().toISOString().slice(0, 10);
        const res = await fetch(
          `/api/coach/load-plan?date=${today}&mdDay=${encodeURIComponent(mdDay)}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        const json = await res.json();
        if (cancelled) return;
        const plan = json?.plan;
        const targets = (plan?.adjustedTargets ?? plan?.targets ?? []) as KpiTarget[];
        if (!res.ok || !Array.isArray(targets) || targets.length === 0) {
          setMdTarget(null);
          return;
        }
        setMdTarget({
          targets,
          matchPct: typeof plan?.planned?.matchPct === "number" ? plan.planned.matchPct : 0,
          mdLabel: plan?.planned?.mdLabel ?? mdDay,
        });
      } catch {
        if (!cancelled) setMdTarget(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [teamId, mdDay]);

  const filteredDrills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return drills.filter((d) => {
      if (filterCategory !== "all" && d.category !== filterCategory) return false;
      if (q) {
        const hay = `${d.drill_name} ${d.drill_format ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      // Stimulus filter
      if (filterStimulus !== "all") {
        const stimType = resolveDrillStimulus(d); // metric classification, else stored stimulus_type
        if (!stimType) return false; // No stimulus (no GPS + no label) → exclude when filtering by stimulus
        if (filterStimulus === "locomotive") {
          // Locomotive session: show locomotive + mixed
          if (stimType !== "locomotive" && stimType !== "mixed") return false;
        } else if (filterStimulus === "mechanical") {
          // Mechanical session: show mechanical + mixed
          if (stimType !== "mechanical" && stimType !== "mixed") return false;
        } else {
          if (stimType !== filterStimulus) return false;
        }
      }
      return true;
    });
  }, [drills, filterCategory, filterStimulus, search]);

  // Today's session TYPE from the EXISTING plannedSessionLoad model (MD-4 mechanical,
  // MD-3 locomotive, …) — never re-derived here. When a day is loaded from the week plan, its
  // recommended stimulus (mdFocus) is passed as the focus so the load type MATCHES the plan (the
  // MD-day rules the coach set), instead of the per-MD default that can disagree with the strip.
  const dayLoad = useMemo(() => planSessionLoad({ mdDay: mdDay || null, dayType: null, focus: mdFocus || null }), [mdDay, mdFocus]);
  const mdFitActive = !!mdDay && dayLoad.applicable !== false && !!dayLoad.loadType;

  // Per-drill load character + fit to today's MD day (drillMdFit). Memoised by drill list + day.
  const drillFitById = useMemo(() => {
    const map = new Map<string, DrillMdFit>();
    if (!mdFitActive) return map;
    for (const d of drills) {
      const sig: DrillLoadSignal = {
        category: d.category, player_load_per_min: d.player_load_per_min, distance_m: d.distance_m,
        duration_min: d.duration_min, vel_b5: d.vel_b5, vel_b6: d.vel_b6, hir_total: d.hir_total,
        max_velocity: null, accel_b23: d.accel_b23, decel_b23: d.decel_b23, area_per_player_m2: d.area_per_player_m2,
      };
      const { type } = classifyDrillLoadType(sig);
      map.set(String(d.id), drillFitForMdDay(type, dayLoad.loadType, mdDay));
    }
    return map;
  }, [drills, mdFitActive, dayLoad.loadType, mdDay]);

  // Ideal-fit drills first when an MD day is set (coach still sees all).
  const orderedDrills = useMemo(() => {
    if (!mdFitActive) return filteredDrills;
    // "Only ideal" hides drills that don't fit the day (keeps ideal-fit only); else keep all, ideal-first.
    const base = idealOnly ? filteredDrills.filter((d) => drillFitById.get(String(d.id))?.fit === "ideal") : filteredDrills;
    return [...base].sort((a, b) => (drillFitById.get(String(b.id))?.score ?? 0) - (drillFitById.get(String(a.id))?.score ?? 0));
  }, [filteredDrills, mdFitActive, drillFitById, idealOnly]);

  function addDrill(d: Drill) {
    setItems((prev) => [
      ...prev,
      { uid: `${d.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, drill: d, sets: 1 },
    ]);
  }

  function removeItem(uid: string) {
    setItems((prev) => prev.filter((i) => i.uid !== uid));
  }

  function updateSets(uid: string, sets: number) {
    setItems((prev) =>
      prev.map((i) => (i.uid === uid ? { ...i, sets: Math.max(1, sets) } : i))
    );
  }

  function decrementSets(uid: string) {
    // If sets > 1: decrement. If sets === 1: remove the item.
    setItems((prev) => {
      const target = prev.find((i) => i.uid === uid);
      if (!target) return prev;
      if (target.sets <= 1) return prev.filter((i) => i.uid !== uid);
      return prev.map((i) => (i.uid === uid ? { ...i, sets: i.sets - 1 } : i));
    });
  }

  function incrementSets(uid: string) {
    setItems((prev) =>
      prev.map((i) => (i.uid === uid ? { ...i, sets: i.sets + 1 } : i))
    );
  }

  function moveItem(uid: string, direction: -1 | 1) {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.uid === uid);
      if (idx < 0) return prev;
      const newIdx = idx + direction;
      if (newIdx < 0 || newIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[newIdx]] = [copy[newIdx], copy[idx]];
      return copy;
    });
  }

  function handleDrop(targetUid: string) {
    const fromUid = dragItemRef.current;
    if (!fromUid || fromUid === targetUid) return;
    setItems((prev) => {
      const fromIdx = prev.findIndex((i) => i.uid === fromUid);
      const toIdx = prev.findIndex((i) => i.uid === targetUid);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
    dragItemRef.current = null;
    setDragOverUid(null);
  }

  function clearSession() {
    if (items.length === 0) return;
    if (!confirm(t.clearConfirm)) return;
    setItems([]);
  }

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [savingSession, setSavingSession] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false); // "Send to players" dialog
  const [sentToPlayersFlash, setSentToPlayersFlash] = useState<string | null>(null);
  // Named-team split for the player send — lifted here so the inline summary and
  // the send dialog share one list of teams. Empty = whole team, no split.
  const [sendRoster, setSendRoster] = useState<RosterRow[]>([]);
  const [sendRosterLoading, setSendRosterLoading] = useState(true);
  const [sendGroups, setSendGroups] = useState<SessionGroup[]>([]);

  // Active roster (with positions) for the recipient picker — client read, same
  // pattern the builder already uses for players elsewhere.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const { data } = await sb
          .from("players")
          .select("id, full_name, position, is_active")
          .eq("team_id", teamId)
          .eq("is_active", true)
          .order("full_name");
        if (cancelled) return;
        setSendRoster(
          ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
            id: String(r.id),
            full_name: String(r.full_name ?? ""),
            position: (r.position as string | null) ?? null,
          }))
        );
      } finally {
        if (!cancelled) setSendRosterLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [teamId]);

  // Players reached = union of the teams (0 teams → whole team).
  const sendUnion = useMemo(() => unionOfGroups(sendGroups), [sendGroups]);
  const sendRecipientCount = sendUnion.length > 0 ? sendUnion.length : sendRoster.length;

  // The week day the builder is set up for (Week plan → "Use this day"); saved with the session.
  const [selectedWeekDate, setSelectedWeekDate] = useState<string | null>(null);

  async function handleSaveSession() {
    if (items.length === 0) return;
    setSavingSession(true);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error(t.missingAuth);
      const payload = {
        team_id: teamId,
        session_name: sessionName,
        md_day: mdDay,
        // The week day the session was built for, so the Catapult sync can find it and tie each drill's
        // actual load (drillActuals matches saved sessions by session_date). No day picked → no date.
        session_date: selectedWeekDate,
        target_pl: targetPL ? parseFloat(targetPL) : null,
        items: items.map((i) => ({ drill_id: i.drill.id, drill_name: i.drill.drill_name, sets: i.sets })),
        totals: {
          duration_min: totals.duration_min,
          distance_m: totals.distance_m,
          player_load: totals.player_load,
          vel_b5: totals.vel_b5,
          vel_b6: totals.vel_b6,
          accel_b23: totals.accel_b23,
          decel_b23: totals.decel_b23,
          accel_total: totals.accel_total,
          decel_total: totals.decel_total,
        },
      };
      const res = await fetch("/api/coach/saved-sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || t.saveError);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 2000);
    } catch (e) {
      alert(t.saveError + ": " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setSavingSession(false);
    }
  }
  async function handleDownloadPdf() {
    if (items.length === 0) return;
    setDownloadingPdf(true);
    try {
      const planningMetrics: SessionPdfPlanMetric[] = [];
      if (mdPlanning) {
        const plMin =
          totals.duration_min > 0 && totals.player_load > 0
            ? totals.player_load / totals.duration_min
            : 0;
        const rows = [
          { key: "totalPlayerLoad", label: "Player Load", value: totals.player_load, decimals: 0 },
          { key: "duration", label: t.durationMin, value: totals.duration_min, decimals: 0 },
          { key: "totalDistance", label: "Distance (m)", value: totals.distance_m, decimals: 0 },
          { key: "playerLoadPerMinute", label: t.plPerMin, value: plMin, decimals: 2 },
          { key: "velocityBand5", label: "Vel Band 5 (m)", value: totals.vel_b5, decimals: 0 },
          { key: "velocityBand6", label: "Vel Band 6 (m)", value: totals.vel_b6, decimals: 0 },
          { key: "accelB23", label: "Accel B2-3", value: totals.accel_b23, decimals: 0 },
          { key: "decelB23", label: "Decel B2-3", value: totals.decel_b23, decimals: 0 },
        ];
        for (const r of rows) {
          const m = mdPlanning.metrics[r.key];
          if (!m || m.mean <= 0) continue;
          const status =
            r.value <= 0
              ? "none"
              : r.value >= m.low && r.value <= m.high
              ? "ok"
              : r.value < m.low
              ? "low"
              : "high";
          planningMetrics.push({
            metric: r.key,
            label: r.label,
            mean: m.mean,
            low: m.low,
            high: m.high,
            sessionValue: r.value,
            status: status as "ok" | "low" | "high" | "none",
            decimals: r.decimals,
          });
        }
      }
      const today = new Date().toISOString().slice(0, 10);
      const safeName = (sessionName || t.sessionFallback).replace(/[^\p{L}\p{N}\-_ ]/gu, "").replace(/\s+/g, "_");
      const fname = `${today}_${mdDay || "session"}_${safeName}.pdf`;
      await downloadSessionPdf(
        {
          sessionName,
          mdDay,
          date: today,
          items: items.map((i) => ({ drill: i.drill, sets: i.sets })),
          totals: {
            duration_min: totals.duration_min,
            distance_m: totals.distance_m,
            player_load: totals.player_load,
            vel_b5: totals.vel_b5,
            vel_b6: totals.vel_b6,
            accel_b23: totals.accel_b23,
            decel_b23: totals.decel_b23,
            accel_total: totals.accel_total,
            decel_total: totals.decel_total,
          },
          avgPlPerMin:
            totals.duration_min > 0 && totals.player_load > 0
              ? totals.player_load / totals.duration_min
              : null,
          planningMetrics,
          mdSessionCount: mdPlanning?.sessionCount,
          mdPlayerCount: mdPlanning?.playerCount,
        },
        fname
      );
    } catch (e) {
      alert(t.pdfError + ": " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setDownloadingPdf(false);
    }
  }

  // The planned session in matches (roadmap item 2, 2026-12-18): each drill's measured % of match per minute × its
  // planned minutes of play. Same numbers as the drill intensity page; shown, never judged.
  const forecastItems = useMemo<ForecastItem[]>(() => items.map((it) => ({
    key: it.uid,
    name: it.drill.drill_name,
    minutes: (it.drill.duration_min ?? 0) * it.sets,
    measured: measured.get(String(it.drill.id))?.measured ?? null,
  })), [items, measured]);

  // ── Totals ──────────────────────────────────────────────────────────────────
  const totals = useMemo(() => {
    const t = {
      duration_min: 0,
      distance_m: 0,
      player_load: 0,
      hir_total: 0,
      accel_b23: 0,
      decel_b23: 0,
      accel_total: 0,
      decel_total: 0,
      vel_b5: 0,
      vel_b6: 0,
      hmld_m: 0,
      time_above_threshold_s: 0,
      metabolic_power_avg_num: 0, // weighted sum numerator (W/kg * duration)
      metabolic_power_avg_den: 0, // duration denominator for time-weighting
      metabolic_power_peak: 0,    // max peak across drills
      hasAny: false,
      hasMetabolic: false,
    };
    for (const it of items) {
      const d = it.drill;
      const mult = it.sets;
      if (d.duration_min != null) { t.duration_min += d.duration_min * mult; t.hasAny = true; }
      if (d.distance_m != null) { t.distance_m += d.distance_m * mult; t.hasAny = true; }
      if (d.player_load != null) { t.player_load += d.player_load * mult; t.hasAny = true; }
      if (d.hir_total != null) { t.hir_total += d.hir_total * mult; t.hasAny = true; }
      if (d.accel_b23 != null) { t.accel_b23 += d.accel_b23 * mult; t.hasAny = true; }
      if (d.decel_b23 != null) { t.decel_b23 += d.decel_b23 * mult; t.hasAny = true; }
      if (d.accel_total != null) { t.accel_total += d.accel_total * mult; t.hasAny = true; }
      if (d.decel_total != null) { t.decel_total += d.decel_total * mult; t.hasAny = true; }
      if (d.vel_b5 != null) { t.vel_b5 += d.vel_b5 * mult; t.hasAny = true; }
      if (d.vel_b6 != null) { t.vel_b6 += d.vel_b6 * mult; t.hasAny = true; }
      if (d.hmld_m != null) { t.hmld_m += d.hmld_m * mult; t.hasMetabolic = true; }
      if (d.time_above_threshold_s != null) { t.time_above_threshold_s += d.time_above_threshold_s * mult; t.hasMetabolic = true; }
      if (d.metabolic_power_avg != null && d.duration_min != null) {
        t.metabolic_power_avg_num += d.metabolic_power_avg * d.duration_min * mult;
        t.metabolic_power_avg_den += d.duration_min * mult;
        t.hasMetabolic = true;
      }
      if (d.metabolic_power_peak != null && d.metabolic_power_peak > t.metabolic_power_peak) {
        t.metabolic_power_peak = d.metabolic_power_peak;
        t.hasMetabolic = true;
      }
    }
    return t;
  }, [items]);

  const avgMetabolicPower = totals.metabolic_power_avg_den > 0
    ? totals.metabolic_power_avg_num / totals.metabolic_power_avg_den
    : null;

  const stimulusDist = useMemo(() => {
    return buildStimulusDistribution(
      items.map((it) => ({
        vel_b5: it.drill.vel_b5,
        vel_b6: it.drill.vel_b6,
        accel_b23: it.drill.accel_b23,
        decel_b23: it.drill.decel_b23,
        stimulus_type: it.drill.stimulus_type,
        sets: it.sets,
      }))
    );
  }, [items]);

  // ── Session-fit advisory inputs (periodization-model layer) ───────
  // Summarise the built session (dominant load type, % of a match, per-KPI totals) and the day's
  // target, so SessionFitAdvisory can check it against the team's chosen periodization model.
  // Descriptive — feeds an advisory banner only; never a colour, never a target engine.
  const sessionFitInputs = useMemo(() => {
    const drillsForFit: DrillForFit[] = items.map((it) => {
      const d = it.drill;
      // Use the SAME classifier as the on-screen "Stimulus distribution" strip
      // (classifyDrillStimulus), so the advisory and the strip can never disagree
      // (no "locomotive-dominant" banner over a "MIX 100%" bar). Null = no GPS
      // signal → unknown type (treated as estimated).
      const stimType = resolveDrillStimulus(d);
      return {
        id: String(d.id),
        name: d.drill_name ?? null,
        loadType: stimType ? stimulusToIntended(stimType) : null,
        category: d.category ?? null,
        // Estimated when the type did NOT come from GPS metrics (i.e. from the qualitative stimulus_type).
        metricsEstimated: classifyDrillStimulus(d.vel_b5, d.vel_b6, d.accel_b23, d.decel_b23) == null,
      };
    });
    // Dominant type, weighted by sets.
    const weighted: Array<{ loadType: IntendedType | null }> = [];
    for (const it of items) {
      const f = drillsForFit.find((x) => x.id === String(it.drill.id));
      for (let k = 0; k < Math.max(1, it.sets); k++) weighted.push({ loadType: f?.loadType ?? null });
    }
    const dominantType = aggregateSessionType(weighted);

    // Built session as % of a match — per-player session PlayerLoad vs the match reference PL.
    const matchRefPl = mdTarget?.targets.find((x) => x.kpi === "playerLoad")?.matchRef ?? null;
    const builtMatchPct = matchRefPl && matchRefPl > 0 && totals.player_load > 0
      ? (totals.player_load / matchRefPl) * 100 : null;

    const session: BuiltSessionSummary = {
      dominantType,
      loadAu: null, // the builder tracks PlayerLoad, not an sRPE AU
      matchPct: builtMatchPct,
      perKpi: totals.hasAny ? {
        player_load: totals.player_load,
        hsr: totals.vel_b5 + totals.vel_b6,
        accel_decel: totals.accel_b23 + totals.decel_b23,
      } : null,
      anyMetricsEstimated: drillsForFit.some((x) => x.metricsEstimated),
    };

    // Day target per-KPI (same keys) from the periodization targets, when present.
    const byKpi: Record<string, number> = {};
    for (const tg of mdTarget?.targets ?? []) {
      if (tg.target == null) continue;
      if (tg.kpi === "playerLoad") byKpi.player_load = tg.target;
      else if (tg.kpi === "hsr") byKpi.hsr = tg.target;
      else if (tg.kpi === "accel" || tg.kpi === "decel") byKpi.accel_decel = (byKpi.accel_decel ?? 0) + tg.target;
    }
    const dayTarget: DayLoadTarget | null = dayTargetFromPlanned(dayLoad, Object.keys(byKpi).length ? byKpi : null);

    return { session, dayTarget, drillsForFit };
  }, [items, totals, mdTarget, dayLoad]);

  // ── Team player constraints (drill-conflict warnings) ─────────────
  const [teamConstraints, setTeamConstraints] = useState<PlayerConstraintInput[]>([]);
  const [constraintsLoaded, setConstraintsLoaded] = useState(false);

  // ── Readiness overview for non-green players ─────────────────────
  type ReadinessOverviewPlayer = {
    athleteId: string;
    athleteName: string;
    state: "YELLOW" | "RED" | "GRAY";
    constraints: string[];
    loadAdjustment: number | null;
    coachSummary: string;
  };
  const [readinessOverviewPlayers, setReadinessOverviewPlayers] = useState<ReadinessOverviewPlayer[]>([]);

  // ── Injured / RTP players — excluded from the team pitch load, routed to rehab ──
  type InjuredPlayer = { athleteId: string; athleteName: string; status: string; bodyPart: string | null; eta: string | null };
  const [injuredPlayers, setInjuredPlayers] = useState<InjuredPlayer[]>([]);

  // ── Deficit-aware warm-up: per-player prehab correctives (reconciled ledger) ──
  const [warmupCorrectives, setWarmupCorrectives] = useState<PlayerCorrectives[]>([]);

  // ── Train-like-you-play gap-drill recommendations (per-player match-demand gaps) ──
  const [gapDrillPlayers, setGapDrillPlayers] = useState<PlayerGapRecs[]>([]);

  useEffect(() => {
    if (!teamId) return;
    let cancelled = false;
    (async () => {
      try {
        // 1. Try API first
        const token = await getAuthToken();
        let apiPlayers: Array<{
          athleteId: string;
          athleteName: string;
          state: string;
          constraints: string[];
          loadAdjustment: number | null;
          coachSummary?: string;
        }> | null = null;

        if (token) {
          try {
            const res = await fetch(`/api/team/decisions`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            const json = await res.json().catch(() => ({}));
            if (res.ok && json.players?.length > 0) {
              apiPlayers = json.players;
            }
          } catch { /* API unavailable, fall through */ }
        }

        // 2. Fallback: fetch directly from Supabase v_player_today_decision
        if (!apiPlayers && !cancelled) {
          const supabase = getSupabaseClient();
          let decisionRows: Record<string, unknown>[] | null = null;
          const { data: rows } = await supabase
            .from("v_player_today_decision")
            .select("player_id, team_id, effective_readiness, coach_training_action")
            .eq("team_id", teamId);
          if (rows && rows.length > 0) {
            decisionRows = rows as Record<string, unknown>[];
          }

          if (decisionRows && decisionRows.length > 0) {
            // Get player names
            const playerIds = decisionRows.map((r: Record<string, unknown>) => String(r.player_id));
            const { data: playerNames } = await supabase
              .from("players")
              .select("id, full_name")
              .in("id", playerIds);
            const nameMap = new Map((playerNames ?? []).map((p: Record<string, unknown>) => [String(p.id), String(p.full_name ?? "")]));

            apiPlayers = decisionRows.map((r: Record<string, unknown>) => {
              const readiness = String(r.effective_readiness ?? "GREEN");
              const action = String(r.coach_training_action ?? "");
              const state = readiness === "YELLOW" ? "YELLOW" : readiness === "RED" ? "RED" : readiness === "GRAY" ? "GRAY" : "GREEN";
              const constraints: string[] = [];
              if (state === "YELLOW") { constraints.push("limit_total_volume", "avoid_max_intensity"); }
              if (state === "RED") { constraints.push("recovery_only"); }
              if (state === "GRAY") { constraints.push("technique_only"); }
              return {
                athleteId: String(r.player_id),
                athleteName: nameMap.get(String(r.player_id)) ?? "?",
                state,
                constraints,
                loadAdjustment: action === "REDUCED" ? -0.15 : null,
                coachSummary: action === "REDUCED" ? "Reduced load" : "",
              };
            });
          }
        }

        if (cancelled || !apiPlayers) {
          if (!cancelled) setConstraintsLoaded(true);
          return;
        }

        // Injured / RTP players: excluded from the team pitch load and routed to
        // rehab (never prescribed a team session). Latest status per player from
        // player_injuries; the clinician/rehab owns their plan. Read-only.
        const injuredById = new Map<string, { status: string; bodyPart: string | null; eta: string | null }>();
        try {
          const sbInj = getSupabaseClient();
          const { data: injRows } = await sbInj
            .from("player_injuries")
            .select("player_id, status, body_part, estimated_return_date, updated_at")
            .eq("team_id", teamId)
            .order("updated_at", { ascending: false });
          const seen = new Set<string>();
          for (const r of (injRows ?? []) as Record<string, unknown>[]) {
            const pid = String(r.player_id ?? "");
            if (!pid || seen.has(pid)) continue; // desc order → first row is the latest
            seen.add(pid);
            const status = String(r.status ?? "").toLowerCase();
            if (status === "injured" || status === "rehabilitation" || status === "rtp_training") {
              injuredById.set(pid, {
                status,
                bodyPart: (r.body_part as string | null) ?? null,
                eta: (r.estimated_return_date as string | null) ?? null,
              });
            }
          }
        } catch { /* injuries optional — no exclusion if unreadable */ }

        // Names for injured players (they may have no decision row).
        const injuredIds = [...injuredById.keys()];
        const nameByApi = new Map(apiPlayers.map((p) => [p.athleteId, p.athleteName]));
        const injuredNeedingNames = injuredIds.filter((id) => !nameByApi.has(id));
        if (injuredNeedingNames.length > 0) {
          try {
            const sbN = getSupabaseClient();
            const { data: pn } = await sbN.from("players").select("id, full_name").in("id", injuredNeedingNames);
            for (const p of (pn ?? []) as Record<string, unknown>[]) nameByApi.set(String(p.id), String(p.full_name ?? "?"));
          } catch { /* names cosmetic */ }
        }
        const injuredList: InjuredPlayer[] = injuredIds.map((pid) => ({
          athleteId: pid,
          athleteName: nameByApi.get(pid) ?? "?",
          ...injuredById.get(pid)!,
        }));

        const constraints: PlayerConstraintInput[] = [];
        const overviewPlayers: ReadinessOverviewPlayer[] = [];
        for (const p of apiPlayers) {
          const state = p.state as "GREEN" | "YELLOW" | "RED" | "GRAY";

          // Injured players are excluded from the team session entirely.
          if (injuredById.has(p.athleteId)) continue;

          // Collect non-green players for readiness overview
          if (state === "YELLOW" || state === "RED" || state === "GRAY") {
            overviewPlayers.push({
              athleteId: p.athleteId,
              athleteName: p.athleteName,
              state,
              constraints: p.constraints ?? [],
              loadAdjustment: p.loadAdjustment ?? null,
              coachSummary: p.coachSummary ?? "",
            });
          }

          // Only include players with actual constraints (not all-green)
          if (
            state === "RED" ||
            state === "GRAY" ||
            (p.constraints && p.constraints.length > 0 && !p.constraints.every((c) => c === "no_change"))
          ) {
            constraints.push(
              playerDecisionToConstraintInput({
                athleteId: p.athleteId,
                athleteName: p.athleteName,
                state,
                constraints: p.constraints ?? [],
                loadAdjustment: p.loadAdjustment ?? null,
              })
            );
          }
        }
        if (!cancelled) {
          setTeamConstraints(constraints);
          setReadinessOverviewPlayers(overviewPlayers);
          setInjuredPlayers(injuredList);
          setConstraintsLoaded(true);
        }
      } catch {
        if (!cancelled) setConstraintsLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, [teamId]);

  // Deficit-aware warm-up: fetch each player's prehab correctives (reconciled
  // ledger, injured excluded server-side). Advisory; empty-safe when unscreened.
  useEffect(() => {
    if (!teamId) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getAuthToken();
        if (!token) return;
        const res = await fetch(`/api/coach/team/warmup-correctives`, { headers: { Authorization: `Bearer ${token}` } });
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.ok && Array.isArray(json.players)) setWarmupCorrectives(json.players as PlayerCorrectives[]);
        else setWarmupCorrectives([]);
      } catch {
        if (!cancelled) setWarmupCorrectives([]);
      }
    })();
    return () => { cancelled = true; };
  }, [teamId]);

  // The team's Mohr load factors (persisted per-team override, or the defaults) — drive
  // the category profile. Best-effort; the defaults render until (and if) the fetch lands.
  const [loadFactors, setLoadFactors] = useState<LoadFactors>(DEFAULT_LOAD_FACTORS);
  const [factorsCustom, setFactorsCustom] = useState(false);
  useEffect(() => {
    if (!teamId) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getAuthToken();
        if (!token || cancelled) return;
        const res = await fetch(`/api/coach/load-factors?team_id=${encodeURIComponent(teamId)}`, { headers: { Authorization: `Bearer ${token}` } });
        const json = await res.json().catch(() => ({}));
        if (cancelled || !res.ok || !json.ok) return;
        setLoadFactors(mergeLoadFactors(json.factors));
        setFactorsCustom(Boolean(json.custom));
      } catch { /* defaults stand */ }
    })();
    return () => { cancelled = true; };
  }, [teamId]);

  // Week plan → session setup (reads Week Setup: each day's recommended stimulus type +
  // drills). Advisory; clicking a day jumps the builder's MD-day picker to it.
  const [weekPlan, setWeekPlan] = useState<WeekPlanDay[]>([]);
  // Week rules (brief §5): the planned week's in-season check (never three training days in a row) + the coach's keep.
  const [weekRule, setWeekRule] = useState<{ check: ThreeInARowCheck; kept: WeekRuleKeep | null; weekStart: string } | null>(null);
  // Which week the strip shows: 0 = this week, +1 = next week, … so a coach can page
  // ahead and plan future sessions (the week-plan route already takes a ?date anchor).
  const [weekOffset, setWeekOffset] = useState(0);
  const autoSelectedTodayRef = useRef(false);
  // The loaded day's coaching idea (focus + planned load/duration + on-pitch example) from Week Setup.
  const [dayIdeaInfo, setDayIdeaInfo] = useState<DayIdea | null>(null);

  /** Load a week-plan day into the builder: set its MD day (target follows), pre-fill the
   * session name if empty, and remember which day is active for the strip highlight. */
  const loadWeekDay = useCallback((d: WeekPlanDay, drillsToAdd?: Drill[]) => {
    setSelectedWeekDate(d.date);
    setDayIdeaInfo(d.idea ?? null);
    setMdDay(d.mdDay ?? "");
    // A top-up / recovery day is NOT a single stimulus — leave focus empty so planSessionLoad uses the
    // MD-day default (MD+1 → mixed = both HSR + accel/decel). Otherwise carry the plan's stimulus.
    setMdFocus(d.recovery ? "" : (d.sessionType ?? ""));
    // Remember the planned stimulus (single-stimulus days only) for the strip comparison.
    setPlannedStimulus(d.recovery ? null : (d.sessionType ?? null));
    setTargetPL("");
    // Picking a day is an explicit "load this day" — refresh the title to that day's DATE + MD + label
    // (Top-up / Recovery for post-match days; the raw stimulus otherwise). Coach can edit it after.
    const dLabel = new Date(`${d.date}T00:00:00`).toLocaleDateString(lang === "IS" ? "is-IS" : "en-GB", { weekday: "short", day: "numeric", month: "short" });
    const stim = d.recovery ? (d.mdDay === "MD+1" ? (lang === "IS" ? "Áfylling" : "Top-up") : (lang === "IS" ? "Endurheimt" : "Recovery")) : (mdDayLabel(d.mdDay, lang !== "IS") ?? d.sessionType ?? "");
    setSessionName([dLabel, d.mdDay, stim].filter(Boolean).join(" · "));
    // Drop the chosen drills into the session (dedupe against what's already there so a repeat
    // "Use this day" click doesn't pile up). The coach still edits sets / order after.
    if (drillsToAdd && drillsToAdd.length) {
      setItems((prev) => {
        const have = new Set(prev.map((it) => it.drill.id));
        const add = drillsToAdd.filter((dr) => !have.has(dr.id)).map((dr) => ({
          uid: `${dr.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, drill: dr, sets: 1,
        }));
        return [...prev, ...add];
      });
    }
  }, [lang]);
  // A drill the week view suggested (roadmap item 3, 2026-12-18): /coach?tab=drills&day=YYYY-MM-DD&add=<drill id>&sets=N
  // opens that day with the drill and its sets in the session. Applied once; the coach edits and saves as usual.
  const suggestedRef = useRef(false);
  useEffect(() => {
    if (suggestedRef.current || !weekPlan.length || !drills.length || typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search);
    const day = q.get("day"), add = q.get("add"), sets = Math.max(1, Math.min(12, Number(q.get("sets")) || 1));
    if (!day || !add) return;
    suggestedRef.current = true;
    const d = weekPlan.find((x) => x.date === day);
    const drill = drills.find((x) => String(x.id) === add);
    // Applied once: take the suggestion out of the address so a later visit to the tab doesn't add it again.
    q.delete("day"); q.delete("add"); q.delete("sets");
    window.history.replaceState(null, "", `${window.location.pathname}${q.toString() ? `?${q}` : ""}`);
    if (!d || !drill) return;
    // After this render (the URL is read once the week and the library are in).
    queueMicrotask(() => {
      loadWeekDay(d, [drill]);
      setItems((prev) => prev.map((it) => (String(it.drill.id) === add ? { ...it, sets } : it)));
    });
  }, [weekPlan, drills, loadWeekDay]);

  useEffect(() => {
    if (!teamId) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getAuthToken();
        if (!token || cancelled) return;
        // Anchor the week-plan read on today + N weeks (any day in the target week works —
        // the route picks the week containing it), so the strip can page to future weeks.
        const anchor = new Date();
        anchor.setUTCDate(anchor.getUTCDate() + weekOffset * 7);
        const anchorIso = anchor.toISOString().slice(0, 10);
        const res = await fetch(`/api/coach/session-builder/week-plan?date=${anchorIso}`, { headers: { Authorization: `Bearer ${token}` } });
        const json = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && json.ok) {
          setWeekPlan((json.days ?? []) as WeekPlanDay[]);
          const wr = json.weekRule as { check?: ThreeInARowCheck; kept?: WeekRuleKeep | null } | null;
          const ws = String(json.weekStart ?? "").slice(0, 10);
          setWeekRule(wr?.check && !wr.check.ok ? { check: wr.check, kept: wr.kept ?? null, weekStart: ws } : null);
        }
      } catch { /* panel simply absent */ }
    })();
    return () => { cancelled = true; };
  }, [teamId, weekOffset]);

  // Keep the builder's MD day + stimulus BOUND to the week plan (Week Setup / Meso) for the
  // ACTIVE day, so the chips / target PL / team-history / advisory always read what the plan
  // says — never a stale persisted mdDay that disagrees with the day in the title (the bug
  // where the title said "MD-4 · locomotive" but the analysis ran on MD-3). The active day is
  // the explicitly-selected week day, or — self-heal after a reload — the day named in an
  // auto-generated title ("Wed 7 Oct · MD-4 · locomotive"). We re-derive ONLY the day-linked
  // fields; a coach-typed name, the target and the drills are left untouched. A manual MD-chip
  // pick detaches (selectedWeekDate null + non-" · " name) so it is intentionally not rebound.
  useEffect(() => {
    if (!weekPlan.length) return;
    const labelFor = (iso: string) =>
      new Date(`${iso}T00:00:00`).toLocaleDateString(lang === "IS" ? "is-IS" : "en-GB", { weekday: "short", day: "numeric", month: "short" });
    const active =
      (selectedWeekDate ? weekPlan.find((d) => d.date === selectedWeekDate) : undefined) ??
      (sessionName.includes(" · ") ? weekPlan.find((d) => sessionName.startsWith(labelFor(d.date))) : undefined);
    if (!active) return;
    const planMd = active.mdDay ?? "";
    const planFocus = active.recovery ? "" : (active.sessionType ?? "");
    const planStim = active.recovery ? null : (active.sessionType ?? null);
    // Functional guards so an already-aligned day doesn't re-set state (no render loop).
    setSelectedWeekDate((prev) => (prev === active.date ? prev : active.date));
    setMdDay((prev) => (prev === planMd ? prev : planMd));
    setMdFocus((prev) => (prev === planFocus ? prev : planFocus));
    setPlannedStimulus((prev) => (prev === planStim ? prev : planStim));
  }, [weekPlan, lang, selectedWeekDate, sessionName]);

  // Auto-SELECT today on open — but only on a TRAINING day, and only when the builder is empty
  // (no restored/in-progress same-day session). Loads today's day context (MD / stimulus / target
  // / name) AND its suggested drills from the week plan, exactly like clicking "Use this day". On an
  // OFF/match day it stays mark-only (the banner handles it) — never auto-loaded. One-shot per mount
  // (ref) so clearing the session doesn't immediately re-pull today.
  useEffect(() => {
    if (!hydrated || autoSelectedTodayRef.current || !weekPlan.length) return;
    if (selectedWeekDate || sessionName || items.length > 0 || mdDay) return; // respect any loaded work
    const todayIso = new Date().toISOString().slice(0, 10);
    const todayDay = weekPlan.find((d) => d.date === todayIso);
    if (!todayDay) return;
    autoSelectedTodayRef.current = true;
    const kind = (todayDay.dayType ?? "").toUpperCase();
    const trainable = kind !== "OFF" && kind !== "GAME" && (!!todayDay.sessionType || !!todayDay.recovery);
    if (trainable) loadWeekDay(todayDay, todayDay.drills); // context + today's suggested drills
  }, [hydrated, weekPlan, selectedWeekDate, sessionName, items.length, mdDay, loadWeekDay]);

  // Edit a suggested drill's PITCH SIZE inline: PATCH the drill, then update the panel in place so
  // the fit re-grades from the measured area (estimated → measured, hollow dot → solid). Ownership-
  // gated server-side (public / other coaches' drills are rejected — surfaced as an error).
  const savePitch = useCallback(async (drillId: string, dims: { field_length_m: number | null; field_width_m: number | null; total_players: number | null }): Promise<{ ok: boolean; error?: string }> => {
    const token = await getAuthToken();
    if (!token) return { ok: false, error: t.missingAuth };
    let json: { ok?: boolean; error?: string; error_en?: string; code?: string; drill?: Record<string, unknown> } = {};
    try {
      const res = await fetch(`/api/coach/drill-library/${drillId}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(dims),
      });
      json = await res.json().catch(() => ({}));
      // A drill that has been run keeps its pitch (needs_variant): the message says to save a new variant
      // in the Drill Library, so earlier measurements keep their definition.
      if (!res.ok || !json.ok) {
        const msg = (lang === "EN" && json.error_en) || json.error || t.fetchError;
        const hint = json.code === "needs_variant"
          ? (lang === "IS" ? " Opnaðu æfinguna í æfingasafninu og vistaðu hana sem nýtt afbrigði." : " Open the drill in the Drill Library and save it as a new variant.")
          : "";
        return { ok: false, error: msg + hint };
      }
    } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; }
    const u = json.drill ?? {};
    const area = (u.area_per_player_m2 as number | null) ?? null;
    setWeekPlan((prev) => prev.map((day) => ({
      ...day,
      drills: day.drills.map((dr) => {
        if (dr.id !== drillId) return dr;
        const graded = day.sessionType ? areaFitForDay(day.sessionType as DaySessionType, dr.category, area, (u.total_players as number | null) ?? null) : { fit: dr.areaFit, why: dr.areaWhy ?? { en: "", is: "" } };
        return {
          ...dr,
          field_length_m: (u.field_length_m as number | null) ?? null,
          field_width_m: (u.field_width_m as number | null) ?? null,
          total_players: (u.total_players as number | null) ?? null,
          area_per_player_m2: area,
          areaPerPlayerEff: area,
          areaEstimated: false,
          areaFit: graded.fit,
          areaWhy: graded.why,
        };
      }),
    })));
    // Reflect the new size on any copy already dropped into the current session too.
    setItems((prev) => prev.map((it) => it.drill.id === drillId
      ? { ...it, drill: { ...it.drill, field_length_m: (u.field_length_m as number | null) ?? null, field_width_m: (u.field_width_m as number | null) ?? null, total_players: (u.total_players as number | null) ?? null, area_per_player_m2: area } }
      : it));
    return { ok: true };
  }, [t.missingAuth, t.fetchError, lang]);

  // Train-like-you-play gap drills: per-player match-demand under-exposure → drill
  // recommendations. Advisory; injured excluded server-side; empty-safe.
  useEffect(() => {
    if (!teamId) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getAuthToken();
        if (!token) return;
        const res = await fetch(`/api/coach/team/gap-drills`, { headers: { Authorization: `Bearer ${token}` } });
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.ok && Array.isArray(json.players)) setGapDrillPlayers(json.players as PlayerGapRecs[]);
        else setGapDrillPlayers([]);
      } catch {
        if (!cancelled) setGapDrillPlayers([]);
      }
    })();
    return () => { cancelled = true; };
  }, [teamId]);

  // Match constraints against current session drills
  const drillConflictSummary: TeamBlockConflictSummary | null = useMemo(() => {
    if (!constraintsLoaded || teamConstraints.length === 0 || items.length === 0) return null;
    const drillItems: DrillSessionItem[] = items.map((it) => ({
      uid: it.uid,
      drill: it.drill,
      sets: it.sets,
    }));
    return matchTeamConstraintsToDrills(drillItems, teamConstraints);
  }, [constraintsLoaded, teamConstraints, items]);

  // Quick lookup: uid → BlockConflictResult
  const conflictByDrill = useMemo(() => {
    if (!drillConflictSummary) return new Map<string, BlockConflictResult>();
    const map = new Map<string, BlockConflictResult>();
    for (const b of drillConflictSummary.blocks) {
      map.set(b.blockId, b);
    }
    return map;
  }, [drillConflictSummary]);

  // For a conflicted high-load drill, suggest a lower-load SAME-CATEGORY swap from
  // the loaded catalog (Slice 2). Only for HSR/decel-driven conflicts — the axes a
  // readiness cap is about. Suggestion only; the coach swaps manually.
  const swapByDrill = useMemo(() => {
    const map = new Map<string, SwapSuggestion[]>();
    if (conflictByDrill.size === 0 || drills.length === 0) return map;
    const catalog = drills as unknown as Record<string, unknown>[];
    for (const it of items) {
      const conflict = conflictByDrill.get(it.uid);
      if (!conflict || conflict.conflicts.length === 0 || conflict.severity === "none") continue;
      const tags = (conflict.exposureTags ?? []) as string[];
      const drivingKpis: LoadKpi[] = [];
      if (tags.includes("MAX_SPEED")) drivingKpis.push("hsr", "sprint");
      if (tags.includes("HIGH_DECEL")) drivingKpis.push("decel");
      if (drivingKpis.length === 0) continue;
      const sugg = suggestLowerLoadSwap(it.drill as unknown as Record<string, unknown>, catalog, drivingKpis);
      if (sugg.length > 0) map.set(it.uid, sugg);
    }
    return map;
  }, [conflictByDrill, drills, items]);

  // Deficit-aware warm-up aggregation (team-common vs individual) + whether the
  // session already has a warm-up drill to host the prehab (fold-in vs add).
  const warmupAgg = useMemo(() => aggregateWarmupCorrectives(warmupCorrectives), [warmupCorrectives]);
  const hasWarmupDrill = useMemo(() => items.some((it) => it.drill.category === "warmup"), [items]);

  // Team-ranked gap drills + which are already in the session.
  const teamGapDrills = useMemo(() => aggregateGapDrills(gapDrillPlayers), [gapDrillPlayers]);
  const sessionDrillIds = useMemo(() => new Set(items.map((it) => String(it.drill.id))), [items]);

  const target = targetPL ? parseFloat(targetPL) : null;
  const plMetric = mdPlanning?.metrics.totalPlayerLoad ?? null;
  const plDelta = target != null ? totals.player_load - target : null;
  const plPct = target && target > 0 ? (totals.player_load / target) * 100 : null;

  // Use historical band when available, otherwise fall back to ±10% of target
  const bandLow = plMetric?.low ?? (target != null ? target * 0.9 : null);
  const bandHigh = plMetric?.high ?? (target != null ? target * 1.1 : null);
  const inBand =
    bandLow != null && bandHigh != null && totals.player_load > 0
      ? totals.player_load >= bandLow && totals.player_load <= bandHigh
      : null;
  const belowBand =
    bandLow != null && totals.player_load > 0 && totals.player_load < bandLow;
  const aboveBand =
    bandHigh != null && totals.player_load > bandHigh;
  const avgPlPerMin =
    totals.duration_min > 0 && totals.player_load > 0
      ? totals.player_load / totals.duration_min
      : null;

  return (
    <div className="space-y-4">
      {/* ═══ TODAY-IS-OFF/MATCH banner: read the plan for today; don't silently build a training
             day on a rest/match day. Informs (never blocks) + one-tap jump to a training day. ═══ */}
      {(() => {
        const todayIso = new Date().toISOString().slice(0, 10);
        const todayPlan = weekPlan.find((d) => d.date === todayIso);
        const kind = (todayPlan?.dayType ?? "").toUpperCase();
        if (kind !== "OFF" && kind !== "GAME") return null;
        const isIS = lang === "IS";
        const label = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(isIS ? "is-IS" : "en-GB", { weekday: "short", day: "numeric", month: "short" });
        const trainable = (d: WeekPlanDay) => { const t = (d.dayType ?? "").toUpperCase(); return t !== "OFF" && t !== "GAME" && (!!d.sessionType || !!d.recovery || !!d.mdDay); };
        const next = weekPlan.filter((d) => d.date > todayIso && trainable(d)).sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
        const prev = weekPlan.filter((d) => d.date < todayIso && trainable(d)).sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
        const stimWord = (d: WeekPlanDay) => (d.recovery ? (isIS ? "Endurheimt" : "Recovery") : (d.sessionType ?? ""));
        const btnLabel = (d: WeekPlanDay) => [label(d.date), d.mdDay, stimWord(d)].filter(Boolean).join(" · ");
        const head = kind === "GAME"
          ? (isIS ? `Í dag (${label(todayIso)}) er leikdagur — engin æfing áætluð.` : `Today (${label(todayIso)}) is a match day — no session planned.`)
          : (isIS ? `Í dag (${label(todayIso)}) er frídagur — engin æfing áætluð (hvíld / endurheimt).` : `Today (${label(todayIso)}) is an OFF day — no session planned (rest / regeneration).`);
        return (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm font-semibold text-slate-800">{head}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {isIS ? "Úr Vikuskipulagi. Þú getur samt skipulagt fram í tímann — veldu æfingadag:" : "From Week Setup. You can still plan ahead — pick a training day:"}
            </p>
            {(next || prev) && (
              <div className="mt-2 flex flex-wrap gap-2">
                {next && (
                  <button type="button" onClick={() => loadWeekDay(next, next.drills)}
                    className="rounded-md border border-[#2740e6] bg-white px-2.5 py-1 text-xs font-semibold text-[#2740e6] transition hover:bg-[#2740e6] hover:text-white">
                    {isIS ? "Næsti" : "Next"}: {btnLabel(next)}
                  </button>
                )}
                {prev && (
                  <button type="button" onClick={() => loadWeekDay(prev, prev.drills)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-800">
                    {isIS ? "Síðasti" : "Last"}: {btnLabel(prev)}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()}
      {/* ═══ WEEK DAY STRIP: browse any week's MD days (from Week Setup) — page ahead to
             plan future sessions. Shown whenever there's a plan OR the coach has paged away. ═══ */}
      {(weekPlan.length > 0 || weekOffset !== 0) && (
        <WeekDayStrip
          days={weekPlan}
          selectedDate={selectedWeekDate}
          activeMdDay={mdDay}
          onPick={loadWeekDay}
          lang={lang}
          weekOffset={weekOffset}
          onPrevWeek={() => setWeekOffset((o) => o - 1)}
          onNextWeek={() => setWeekOffset((o) => o + 1)}
          onThisWeek={() => setWeekOffset(0)}
        />
      )}
      {weekRule && (
        <div className="mt-2">
          <WeekRuleCard check={weekRule.check} kept={weekRule.kept} lang={lang === "IS" ? "IS" : "EN"} teamId={teamId} weekStart={weekRule.weekStart}
            canKeep={!!weekRule.weekStart} onKept={(k) => setWeekRule((w) => (w ? { ...w, kept: k } : w))}
            note={lang === "IS" ? "Vikunni er breytt í Vikuuppsetningu." : "Change the week in Week setup."} />
        </div>
      )}

      {/* ═══ One-sentence verdict + confidence (explainability-first) ═══ */}
      {(inBand != null || belowBand || aboveBand) && (() => {
        const isIS = lang === "IS";
        const pct = plPct != null ? Math.round(plPct) : null;
        const n = mdPlanning?.sessionCount ?? 0;
        const head = inBand
          ? (isIS ? `Æfingin er í bandi${pct != null ? ` — ${pct}% af dæmigerðu álagi` : ""}.` : `This session is in band${pct != null ? ` — ${pct}% of the typical load` : ""}.`)
          : aboveBand
          ? (isIS ? `Yfir dæmigerðu álagi${pct != null ? ` — ${pct}%` : ""}. Íhugaðu að taka úr blokk.` : `Above the typical load${pct != null ? ` — ${pct}%` : ""}. Consider trimming a block.`)
          : (isIS ? `Undir dæmigerðu álagi${pct != null ? ` — ${pct}%` : ""}. Bættu við blokk ef þú vilt meira.` : `Below the typical load${pct != null ? ` — ${pct}%` : ""}. Add a block if you want more.`);
        return (
          <div className={`rounded-xl border p-3 ${inBand ? "border-emerald-200 bg-emerald-50" : aboveBand ? "border-amber-200 bg-amber-50" : "border-sky-200 bg-sky-50"}`}>
            <p className="text-sm font-semibold leading-snug text-slate-800">{head}</p>
            {n > 0 && (
              <p className="mt-0.5 text-[10px] text-slate-500">
                {isIS ? "Traust" : "Confidence"}: {isIS ? `band byggt á ${n} ${n === 1 ? "lotu" : "lotum"}` : `band from ${n} past ${n === 1 ? "session" : "sessions"}`}{n < 4 ? (isIS ? " · lítið úrtak" : " · small sample") : ""} (Martín-García 2018).
              </p>
            )}
          </div>
        );
      })()}

      {/* ═══ Session-fit advisory: does it fit today's MD day, under the chosen model? ═══ */}
      {mdDay && items.length > 0 && (
        <SessionFitAdvisory
          teamId={teamId}
          mdDay={mdDay}
          plannedStimulus={plannedStimulus}
          lang={lang}
          session={sessionFitInputs.session}
          dayTarget={sessionFitInputs.dayTarget}
          drills={sessionFitInputs.drillsForFit}
          sessionDate={selectedWeekDate}
        />
      )}

      {/* ═══ Pitch check: a high-speed day needs a game big enough for it (Riboli 2020) ═══ */}
      {!isBasketball && items.length > 0 && (() => {
        const chk = pitchCheckForDay({
          sessionType: plannedStimulus,
          mdDay: mdDay || null,
          drills: items.map((i) => ({ name: i.drill.drill_name, category: i.drill.category, areaPerPlayer: i.drill.area_per_player_m2, format: i.drill.drill_format, isRunning: i.drill.category === "running" })),
        });
        if (!chk) return null;
        const isIS = lang === "IS";
        const box = chk.tone === "warn" ? "border-amber-200 bg-amber-50" : chk.tone === "ok" ? "border-emerald-200 bg-emerald-50" : "border-sky-200 bg-sky-50";
        return (
          <div className={`rounded-xl border p-3 ${box}`}>
            <p className="text-sm font-semibold leading-snug text-slate-800">{isIS ? chk.headline.is : chk.headline.en}</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-slate-700">
              {chk.facts.map((f, i) => <li key={i}>{isIS ? f.is : f.en}</li>)}
            </ul>
            <p className="mt-1 text-[10px] text-slate-500">{isIS ? "Völlur á leikmann (útileikmenn + hlutlausir)" : "Pitch per player (outfield + floaters)"} · {chk.cite}</p>
          </div>
        );
      })()}

      {/* ═══ TOP BAR: Session header + totals ═══ */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {/* Header row: name + MD-day + target + PDF */}
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white px-4 py-3">
          <input
            placeholder={t.sessionNamePlaceholder}
            value={sessionName}
            onChange={(e) => setSessionName(e.target.value)}
            className="min-w-[180px] flex-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium placeholder:text-slate-400 focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
          />
          {/* MD-day chips (manual pick → per-MD default type; clears a loaded day + its target).
              Basketball plays 1–2+ games a week, so the micro-cycle is short — the MD model drops
              the rarely-applicable MD-5 / MD-4 (5–6 clear days before a game) and runs MD-3 → MD+2. */}
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="MD day">
            {((isBasketball
              ? ["MD-3", "MD-2", "MD-1", "MD", "MD+1", "MD+2"]
              : ["MD-5", "MD-4", "MD-3", "MD-2", "MD-1", "MD", "MD+1", "MD+2"]) as readonly string[]).map((d) => {
              const on = mdDay === d;
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    // Manual MD pick DETACHES from a loaded week day → reset the day-linked state so
                    // the header/name/advisory never show a stale day (e.g. "Wed · MD-4" while the
                    // picker evaluates MD-3). Keep a coach-typed custom name; only replace an
                    // auto-generated one ("Wed 7 Oct · MD-4 · locomotive" contains " · ").
                    setMdDay(on ? "" : d);
                    setMdFocus(""); // manual MD pick → per-MD default type (not a loaded day's stimulus)
                    setPlannedStimulus(null); // no planned-vs-actual claim without a loaded day
                    setSelectedWeekDate(null);
                    setTargetPL("");
                    setSessionName((prev) => (prev.includes(" · ") ? (on ? "" : d) : prev));
                  }}
                  className={`rounded-md border px-2 py-1 text-xs font-semibold transition ${
                    on ? "border-[#2740e6] bg-[#2740e6] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-800"
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{isBasketball ? (lang === "IS" ? "Markmið álag" : "Target load") : "Target PL"}</label>
            <input
              type="number"
              placeholder="–"
              value={targetPL}
              onChange={(e) => setTargetPL(e.target.value)}
              className="w-20 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm tabular-nums"
            />
          </div>
          <div className="ml-auto flex items-center gap-2">
            {items.length > 0 && (
              <>
                {sentToPlayersFlash && (
                  <span className="text-[11px] font-semibold text-[#1c7a4a]">{sentToPlayersFlash}</span>
                )}
                {/* Inline team-split summary — how the squad is divided for the send. */}
                {sendGroups.length > 0 && (
                  <span className="hidden items-center gap-1 text-[11px] font-medium text-slate-500 sm:inline-flex" title={sendGroups.map((g) => `${g.name}: ${g.player_ids.length}`).join(" · ")}>
                    {lang === "IS" ? `${sendGroups.length} lið` : `${sendGroups.length} teams`}
                  </span>
                )}
                <button
                  onClick={() => setPublishOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#2740e6] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#1f34c0]"
                  title={lang === "IS" ? "Skipta í lið og senda æfinguna í app leikmanna" : "Split into teams and send the session to the player app"}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                    <line x1="22" y1="2" x2="11" y2="13" />
                    <polygon points="22 2 15 22 11 13 2 9 22 2" />
                  </svg>
                  {lang === "IS" ? "Skipta í lið & senda" : "Split & send"}
                  <span className="rounded bg-white/20 px-1 text-[10px] font-bold tabular-nums">{sendRecipientCount}</span>
                </button>
                <button
                  onClick={handleSaveSession}
                  disabled={savingSession}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold shadow-sm disabled:opacity-50 ${
                    savedFlash
                      ? "bg-emerald-600 text-white"
                      : "bg-blue-600 text-white hover:bg-blue-700"
                  }`}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                    <polyline points="17 21 17 13 7 13 7 21" />
                    <polyline points="7 3 7 8 15 8" />
                  </svg>
                  {savingSession ? t.saving : savedFlash ? t.saved : t.save}
                </button>
                <button
                  onClick={handleDownloadPdf}
                  disabled={downloadingPdf}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-slate-700 disabled:opacity-50"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  {downloadingPdf ? t.creating : "PDF"}
                </button>
                <button
                  onClick={clearSession}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-red-300 hover:text-red-600"
                >
                  {t.clear}
                </button>
              </>
            )}
          </div>
        </div>

        {publishOpen && (
          <SessionPublishDialog
            teamId={teamId}
            roster={sendRoster}
            rosterLoading={sendRosterLoading}
            groups={sendGroups}
            setGroups={setSendGroups}
            session={{
              session_name: sessionName,
              md_day: mdDay,
              target_pl: targetPL ? parseFloat(targetPL) : null,
              items: items.map((i) => ({ drill_id: i.drill.id, drill_name: i.drill.drill_name, sets: i.sets })),
              totals: {
                duration_min: totals.duration_min,
                distance_m: totals.distance_m,
                player_load: totals.player_load,
                vel_b5: totals.vel_b5,
                vel_b6: totals.vel_b6,
                accel_b23: totals.accel_b23,
                decel_b23: totals.decel_b23,
                accel_total: totals.accel_total,
                decel_total: totals.decel_total,
              },
              duration_min: totals.duration_min,
            }}
            onClose={() => setPublishOpen(false)}
            onPublished={({ recipientCount, teamCount }) => {
              const teamsTxt = teamCount > 0 ? (lang === "IS" ? ` í ${teamCount} liðum` : ` in ${teamCount} teams`) : "";
              setSentToPlayersFlash(
                lang === "IS"
                  ? `Sent til ${recipientCount} leikmanna${teamsTxt} ✓`
                  : `Sent to ${recipientCount} players${teamsTxt} ✓`
              );
              setTimeout(() => setSentToPlayersFlash(null), 4000);
            }}
          />
        )}

        {/* MD history status line */}
        {mdDay && (
          <div className="border-b border-slate-100 bg-slate-50/50 px-4 py-1.5 text-[11px]">
            {mdLoading && <span className="text-slate-500">{t.fetchingHistory}</span>}
            {!mdLoading && mdPlanning && (
              <span className="text-slate-600">
                <span className="font-semibold text-slate-800">{t.teamHistory} {mdDay}:</span> {mdPlanning.sessionCount} {t.sessions} · {mdPlanning.playerCount} {t.players} · {t.band} {bandLow?.toFixed(0)}–{bandHigh?.toFixed(0)} PL
              </span>
            )}
            {!mdLoading && !mdPlanning && (
              <span className="text-slate-500">{t.noHistoryData} {mdDay}.</span>
            )}
          </div>
        )}

        {/* Totals strip — only show when there are drills in the session
            (avoids zero-filled visual noise on first paint) */}
        {items.length > 0 && (
          <div className={`grid grid-cols-2 divide-x divide-slate-100 ${isBasketball ? "sm:grid-cols-3" : "sm:grid-cols-4 lg:grid-cols-8"}`}>
            <TotalCell label={isBasketball ? (lang === "IS" ? "Álag" : "Load") : "Player Load"} value={n(totals.player_load, 0)} accent="blue" emphasis />
            <TotalCell label="Duration" value={n(totals.duration_min, 0)} suffix={t.min} emphasis />
            <TotalCell label={t.plPerMin} value={avgPlPerMin != null ? avgPlPerMin.toFixed(2) : "–"} />
            {/* GPS / football-only load tiles — hidden for indoor basketball. */}
            {!isBasketball && (
              <>
                <TotalCell label="Distance" value={n(totals.distance_m, 0)} suffix="m" />
                <TotalCell label="Vel B5" value={n(totals.vel_b5, 0)} suffix="m" />
                <TotalCell label="Vel B6" value={n(totals.vel_b6, 0)} suffix="m" />
                <TotalCell label="Accel B2-3" value={n(totals.accel_b23, 0)} />
                <TotalCell label="Decel B2-3" value={n(totals.decel_b23, 0)} />
              </>
            )}
          </div>
        )}

        {/* Metabolic totals strip (only when any drill has MetPwr data) — GPS/football only */}
        {!isBasketball && totals.hasMetabolic && (
          <div className="grid grid-cols-2 divide-x divide-slate-100 border-t border-slate-100 bg-indigo-50/30 sm:grid-cols-4">
            <TotalCell
              label="HMLD (>25.5 W/kg)"
              value={n(totals.hmld_m, 0)}
              suffix="m"
              accent="blue"
            />
            <TotalCell
              label="Time > HML"
              value={n(totals.time_above_threshold_s, 0)}
              suffix="s"
            />
            <TotalCell
              label="Avg MetPwr"
              value={avgMetabolicPower != null ? avgMetabolicPower.toFixed(1) : "–"}
              suffix="W/kg"
            />
            <TotalCell
              label="Peak MetPwr"
              value={totals.metabolic_power_peak > 0 ? totals.metabolic_power_peak.toFixed(1) : "–"}
              suffix="W/kg"
            />
          </div>
        )}

        {/* PL band bar */}
        {target != null && totals.player_load > 0 && (
          <div className="border-t border-slate-100 bg-slate-50/40 px-4 py-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-600">
                {mdPlanning
                  ? `${t.plVsHistory} ${mdDay} ${t.history}`
                  : (isBasketball ? (lang === "IS" ? "Álag vs markmið" : "Load vs target") : `Player Load vs target`)}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  inBand
                    ? "bg-emerald-100 text-emerald-800"
                    : belowBand
                    ? "bg-orange-100 text-orange-800"
                    : "bg-red-100 text-red-800"
                }`}
              >
                {plPct!.toFixed(0)}% · {plDelta! >= 0 ? "+" : ""}{plDelta!.toFixed(0)}
                {inBand && ` · ${t.inBand}`}
                {belowBand && ` · ${t.low}`}
                {aboveBand && " · spike"}
              </span>
            </div>
            {bandLow != null && bandHigh != null ? (
              <BandBar
                value={totals.player_load}
                low={bandLow}
                high={bandHigh}
                mean={mdPlanning?.metrics.totalPlayerLoad?.mean ?? target}
              />
            ) : (
              <div className="h-2 overflow-hidden rounded bg-slate-200">
                <div
                  className="h-full bg-blue-500 transition-all"
                  style={{ width: `${Math.min(150, Math.max(0, plPct!))}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Stimulus distribution bar */}
        {stimulusDist.total > 0 && (stimulusDist.total - stimulusDist.unclassified) > 0 && (
          <div className="border-t border-slate-100 bg-slate-50/40 px-4 py-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-600">{t.stimulusDistribution}</span>
              <span className="text-[10px] text-slate-500">
                {stimulusDist.unclassified > 0 && `${stimulusDist.unclassified} ${t.noData}`}
              </span>
            </div>
            {(() => {
              const classified = stimulusDist.total - stimulusDist.unclassified;
              if (classified <= 0) return null;
              const parts: Array<{ type: "mechanical" | "locomotive" | "mixed" | "technical"; count: number; label: string }> = [
                { type: "mechanical", count: stimulusDist.mechanical, label: "MECH" },
                { type: "locomotive", count: stimulusDist.locomotive, label: "LOC" },
                { type: "mixed", count: stimulusDist.mixed, label: "MIX" },
                { type: "technical", count: stimulusDist.technical, label: "TECH" },
              ];
              return (
                <>
                  <div className="flex h-2 overflow-hidden rounded bg-slate-200">
                    {parts.map((p) => {
                      if (p.count === 0) return null;
                      const pct = (p.count / classified) * 100;
                      const c = stimulusColorClasses(p.type);
                      return (
                        <div
                          key={p.type}
                          className={`${c.dot} transition-all`}
                          style={{ width: `${pct}%` }}
                          title={`${p.label}: ${p.count}/${classified} (${Math.round(pct)}%)`}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px]">
                    {parts.map((p) => {
                      if (p.count === 0) return null;
                      const pct = Math.round((p.count / classified) * 100);
                      const c = stimulusColorClasses(p.type);
                      return (
                        <span key={p.type} className="inline-flex items-center gap-1 text-slate-600">
                          <span className={`inline-block h-2 w-2 rounded-sm ${c.dot}`} />
                          {p.label} {pct}%
                        </span>
                      );
                    })}
                  </div>
                  {/* Planned (coach's Week Setup stimulus for this day) vs the actual drill mix. */}
                  {plannedStimulus && (() => {
                    const SL: Record<StimulusType, string> = lang === "IS"
                      ? { mechanical: "Mekanískt", locomotive: "Hlaup", mixed: "Blandað", technical: "Tæknilegt" }
                      : { mechanical: "Mechanical", locomotive: "Locomotive", mixed: "Mixed", technical: "Technical" };
                    const top = [...parts].sort((a, b) => b.count - a.count)[0];
                    const domPct = top ? Math.round((top.count / classified) * 100) : 0;
                    const plannedCount = parts.find((p) => p.type === plannedStimulus)?.count ?? 0;
                    const plannedPct = Math.round((plannedCount / classified) * 100);
                    // Aligned when the plan is a majority, the plan is "mixed" (permissive), or the
                    // dominant actual stimulus IS the planned one.
                    const aligned = plannedStimulus === "mixed" || plannedPct >= 50 || (top && top.type === plannedStimulus);
                    return (
                      <div className={`mt-1.5 text-[10.5px] font-medium ${aligned ? "text-emerald-700" : "text-amber-700"}`}>
                        {aligned
                          ? (lang === "IS"
                              ? `✓ Fylgir planinu (${SL[plannedStimulus]})`
                              : `✓ Matches the plan (${SL[plannedStimulus]})`)
                          : (lang === "IS"
                              ? `⚠ Planað ${SL[plannedStimulus]} — en æfingin er ${top ? SL[top.type] : "—"}-þung (${domPct}%)`
                              : `⚠ Planned ${SL[plannedStimulus]} — but the session is ${top ? SL[top.type] : "—"}-dominant (${domPct}%)`)}
                      </div>
                    );
                  })()}
                </>
              );
            })()}
          </div>
        )}
      </div>

      {/* ═══ ANALYSIS (folded) — metrics vs history · load balance · MD target · readiness · warm-up · gap drills ═══ */}
      {items.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-sm font-semibold text-slate-900">{lang === "IS" ? "Greining" : "Analysis"}</span>
              <span className="ml-2 text-[11px] text-slate-400">{lang === "IS" ? "mælingar vs saga · álagsjafnvægi · MD-markmið · readiness · upphitun · gap-drillur" : "metrics vs history · load balance · MD target · readiness · warm-up · gap drills"}</span>
            </div>
            <button onClick={() => setShowAnalysis((v) => !v)} className="shrink-0 text-[13px] font-semibold text-[#2740e6] hover:underline">
              {showAnalysis ? (lang === "IS" ? "Fela smáatriði" : "Hide details") : (lang === "IS" ? "Sýna smáatriði" : "Show details")}
            </button>
          </div>
        </div>
      )}

      {showAnalysis && (
      <>
      {/* ═══ METRIC COMPARISON (full-width, collapsible feel) ═══ */}
      {mdPlanning && totals.hasAny && (
        <MetricComparison
          mdDay={mdDay}
          planning={mdPlanning.metrics}
          totals={totals}
          lang={lang}
        />
      )}

      {/* ═══ LOAD BALANCE: four energy-system category profile (Mohr) ═══ */}
      {totals.hasAny && (
        <>
          <CategoryProfilePanel items={items} lang={lang} factors={loadFactors} />
          {teamId && (
            <LoadFactorEditor
              teamId={teamId}
              lang={lang}
              factors={loadFactors}
              custom={factorsCustom}
              onSaved={(f, custom) => { setLoadFactors(f); setFactorsCustom(custom); }}
            />
          )}
        </>
      )}

      {/* ═══ TRAIN-LIKE-YOU-PLAY: planned load vs the periodization MD target ═══ */}
      {mdTarget && totals.hasAny && (
        <MdTargetComparison
          items={items}
          targets={mdTarget.targets}
          matchPct={mdTarget.matchPct}
          mdLabel={mdTarget.mdLabel ?? mdDay}
          lang={lang}
        />
      )}

      {/* ═══ READINESS OVERVIEW: non-green players + injured (on rehab) ═══ */}
      {constraintsLoaded && (readinessOverviewPlayers.length > 0 || injuredPlayers.length > 0) && (
        <ReadinessOverviewPanel
          players={readinessOverviewPlayers}
          injured={injuredPlayers}
          sessionDurationMin={totals.duration_min}
          lang={lang}
        />
      )}

      {/* ═══ DEFICIT-AWARE WARM-UP: individualised prehab from the ledger ═══ */}
      {(warmupAgg.teamCommon.length > 0 || warmupAgg.individual.length > 0) && (
        <WarmupCorrectivePanel agg={warmupAgg} hasWarmupDrill={hasWarmupDrill} lang={lang} />
      )}

      {/* ═══ WEEK PLAN → SESSIONS: read Week Setup, recommend each day's type + drills ═══ */}
      {weekPlan.some((d) => d.sessionType) && (
        <WeekPlanPanel days={weekPlan} onUseDay={loadWeekDay} onSavePitch={savePitch} selectedDate={selectedWeekDate} onShowAll={() => setSelectedWeekDate(null)} lang={lang} />
      )}

      {/* ═══ TRAIN-LIKE-YOU-PLAY: gap-drill recommendations (GPS match-demand — football only) ═══ */}
      {!isBasketball && teamGapDrills.length > 0 && (
        <GapDrillPanel drills={teamGapDrills} inSession={sessionDrillIds} lang={lang} />
      )}
      </>
      )}

      {/* ═══ DRILL IDEAS: by playing style + worst-case scenario (per player) — GPS/football only ═══ */}
      {!isBasketball && <DrillRecommenderPanel teamId={teamId} mdDay={mdDay || null} />}
      {/* Basketball: library drill ideas by category (indoor, no GPS) in place of the above. */}
      {isBasketball && (
        <BasketballDrillIdeas
          drills={drills}
          onAdd={addDrill}
          inSessionIds={sessionDrillIds}
          lang={lang === "IS" ? "IS" : "EN"}
          catLabels={catLabels}
          mdFocus={mdFocus || null}
        />
      )}

      {/* ═══ MAIN 2-col: drill picker + selected drills ═══ */}
      <div className="space-y-4">
        {/* DRILL PICKER — opens in a modal so the session stays the whole page */}
        {pickerOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4" onClick={() => setPickerOpen(false)}>
            <div className="my-6 w-full max-w-3xl rounded-2xl bg-white p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">{lang === "IS" ? "Bæta við drillum" : "Add drills"}</h3>
                <button type="button" onClick={() => setPickerOpen(false)} className="rounded-lg bg-[#2740e6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e34c0]">{lang === "IS" ? "Loka" : "Done"}{items.length ? ` · ${items.length}` : ""}</button>
              </div>
              <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm">
            <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                onClick={() => setSource("mine")}
                className={`rounded px-3 py-1 font-medium transition ${
                  source === "mine"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {t.myLibrary}
              </button>
              <button
                onClick={() => setSource("team")}
                className={`rounded px-3 py-1 font-medium transition ${
                  source === "team"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                General
              </button>
            </div>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value as Category | "all")}
              className="rounded-md border border-slate-200 px-2 py-1 text-xs"
            >
              <option value="all">{t.allCategories}</option>
              {sportCategories.map((c) => (
                <option key={c} value={c}>
                  {catLabels[c]}
                </option>
              ))}
            </select>
            <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[10px]">
              {([
                { value: "all", label: lang === "IS" ? "Allt" : "All", color: "" },
                { value: "locomotive", label: "LOC", color: "text-sky-700" },
                { value: "mechanical", label: "MECH", color: "text-orange-700" },
                { value: "mixed", label: "MIX", color: "text-violet-700" },
                { value: "technical", label: "TECH", color: "text-emerald-700" },
              ] as const).map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setFilterStimulus(opt.value)}
                  className={`rounded px-2 py-0.5 font-semibold transition ${
                    filterStimulus === opt.value
                      ? `bg-white shadow-sm ${opt.color || "text-slate-900"}`
                      : "text-slate-400 hover:text-slate-600"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <input
              placeholder={t.search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-w-[160px] flex-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs"
            />
            <span className="ml-auto text-[11px] text-slate-400">
              {orderedDrills.length} {orderedDrills.length === 1 ? t.drillSingular : t.drillPlural}
            </span>
          </div>

          {dayIdeaInfo && (dayIdeaInfo.load || dayIdeaInfo.pitch.length > 0) && (
            <div className="space-y-1 rounded-lg border border-[#ece9df] bg-[#fbfaf6] px-3 py-2 text-[11px] text-slate-600">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">{lang === "IS" ? "Dagsáætlun (Vikuuppsetning)" : "Day plan (Week Setup)"}</span>
                {dayIdeaInfo.load && (
                  <>
                    <span className="rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white" style={{ background: LOAD_BAND_META[dayIdeaInfo.load.band].color }} title={lang === "IS" ? "Áætlað álag (lágt / miðlungs / hátt)" : "Planned load (low / moderate / high)"}>{lang === "IS" ? LOAD_BAND_META[dayIdeaInfo.load.band].label.is : LOAD_BAND_META[dayIdeaInfo.load.band].label.en}</span>
                    <span className="tabular-nums text-slate-500" title={lang === "IS" ? "Áætluð lengd æfingar" : "Estimated session duration"}>~{dayIdeaInfo.load.durationMin} {lang === "IS" ? "mín" : "min"}</span>
                    <span className="tabular-nums text-slate-400" title={lang === "IS" ? "Áætlað álag — sRPE (ákefð × mín)" : "Planned load — sRPE (RPE × min)"}>{dayIdeaInfo.load.sessionLoad} AU</span>
                  </>
                )}
              </div>
              <div>{lang === "IS" ? dayIdeaInfo.focus.is : dayIdeaInfo.focus.en}</div>
              {dayIdeaInfo.pitch.map((p, pi) => (
                <div key={pi} title={p.cite ? `${lang === "IS" ? p.area.is : p.area.en} — ${p.cite}` : undefined}>⚽ <span className="font-medium text-slate-800">{lang === "IS" ? p.form.is : p.form.en}</span> · {lang === "IS" ? p.bout.is : p.bout.en}</div>
              ))}
            </div>
          )}

          {mdFitActive && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-[#2740e6]/20 bg-[#2740e6]/5 px-3 py-2 text-[11px] text-slate-600">
              <span>
                <span className="font-semibold text-slate-800">{mdDay} · {t.bestToday}: </span>
                {mdDay === "MD-2"
                  ? (lang === "IS" ? "hraði — stuttir sprettir / hámarkshraði, lágt magn — kjörið." : "speed — short sprints / max-velocity, low volume — ideal.")
                  : mdDay === "MD-1"
                    ? (lang === "IS" ? "virkjun — stutt, létt, fastir leikþættir (engin þreyta) — kjörið." : "activation — short, light, set pieces (no fatigue) — ideal.")
                    : dayLoad.loadType === "mechanical"
                      ? (lang === "IS" ? "vélrænar drillur (kraftur / accel-decel, lítil svæði) — kjörnar." : "mechanical drills (force / accel-decel, small-sided) — ideal.")
                      : dayLoad.loadType === "locomotive"
                        ? (lang === "IS" ? "hlaupadrillur (háhraðahlaup, stór svæði) — kjörnar." : "locomotive drills (high-speed running, large pitch) — ideal.")
                        : (lang === "IS" ? "blandað — flestar álagsgerðir henta." : "mixed — most load types fit.")}
              </span>
              <span className="whitespace-nowrap">
                <span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: "#1c7a4a" }} />{t.fitIdeal}
                <span className="ml-2 mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: "#de9328" }} />{t.fitOk}
                <span className="ml-2 mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: "#a83e28" }} />{t.fitOff}
              </span>
              <button
                type="button"
                onClick={() => setIdealOnly((v) => !v)}
                aria-pressed={idealOnly}
                className={`ml-auto rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition ${idealOnly ? "border-[#1c7a4a] bg-[#1c7a4a] text-white" : "border-slate-300 text-slate-600 hover:bg-white"}`}
              >
                {idealOnly ? (lang === "IS" ? "✓ Aðeins kjörnar" : "✓ Only ideal") : (lang === "IS" ? "Sýna aðeins kjörnar" : "Show only ideal")}
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-300 bg-red-50 p-2 text-sm text-red-700">
              {error}
            </div>
          )}
          {loading && <div className="text-sm text-slate-500">{t.loading}</div>}

          {!loading && (
            // Compact, scrollable list (dropdown-style) so a long library never runs down the page.
            // Each row: fit dot · name · category/stimulus/PL meta · add. Click a row for the detail card.
            <div className="flex max-h-[52vh] flex-col gap-0.5 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1">
              {orderedDrills.map((d) => {
                const stim = classifyDrillStimulus(d.vel_b5, d.vel_b6, d.accel_b23, d.decel_b23);
                const stimTag = stim ? (stim.type === "locomotive" ? "LOC" : stim.type === "mechanical" ? "MECH" : stim.type === "mixed" ? "MIX" : "TECH") : null;
                const fit = drillFitById.get(String(d.id));
                const fitColor = fit ? (fit.fit === "ideal" ? "#1c7a4a" : fit.fit === "ok" ? "#de9328" : "#a83e28") : null;
                const meta = [catLabels[d.category], stimTag, d.player_load != null ? `PL ${n(d.player_load, 0)}` : null, d.drill_format].filter(Boolean).join(" · ");
                return (
                  <div
                    key={d.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setDetailDrill(d)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetailDrill(d); } }}
                    className="group flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left transition hover:bg-slate-50"
                  >
                    {fitColor
                      ? <span title={fit!.reason[lang === "IS" ? "is" : "en"]} className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: fitColor }} />
                      : <span className="h-2 w-2 shrink-0" />}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-semibold text-slate-900" title={d.drill_name}>{d.drill_name}</div>
                      <div className="truncate text-[10px] text-slate-400">{meta}</div>
                      {measured.has(String(d.id)) ? <div className="truncate"><MeasuredIntensityLine d={measured.get(String(d.id))} is={lang === "IS"} compact link={false} /></div> : null}
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); addDrill(d); }}
                      title={t.addToSession}
                      className="shrink-0 rounded-full bg-slate-100 p-1 text-slate-400 transition hover:bg-blue-600 hover:text-white"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                    </button>
                  </div>
                );
              })}
              {orderedDrills.length === 0 && (
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                  {idealOnly && filteredDrills.length > 0
                    ? (lang === "IS" ? "Engin drilla er kjörin fyrir þennan dag — slökktu á síunni eða bættu við drillum með réttri vallarstærð/álagi." : "No drills are ideal for this day — turn the filter off, or add drills with the right pitch/load.")
                    : t.noDrills}
                </div>
              )}
            </div>
          )}
              </div>
            </div>
          </div>
        )}

        {/* SESSION — the whole page; add drills via the modal above */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#2740e6]/40 bg-[#2740e6]/5 px-3 py-2.5 text-sm font-semibold text-[#2740e6] transition hover:bg-[#2740e6]/10"
          >
            <span className="text-lg leading-none">+</span>
            {lang === "IS" ? "Bæta við drillum úr safni" : "Add drills from the library"}
          </button>
          {/* Drill-constraint conflict summary banner */}
          {drillConflictSummary && drillConflictSummary.totalConflicts > 0 && (
            <DrillConflictSummaryBanner summary={drillConflictSummary} lang={lang} />
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                {t.session} · {items.length} {items.length === 1 ? t.drillSingular : t.drillPlural}
              </div>
              {totals.duration_min > 0 && (
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold tabular-nums text-blue-800">
                  {n(totals.duration_min, 0)} {t.min}
                </span>
              )}
            </div>
          {items.length === 0 ? (
            <div className="p-5">
              <div className="mb-3 text-center">
                <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </div>
                <div className="text-sm font-semibold text-slate-900">{t.emptyTitle}</div>
              </div>
              <ol className="mx-auto max-w-md space-y-2 text-[12.5px] text-slate-600">
                <li className="flex gap-2">
                  <span aria-hidden className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[9px] font-bold text-slate-700">1</span>
                  <span>{t.emptyStep1.replace(/^1\.\s*/, "")}</span>
                </li>
                <li className="flex gap-2">
                  <span aria-hidden className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[9px] font-bold text-slate-700">2</span>
                  <span>{t.emptyStep2.replace(/^2\.\s*/, "")}</span>
                </li>
                <li className="flex gap-2">
                  <span aria-hidden className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[9px] font-bold text-slate-700">3</span>
                  <span>{t.emptyStep3.replace(/^3\.\s*/, "")}</span>
                </li>
              </ol>

              {/* Quick-start templates: one click sets MD day + session name + stimulus filter.
                  Coach still picks the actual drills, but MD-history loads target PL automatically. */}
              <div className="mx-auto mt-4 max-w-md">
                <div className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  {t.quickStart}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {([
                    { md: "MD-1", name: t.tplMD1Name, desc: t.tplMD1Desc, stimulus: "technical" as const, accent: "sky" },
                    { md: "MD-3", name: t.tplMD3Name, desc: t.tplMD3Desc, stimulus: "mechanical" as const, accent: "orange" },
                    { md: "MD+1", name: t.tplMDplus1Name, desc: t.tplMDplus1Desc, stimulus: "locomotive" as const, accent: "emerald" },
                  ]).map((tpl) => (
                    <button
                      key={tpl.md}
                      type="button"
                      onClick={() => {
                        setSessionName(tpl.name);
                        setMdDay(tpl.md);
                        setFilterStimulus(tpl.stimulus);
                        setTargetPL(""); // Let MD-history auto-populate
                      }}
                      className={`group flex flex-col rounded-lg border bg-white p-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-md ${
                        tpl.accent === "sky"
                          ? "border-sky-200 hover:border-sky-400"
                          : tpl.accent === "orange"
                          ? "border-orange-200 hover:border-orange-400"
                          : "border-emerald-200 hover:border-emerald-400"
                      }`}
                    >
                      <div className={`mb-1 text-[11px] font-bold uppercase tracking-wider ${
                        tpl.accent === "sky" ? "text-sky-700"
                          : tpl.accent === "orange" ? "text-orange-700"
                          : "text-emerald-700"
                      }`}>
                        {tpl.md}
                      </div>
                      <div className="mb-1 text-[12px] font-semibold leading-tight text-slate-900">
                        {tpl.name.replace(/^MD[+-]?\d?\s*·\s*/, "")}
                      </div>
                      <div className="text-[10.5px] leading-snug text-slate-500">
                        {tpl.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mx-auto mt-4 max-w-md rounded-md border border-amber-200 bg-amber-50/60 px-3 py-2 text-[11.5px] text-amber-900">
                {t.emptyTip}
              </div>
            </div>
          ) : (
            <ul className="divide-y">
              {items.map((it, idx) => {
                const d = it.drill;
                const pl = (d.player_load ?? 0) * it.sets;
                const dur = (d.duration_min ?? 0) * it.sets;
                const stim = classifyDrillStimulus(d.vel_b5, d.vel_b6, d.accel_b23, d.decel_b23);
                const stimTag = stim ? (stim.type === "locomotive" ? "LOC" : stim.type === "mechanical" ? "MECH" : stim.type === "mixed" ? "MIX" : "TECH") : null;
                const stimCls = stim ? stimulusColorClasses(stim.type) : null;
                return (
                  <li
                    key={it.uid}
                    draggable
                    onDragStart={() => { dragItemRef.current = it.uid; }}
                    onDragEnd={() => { dragItemRef.current = null; setDragOverUid(null); }}
                    onDragOver={(e) => { e.preventDefault(); setDragOverUid(it.uid); }}
                    onDrop={(e) => { e.preventDefault(); handleDrop(it.uid); }}
                    className={`flex flex-wrap items-start gap-2 p-2.5 transition-colors ${
                      dragOverUid === it.uid && dragItemRef.current !== it.uid
                        ? "bg-blue-50 border-t-2 border-blue-400"
                        : (() => {
                            const c = conflictByDrill.get(it.uid);
                            if (c?.severity === "danger") return "bg-red-50/40";
                            if (c?.severity === "warning") return "bg-amber-50/30";
                            return "";
                          })()
                    }`}
                  >
                    <div className="flex flex-col items-center gap-0.5 pt-0.5 cursor-grab active:cursor-grabbing">
                      <button
                        onClick={() => moveItem(it.uid, -1)}
                        disabled={idx === 0}
                        className="rounded px-1 text-[10px] text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                        title={t.up}
                      >
                        ▲
                      </button>
                      <span className="text-[10px] font-semibold text-slate-500">{idx + 1}</span>
                      <button
                        onClick={() => moveItem(it.uid, 1)}
                        disabled={idx === items.length - 1}
                        className="rounded px-1 text-[10px] text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                        title={t.down}
                      >
                        ▼
                      </button>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {stimTag && stimCls && (
                          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${stimCls.bg} ${stimCls.text}`}>{stimTag}</span>
                        )}
                        <span className="truncate text-sm font-medium text-slate-900">{d.drill_name}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {catLabels[d.category]}
                        {d.drill_format ? ` · ${d.drill_format}` : ""}
                        {d.reps ? ` · ${d.reps}` : ""}
                      </div>
                      {measured.has(String(d.id)) ? (
                        <div className="mt-1"><MeasuredIntensityLine d={measured.get(String(d.id))} is={lang === "IS"} minutes={dur > 0 ? dur : null} compact /></div>
                      ) : null}
                      {(() => {
                        const fi = forecastItems.find((x) => x.key === it.uid);
                        return fi?.measured ? <div className="mt-0.5"><ForecastRowLine item={forecastItem(fi)} is={lang === "IS"} /></div> : null;
                      })()}
                      <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-600">
                        <span>PL <span className="font-semibold tabular-nums text-slate-900">{n(pl, 0)}</span></span>
                        <span>Min <span className="font-semibold tabular-nums text-slate-900">{n(dur, 0)}</span></span>
                        <div className="ml-auto flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50">
                          <button
                            onClick={() => decrementSets(it.uid)}
                            className="rounded-l-md px-2 py-1 text-sm font-bold text-slate-600 hover:bg-slate-200"
                            title={it.sets > 1 ? t.reduceSets : t.remove}
                          >
                            −
                          </button>
                          <span className="min-w-[28px] text-center text-xs font-semibold tabular-nums text-slate-900">
                            {it.sets}×
                          </span>
                          <button
                            onClick={() => incrementSets(it.uid)}
                            className="rounded-r-md px-2 py-1 text-sm font-bold text-slate-600 hover:bg-slate-200"
                            title={t.increaseSets}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => removeItem(it.uid)}
                      className="shrink-0 rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                      title={t.removeDrill}
                    >
                      ✕
                    </button>
                    {/* Per-drill constraint conflict badge */}
                    {(() => {
                      const conflict = conflictByDrill.get(it.uid);
                      if (!conflict || conflict.conflicts.length === 0) return null;
                      return <DrillConflictBadge result={conflict} swaps={swapByDrill.get(it.uid)} lang={lang} />;
                    })()}
                  </li>
                );
              })}
            </ul>
          )}
          {items.length > 0 ? <SessionForecastCard items={forecastItems} sessionDate={selectedWeekDate} is={lang === "IS"} /> : null}
          </div>
        </div>
      </div>

      {/* Drill detail modal */}
      {detailDrill && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setDetailDrill(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-slate-600">
                  {catLabels[detailDrill.category]}
                </span>
                <h3 className="mt-1 text-lg font-bold text-slate-900">{detailDrill.drill_name}</h3>
                {detailDrill.drill_format && (
                  <p className="text-sm text-slate-500">{detailDrill.drill_format}</p>
                )}
              </div>
              <button
                onClick={() => setDetailDrill(null)}
                className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                title={t.close}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {(() => {
              const est = estimateSsgIntensity(detailDrill.total_players, detailDrill.area_per_player_m2);
              if (!est) return null;
              const c = bandColorClasses(est.band);
              return (
                <div className={`mb-3 rounded-lg border p-3 ${c.bg} ${c.border}`} title={est.description}>
                  <div className={`text-sm font-semibold ${c.text}`}>
                    {t.estimatedLoad}: ~{est.estHrMaxPct}% HRmax · {est.label}
                  </div>
                  <div className="mt-0.5 text-xs text-gray-700">
                    {t.bestFor}: <strong>{est.suitableMdDays.join(", ")}</strong>
                  </div>
                  <div className="mt-1 text-[10px] leading-snug text-gray-500">
                    {t.basedOn}
                  </div>
                </div>
              );
            })()}

            {(() => {
              const s = classifyDrillStimulus(detailDrill.vel_b5, detailDrill.vel_b6, detailDrill.accel_b23, detailDrill.decel_b23);
              if (!s) return null;
              const c = stimulusColorClasses(s.type);
              return (
                <div className={`mb-3 rounded-lg border p-3 ${c.bg} ${c.border}`}>
                  <div className={`text-sm font-semibold ${c.text}`}>
                    Stimulus: {s.label}
                  </div>
                  <div className="mt-0.5 text-xs text-gray-700">
                    HSR <strong>{s.hsrM} m</strong> · Acc+Dec B2-3 <strong>{s.accDec}</strong> · {s.suitableMdDays.join(", ")}
                  </div>
                </div>
              );
            })()}

            {(() => {
              const rec = getFormatRecommendation(detailDrill.total_players, detailDrill.area_per_player_m2);
              if (!rec || !rec.format) return null;
              const c = formatGoalColorClasses(rec.goal);
              const boutWarn = checkBoutDuration(detailDrill.total_players, detailDrill.duration_min);
              return (
                <div className={`mb-4 rounded-lg border p-3 ${c.bg} ${c.border}`}>
                  <div className={`text-sm font-semibold ${c.text}`}>
                    {rec.format} — {rec.goalLabel}
                  </div>
                  {rec.positionSummary && (
                    <div className="mt-0.5 text-xs text-gray-700">
                      {rec.positionSummary}
                    </div>
                  )}
                  {rec.boutGuidance && (
                    <div className="mt-1 text-[11px] leading-snug text-gray-600">
                      {rec.boutGuidance}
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
                </div>
              );
            })()}

            <div className="space-y-4">
              <DetailSection title={t.pitchPlayers}>
                <DetailKV label={t.pitch} value={
                  detailDrill.field_length_m && detailDrill.field_width_m
                    ? `${n(detailDrill.field_length_m, 0)} × ${n(detailDrill.field_width_m, 0)} m`
                    : "–"
                } />
                <DetailKV label={t.playersLabel} value={detailDrill.total_players ?? "–"} />
                <DetailKV label={t.sqmPerPlayer} value={n(detailDrill.area_per_player_m2, 0)} />
                {detailDrill.reps && <DetailKV label="Reps" value={detailDrill.reps} />}
              </DetailSection>

              <DetailSection title={t.timeDist}>
                <DetailKV label="Duration" value={detailDrill.duration_min != null ? `${n(detailDrill.duration_min, 1)} ${t.min}` : "–"} />
                <DetailKV label="Distance" value={detailDrill.distance_m != null ? `${n(detailDrill.distance_m, 0)} m` : "–"} />
              </DetailSection>

              <DetailSection title={t.loadGps}>
                <DetailKV label="Player Load" value={n(detailDrill.player_load, 1)} />
                <DetailKV label="PL / mín" value={n(detailDrill.player_load_per_min, 2)} />
                <DetailKV label="Vel B5 (>19.8 km/h)" value={detailDrill.vel_b5 != null ? `${n(detailDrill.vel_b5, 0)} m` : "–"} />
                <DetailKV label="Vel B6 (>25.2 km/h)" value={detailDrill.vel_b6 != null ? `${n(detailDrill.vel_b6, 0)} m` : "–"} />
                <DetailKV label="Accel B2–3" value={n(detailDrill.accel_b23, 0)} />
                <DetailKV label="Decel B2–3" value={n(detailDrill.decel_b23, 0)} />
                {measured.has(String(detailDrill.id)) ? (
                  <div className="pt-1.5"><MeasuredIntensityLine d={measured.get(String(detailDrill.id))} is={lang === "IS"} minutes={detailDrill.duration_min} /></div>
                ) : null}
              </DetailSection>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setDetailDrill(null)}
                className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t.close}
              </button>
              <button
                onClick={() => { const d = detailDrill; setDetailDrill(null); addDrill(d); }}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                {t.addToSession}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">{title}</div>
      <div className="divide-y divide-slate-100 rounded-md border border-slate-200 bg-slate-50/40">
        {children}
      </div>
    </div>
  );
}

function DetailKV({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-3 py-1.5 text-sm">
      <span className="text-slate-600">{label}</span>
      <span className="font-semibold tabular-nums text-slate-900">{value}</span>
    </div>
  );
}

type PlanningMetric = {
  metric: string;
  mean: number;
  stdDev: number;
  low: number;
  high: number;
  min: number;
  max: number;
  sampleSize: number;
  unit: string;
};

type Totals = {
  duration_min: number;
  distance_m: number;
  player_load: number;
  hir_total: number;
  accel_b23: number;
  decel_b23: number;
  accel_total: number;
  decel_total: number;
  vel_b5: number;
  vel_b6: number;
  hmld_m: number;
  time_above_threshold_s: number;
  metabolic_power_avg_num: number;
  metabolic_power_avg_den: number;
  metabolic_power_peak: number;
  hasAny: boolean;
  hasMetabolic: boolean;
};

function MetricComparison({
  mdDay,
  planning,
  totals,
  lang,
}: {
  mdDay: string;
  planning: Record<string, PlanningMetric>;
  totals: Totals;
  lang: Lang;
}) {
  const mt = SB_COPY[lang];
  // Map MD metric keys → session total values (and special rules)
  const avgPlPerMin =
    totals.duration_min > 0 && totals.player_load > 0
      ? totals.player_load / totals.duration_min
      : 0;

  const rows: Array<{
    key: string;
    label: string;
    value: number;
    decimals: number;
    isAverage?: boolean;
  }> = [
    { key: "totalPlayerLoad", label: "Player Load", value: totals.player_load, decimals: 0 },
    { key: "duration", label: mt.durationMin, value: totals.duration_min, decimals: 0 },
    { key: "totalDistance", label: "Distance (m)", value: totals.distance_m, decimals: 0 },
    {
      key: "playerLoadPerMinute",
      label: mt.plPerMin,
      value: avgPlPerMin,
      decimals: 2,
      isAverage: true,
    },
    { key: "velocityBand5", label: "Vel Band 5 (m)", value: totals.vel_b5, decimals: 0 },
    { key: "velocityBand6", label: "Vel Band 6 (m)", value: totals.vel_b6, decimals: 0 },
    { key: "accelB23", label: "Accel B2-3", value: totals.accel_b23, decimals: 0 },
    { key: "decelB23", label: "Decel B2-3", value: totals.decel_b23, decimals: 0 },
  ];

  let hits = 0;
  const available = rows.filter((r) => planning[r.key] && planning[r.key].mean > 0);
  for (const r of available) {
    const m = planning[r.key];
    if (r.value >= m.low && r.value <= m.high) hits++;
  }
  const withValue = available.filter((r) => r.value > 0);

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b px-3 py-2">
        <div className="text-sm font-semibold">
          {mt.metricsVsHistory} {mdDay} {mt.history}
        </div>
        <div className="text-xs text-slate-500">
          {hits}/{available.length}{" "}
          <span className="text-slate-400">{mt.inBand}</span>
        </div>
      </div>
      <div className="divide-y divide-slate-100">
        {available.map((r) => {
          const m = planning[r.key];
          const hasValue = r.value > 0;
          const inBand = hasValue && r.value >= m.low && r.value <= m.high;
          const below = hasValue && r.value < m.low;
          const above = hasValue && r.value > m.high;
          const status = !hasValue ? "none" : inBand ? "ok" : below ? "low" : "high";
          const icon =
            status === "ok" ? "✓" : status === "high" ? "⚠" : status === "low" ? "↓" : "–";
          const color =
            status === "ok"
              ? "text-emerald-700"
              : status === "high"
              ? "text-red-700"
              : status === "low"
              ? "text-orange-700"
              : "text-slate-400";
          const bg =
            status === "ok"
              ? "bg-emerald-50"
              : status === "high"
              ? "bg-red-50"
              : status === "low"
              ? "bg-orange-50"
              : "bg-slate-50";
          return (
            <div key={r.key} className={`px-3 py-1.5 ${bg}`}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className={`font-semibold ${color}`}>{icon}</span>
                  <span className="text-slate-700">{r.label}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className={`font-semibold ${color}`}>
                    {hasValue ? r.value.toFixed(r.decimals) : "–"}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {r.isAverage ? "avg" : (lang === "EN" ? "hist" : "saga")}:{" "}
                    {m.low.toFixed(r.decimals)}–{m.high.toFixed(r.decimals)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {withValue.length > 0 && (
        <div className="border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600">
          {hits === available.length ? (
            <span className="text-emerald-700">
              ✓ {mt.allInBand} {mdDay}
            </span>
          ) : (
            <>
              <span className="text-slate-500">{mt.missing}: </span>
              <span>
                {available
                  .filter((r) => {
                    const m = planning[r.key];
                    const hasValue = r.value > 0;
                    return !hasValue || r.value < m.low || r.value > m.high;
                  })
                  .map((r) => r.label)
                  .join(", ")}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// Short KPI labels for the train-like-you-play target panel (metric names are
// largely language-neutral; the surrounding chrome is localized via SB_COPY).
const MD_TARGET_KPI_LABEL: Partial<Record<LoadKpi, string>> = {
  totalDistance: "Distance (m)",
  playerLoad: "Player Load",
  hsr: "HSR / Vel B5 (m)",
  sprint: "Sprint / Vel B6 (m)",
  accel: "Accel B2-3",
  decel: "Decel B2-3",
  ima: "IMA high-int (m)",
  imaCod: "Change of direction",
  jumps: "Jumps",
};

/**
 * Four-category energy-system load balance (Mohr multiplying-factor model).
 *
 * Beside the single predicted PlayerLoad, this shows how the planned session's load
 * splits across aerobic / high-speed / speed / muscular systems — the balance a fitness
 * coach plans against ("speed-heavy — add aerobic volume if this is MD-4"). Each planned
 * drill's drill_library band means are scaled by its sets and mapped through the tested
 * profileFromDrillLoadRow adapter (mss=null at team level → speed needs per-player MSS).
 * Descriptive, low-confidence, coach-owned — never the readiness colour or load target.
 */
const CAT_COLORS: Record<LoadCategory, string> = {
  aerobic: "#1c7a4a",   // green — aerobic volume
  anaerobic: "#de9328", // amber — high-speed running
  speed: "#a83e28",     // red — max-speed efforts
  muscular: "#2740e6",  // cobalt — mechanical/joint stress
};

function CategoryProfilePanel({ items, lang, factors }: { items: SessionItem[]; lang: Lang; factors: LoadFactors }) {
  const mt = SB_COPY[lang];
  const num = (v: number | null | undefined): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const session = useMemo(() => {
    const profiles: DrillLoadProfile[] = items.map((it) => {
      const d = it.drill;
      const s = it.sets > 0 ? it.sets : 1;
      return profileFromDrillLoadRow(
        {
          duration_min: num(d.duration_min) * s,
          distance_m: num(d.distance_m) * s,
          hir_total: num(d.hir_total) * s,
          vel_b5: num(d.vel_b5) * s,
          vel_b6: num(d.vel_b6) * s,
          max_velocity: null, // no per-player MSS at team level → speed axis stays 0 here
          accel_b23: num(d.accel_b23) * s,
          decel_b23: num(d.decel_b23) * s,
          accel_total: num(d.accel_total) * s,
          decel_total: num(d.decel_total) * s,
        },
        null,
        factors,
      );
    });
    return sessionLoadProfile(profiles);
  }, [items, factors]);

  const { byCategory, total, dominant } = session;
  const cats: Array<{ key: LoadCategory; label: string }> = [
    { key: "aerobic", label: mt.catAerobic },
    { key: "anaerobic", label: mt.catAnaerobic },
    { key: "speed", label: mt.catSpeed },
    { key: "muscular", label: mt.catMuscular },
  ];
  const max = Math.max(1, ...cats.map((c) => byCategory[c.key]));
  const pct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b px-3 py-2">
        <div className="text-sm font-semibold">
          {mt.catTitle}
          <span className="ml-1.5 text-[10px] font-normal text-slate-400">· {mt.catSub}</span>
        </div>
        <div className="text-[11px] font-semibold" style={{ color: CAT_COLORS[dominant] }}>
          {cats.find((c) => c.key === dominant)?.label}
        </div>
      </div>
      <div className="space-y-2 px-3 py-2.5">
        {cats.map((c) => {
          const v = byCategory[c.key];
          return (
            <div key={c.key} className="flex items-center gap-2 text-xs">
              <div className="w-20 shrink-0 text-slate-600">{c.label}</div>
              <div className="relative h-3 flex-1 overflow-hidden rounded bg-slate-100">
                <div
                  className="absolute inset-y-0 left-0 rounded"
                  style={{ width: `${Math.round((v / max) * 100)}%`, backgroundColor: CAT_COLORS[c.key], opacity: v > 0 ? 1 : 0 }}
                />
              </div>
              <div className="w-16 shrink-0 text-right tabular-nums text-slate-500">
                {v > 0 ? `${v} · ${pct(v)}%` : "–"}
              </div>
            </div>
          );
        })}
      </div>
      <div className="space-y-1 border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-[10px] leading-snug text-slate-500">
        <div>{mt.catNoSpeed}</div>
        <div>{mt.catAerobicProxy}</div>
        <div>{mt.catHeuristic}</div>
      </div>
    </div>
  );
}

/**
 * Week day strip — navigate the week's MD days at the top of Build Session. Seeded from the
 * Week Setup plan: one chip per day (date + MD label + recommended stimulus colour). Clicking a
 * training day loads it into the builder (MD day → target follows, name pre-fills). Match / off
 * days show but are not selectable. Makes the single-session builder week-aware.
 */
function WeekDayStrip({
  days, selectedDate, activeMdDay, onPick, lang,
  weekOffset, onPrevWeek, onNextWeek, onThisWeek,
}: {
  days: WeekPlanDay[];
  selectedDate: string | null;
  activeMdDay: string;
  onPick: (d: WeekPlanDay) => void;
  lang: Lang;
  weekOffset: number;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onThisWeek: () => void;
}) {
  const mt = SB_COPY[lang];
  const en = lang !== "IS";
  const todayIso = new Date().toISOString().slice(0, 10);
  // Week label: relative word + date range. Range comes from the loaded days when present,
  // else the Mon–Sun of the anchored week so an empty future week still reads correctly.
  const fmt = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(en ? "en-GB" : "is-IS", { day: "numeric", month: "short" });
  const rangeLabel = (() => {
    if (days.length) { const ds = days.map((d) => d.date).sort(); return `${fmt(ds[0])} – ${fmt(ds[ds.length - 1])}`; }
    const a = new Date(); a.setUTCHours(0, 0, 0, 0); a.setUTCDate(a.getUTCDate() + weekOffset * 7);
    const dow = (a.getUTCDay() + 6) % 7; const mon = new Date(a); mon.setUTCDate(a.getUTCDate() - dow);
    const sun = new Date(mon); sun.setUTCDate(mon.getUTCDate() + 6);
    return `${fmt(mon.toISOString().slice(0, 10))} – ${fmt(sun.toISOString().slice(0, 10))}`;
  })();
  const relWord = weekOffset === 0 ? (en ? "This week" : "Þessi vika")
    : weekOffset === 1 ? (en ? "Next week" : "Næsta vika")
    : weekOffset === -1 ? (en ? "Last week" : "Síðasta vika")
    : weekOffset > 0 ? (en ? `In ${weekOffset} weeks` : `Eftir ${weekOffset} vikur`)
    : (en ? `${-weekOffset} weeks ago` : `Fyrir ${-weekOffset} vikum`);
  const navBtn = "flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-500 transition hover:border-slate-300 hover:text-slate-800";
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
      <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{mt.weekPlanTitle}</span>
        <div className="flex items-center gap-1.5">
          {weekOffset !== 0 && (
            <button type="button" onClick={onThisWeek} className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-[#2740e6] transition hover:bg-[#2740e6]/10">
              {en ? "This week" : "Þessi vika"}
            </button>
          )}
          <button type="button" onClick={onPrevWeek} aria-label={en ? "Previous week" : "Fyrri vika"} className={navBtn}>←</button>
          <span className="min-w-[128px] text-center text-[11px] font-semibold text-slate-700" title={rangeLabel}>
            {relWord} <span className="font-normal text-slate-400">· {rangeLabel}</span>
          </span>
          <button type="button" onClick={onNextWeek} aria-label={en ? "Next week" : "Næsta vika"} className={navBtn}>→</button>
        </div>
      </div>
      {days.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-[12px] text-slate-500">
          {en ? "No plan for this week — set the MD days in Week Setup." : "Engin áætlun fyrir þessa viku — stilltu MD-dagana í Vikuskipulagi."}
        </div>
      ) : (
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {days.map((d) => {
          const sc = d.sessionType ? stimulusColorClasses(d.sessionType) : null;
          const selectable = !!d.sessionType;
          // Match day = the week's anchor (day_type GAME, or the bare "MD" tag). It is not a buildable
          // session, but it must stand out far more than a training day — it's what the week is built around.
          const isGame = (d.dayType ?? "").toUpperCase() === "GAME" || (d.mdDay ?? "").toUpperCase() === "MD";
          const active = selectedDate ? d.date === selectedDate : (!!activeMdDay && d.mdDay === activeMdDay);
          const isToday = d.date === todayIso;
          const dow = new Date(`${d.date}T00:00:00`).toLocaleDateString(en ? "en-GB" : "is-IS", { weekday: "short" });
          const dm = new Date(`${d.date}T00:00:00`).toLocaleDateString(en ? "en-GB" : "is-IS", { day: "numeric", month: "numeric" });
          const borderCls = active
            ? "border-[#2740e6] ring-1 ring-[#2740e6]"
            : isGame
              ? "border-2 border-[#2740e6]"
              : isToday
                ? "border-slate-300 ring-1 ring-slate-200"
                : "border-slate-200";
          const bgCls = isGame
            ? "bg-[#2740e6]/10"
            : selectable
              ? "bg-white hover:border-slate-300"
              : `bg-slate-50 ${isToday ? "opacity-80" : "opacity-60"}`;
          return (
            <button
              key={d.date}
              type="button"
              disabled={!selectable}
              onClick={() => selectable && onPick(d)}
              title={d.note[en ? "en" : "is"]}
              // Today is always MARKED (a persistent cue, independent of what's loaded) — a soft slate
              // ring + a "Today" pill, distinct from the blue "selected/loaded" ring. Marking never
              // loads the day. Match day gets a bold cobalt card so it anchors the week visually.
              className={`${isGame ? "min-w-[104px]" : "min-w-[92px]"} shrink-0 rounded-lg border px-2 py-1.5 text-left transition ${borderCls} ${bgCls}`}
            >
              <div className="flex items-baseline justify-between gap-1">
                <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                  {dow}
                  {isToday && <span className="rounded bg-[#2740e6]/10 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wide text-[#2740e6]">{en ? "Today" : "Í dag"}</span>}
                </span>
                <span className="text-[9px] text-slate-400">{dm}</span>
              </div>
              <div className={isGame ? "text-base font-extrabold text-[#2740e6]" : "text-[11px] font-semibold text-slate-800"}>{d.mdDay ?? "—"}</div>
              {isGame ? (
                <span className="mt-0.5 inline-block rounded bg-[#2740e6] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">{en ? "Match day" : "Leikdagur"}</span>
              ) : sc ? (
                <span className={`mt-0.5 inline-block rounded px-1 py-0.5 text-[9px] font-semibold ${d.recovery ? RECOVERY_CHIP : `${sc.bg} ${sc.text}`}`}>{sessionChipLabel(d, en)}</span>
              ) : (
                <span className="mt-0.5 inline-block text-[9px] text-slate-400">{en ? "no session" : "engin æfing"}</span>
              )}
            </button>
          );
        })}
      </div>
      )}
    </div>
  );
}

/**
 * Week plan → sessions (Periodization/Week Setup ↔ build session). Reads the week's plan and,
 * per training day, shows the recommended stimulus type (mechanical/locomotive/mixed/technical)
 * + a few library drills that express it. Advisory — clicking a day jumps the MD-day picker to
 * it; the coach still builds each session. Descriptive — never the readiness colour.
 */
const AREA_FIT_DOT: Record<AreaFit, string> = { ideal: "bg-[#1c7a4a]", ok: "bg-[#de9328]", off: "bg-slate-300", unknown: "bg-slate-200" };
// Post-match recovery days read "Top-up" (MD+1) / "Recovery" (MD+2) — never the raw stimulus word.
const RECOVERY_CHIP = "bg-[#7a5cc4]/15 text-[#7a5cc4]";
// The coach-facing label for a day's session chip/title — MD-day rules read as their intent
// (Top-up / Recovery / Speed / Activation), not the raw stimulus word.
const mdDayLabel = (mdDay: string | null, en: boolean): string | null => {
  if (mdDay === "MD-2") return en ? "Speed" : "Hraði";
  if (mdDay === "MD-1") return en ? "Activation" : "Virkjun";
  return null;
};
// The chip shows the PITCH STIMULUS consistently across the week (mechanical/locomotive/
// mixed/technical) — the coach's explicit Week Setup axis — with the MD tier shown above it.
// Falls back to the MD intent label (Speed/Activation) only when no stimulus is resolved.
const sessionChipLabel = (d: WeekPlanDay, en: boolean): string =>
  d.recovery ? (d.mdDay === "MD+1" ? (en ? "Top-up" : "Áfylling") : (en ? "Recovery" : "Endurheimt"))
    : (d.sessionType ?? mdDayLabel(d.mdDay, en) ?? "");
/** Compact pitch descriptor for a suggested drill: "30×20 m · 100 m²/p · 4v4" (only the parts present).
 * When no pitch is recorded, shows the per-format ESTIMATE as "~135 m²/p (est.)" so it's never read
 * as measured. A measured area always wins. */
function pitchLabel(d: WeekPlanDrill, en: boolean): string {
  const parts: string[] = [];
  if (d.field_length_m != null && d.field_width_m != null) parts.push(`${Math.round(d.field_length_m)}×${Math.round(d.field_width_m)} m`);
  if (d.area_per_player_m2 != null) parts.push(`${Math.round(d.area_per_player_m2)} m²/${en ? "p" : "leikm"}`);
  else if (d.areaEstimated && d.areaPerPlayerEff != null) parts.push(`~${Math.round(d.areaPerPlayerEff)} m²/${en ? "p" : "leikm"} (${en ? "est." : "áætl."})`);
  if (d.total_players != null && d.total_players >= 2) { const t = Math.round(d.total_players / 2); parts.push(`${t}v${t}`); }
  return parts.join(" · ");
}

function WeekPlanPanel({ days, onUseDay, onSavePitch, selectedDate, onShowAll, lang }: { days: WeekPlanDay[]; onUseDay: (d: WeekPlanDay, drills: Drill[]) => void; onSavePitch: (drillId: string, dims: { field_length_m: number | null; field_width_m: number | null; total_players: number | null }) => Promise<{ ok: boolean; error?: string }>; selectedDate: string | null; onShowAll: () => void; lang: Lang }) {
  const mt = SB_COPY[lang];
  const en = lang !== "IS";
  const allSessions = days.filter((d) => d.sessionType);
  // When a day is picked (in the strip / via Use this day) show ONLY that day; otherwise the week.
  const forDay = selectedDate ? allSessions.filter((d) => d.date === selectedDate) : [];
  const sessions = forDay.length ? forDay : allSessions;
  const filtered = forDay.length > 0 && allSessions.length > 1;
  // Which suggested drills are ticked per day — default: everything the picker returned.
  const [selected, setSelected] = useState<Record<string, Set<string>>>({});
  // Inline pitch-size editor: which drill is open, the field values, and save state.
  const [editId, setEditId] = useState<string | null>(null);
  const [editVals, setEditVals] = useState<{ length: string; width: string; players: string }>({ length: "", width: "", players: "" });
  const [saving, setSaving] = useState(false);
  const [editErr, setEditErr] = useState<string | null>(null);
  const openEditor = (dr: WeekPlanDrill) => {
    setEditId(dr.id); setEditErr(null);
    setEditVals({
      length: dr.field_length_m != null ? String(dr.field_length_m) : "",
      width: dr.field_width_m != null ? String(dr.field_width_m) : "",
      players: dr.total_players != null ? String(dr.total_players) : "",
    });
  };
  const saveEditor = async () => {
    if (!editId) return;
    setSaving(true); setEditErr(null);
    const numOrNull = (s: string) => (s.trim() === "" ? null : Number(s));
    const r = await onSavePitch(editId, { field_length_m: numOrNull(editVals.length), field_width_m: numOrNull(editVals.width), total_players: numOrNull(editVals.players) });
    setSaving(false);
    if (r.ok) setEditId(null); else setEditErr(r.error ?? (en ? "Save failed" : "Vistun mistókst"));
  };
  useEffect(() => {
    setSelected((prev) => {
      const next: Record<string, Set<string>> = {};
      for (const d of sessions) next[d.date] = prev[d.date] ?? new Set(d.drills.map((dr) => dr.id));
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);
  const toggle = (date: string, id: string) => setSelected((prev) => {
    const cur = new Set(prev[date] ?? []);
    if (cur.has(id)) cur.delete(id); else cur.add(id);
    return { ...prev, [date]: cur };
  });

  return (
    <div className="rounded-xl border border-[#2740e6]/20 bg-[#2740e6]/5 shadow-sm">
      <div className="flex items-center justify-between px-4 py-2.5">
        <div className="text-sm font-semibold text-slate-900">
          {mt.weekPlanTitle}
          <span className="ml-1.5 text-[10px] font-normal text-slate-400">· {mt.weekPlanSub}</span>
        </div>
        {filtered ? (
          <button type="button" onClick={onShowAll} className="text-[10px] font-semibold text-[#2740e6] hover:underline">{en ? "← show whole week" : "← sýna alla vikuna"}</button>
        ) : (
          <span className="text-[10px] text-slate-400">{en ? "tap drills, then Use this day" : "veldu drillur, svo Nota þennan dag"}</span>
        )}
      </div>
      <div className="divide-y divide-slate-100 border-t border-[#2740e6]/10">
        {sessions.map((d) => {
          const sc = d.sessionType ? stimulusColorClasses(d.sessionType) : null;
          const dateLabel = new Date(`${d.date}T00:00:00`).toLocaleDateString(en ? "en-GB" : "is-IS", { weekday: "short", day: "numeric", month: "short" });
          const sel = selected[d.date] ?? new Set<string>();
          return (
            <div key={d.date} className="px-4 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700">{d.mdDay ?? "—"}</span>
                  <span className="text-[11px] text-slate-400">{dateLabel}</span>
                  {sc && (
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${d.recovery ? RECOVERY_CHIP : `${sc.bg} ${sc.text}`}`}>
                      {sessionChipLabel(d, en)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onUseDay(d, d.drills.filter((dr) => sel.has(dr.id)))}
                  className="rounded border border-[#2740e6] px-2 py-1 text-[11px] font-semibold text-[#2740e6] hover:bg-[#2740e6]/10"
                >
                  {mt.weekPlanUse}{sel.size ? ` (${sel.size})` : ""}
                </button>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">{d.note[en ? "en" : "is"]}</div>
              {d.recovery && d.topUpPlayers && (d.topUpPlayers.length > 0 || (d.recoveryPlayers?.length ?? 0) > 0) && (
                <div className="mt-1.5 rounded-lg bg-[#7a5cc4]/8 px-2.5 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#7a5cc4]">
                    {en ? "Top-up — played < 60′ last match" : "Áfylling — spiluðu < 60 mín í síðasta leik"}
                    <span className="ml-1 font-normal text-slate-400">({d.topUpPlayers.length})</span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap gap-1">
                    {d.topUpPlayers.length ? d.topUpPlayers.map((p, i) => (
                      <span key={i} className="rounded bg-white px-1.5 py-0.5 text-[10px] text-slate-700 ring-1 ring-[#7a5cc4]/25">{p.name} <span className="tabular-nums text-slate-400">{p.minutes > 0 ? `${p.minutes}′` : (en ? "DNP" : "spilaði ekki")}</span></span>
                    )) : <span className="text-[10px] text-slate-400">{en ? "everyone played 60′+" : "allir spiluðu 60 mín+"}</span>}
                  </div>
                  {(d.recoveryPlayers?.length ?? 0) > 0 && (
                    <div className="mt-1 text-[10px] text-slate-500">
                      {en ? "Recovery (60′+): " : "Endurheimt (60 mín+): "}{d.recoveryPlayers!.map((p) => p.name).join(", ")}
                    </div>
                  )}
                </div>
              )}
              <div className="mt-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{mt.weekPlanDrills}</div>
                {d.drills.length ? (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {d.drills.map((dr) => {
                      const on = sel.has(dr.id);
                      const pitch = pitchLabel(dr, en);
                      const why = dr.areaWhy ? dr.areaWhy[en ? "en" : "is"] : "";
                      const editing = editId === dr.id;
                      return (
                        <div key={dr.id} className={`rounded-md ring-1 transition ${on ? "bg-white ring-[#2740e6] shadow-sm" : "bg-white/40 ring-slate-200"}`}>
                          <div className="flex items-center gap-1.5 px-2 py-1">
                            <button type="button" onClick={() => toggle(d.date, dr.id)} title={why} className={`flex items-center gap-1.5 text-left text-[10px] ${on ? "" : "opacity-70 hover:opacity-100"}`}>
                              <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${dr.areaEstimated ? `bg-transparent ring-1 ${dr.areaFit === "ideal" ? "ring-[#1c7a4a]" : dr.areaFit === "ok" ? "ring-[#de9328]" : "ring-slate-300"}` : AREA_FIT_DOT[dr.areaFit]}`} title={dr.areaEstimated ? `${dr.areaFit} (est.)` : dr.areaFit} />
                              <span className="flex flex-col leading-tight">
                                <span className="font-semibold text-slate-700">{on ? "✓ " : ""}{dr.drill_name}</span>
                                {pitch && <span className="text-[9px] tabular-nums text-slate-400">{pitch}</span>}
                              </span>
                            </button>
                            <button type="button" onClick={() => (editing ? setEditId(null) : openEditor(dr))} title={en ? "Edit pitch size" : "Breyta vallarstærð"} className={`shrink-0 rounded px-1 text-[10px] ${editing ? "text-[#2740e6]" : "text-slate-400 hover:text-[#2740e6]"}`}>✎</button>
                          </div>
                          {editing && (
                            <div className="border-t border-slate-100 px-2 py-1.5">
                              <div className="flex flex-wrap items-end gap-1.5">
                                {([["length", en ? "L (m)" : "L (m)"], ["width", en ? "W (m)" : "B (m)"], ["players", en ? "players" : "leikm."]] as const).map(([k, lbl]) => (
                                  <label key={k} className="flex flex-col text-[9px] text-slate-400">
                                    {lbl}
                                    <input type="number" min={0} value={editVals[k]} onChange={(e) => setEditVals((v) => ({ ...v, [k]: e.target.value }))} className="mt-0.5 w-14 rounded border border-slate-200 px-1 py-0.5 text-[11px] tabular-nums" />
                                  </label>
                                ))}
                                <button type="button" disabled={saving} onClick={saveEditor} className="rounded bg-[#2740e6] px-2 py-1 text-[10px] font-semibold text-white disabled:opacity-40">{saving ? (en ? "Saving…" : "Vista…") : (en ? "Save" : "Vista")}</button>
                                <button type="button" onClick={() => setEditId(null)} className="rounded border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-500">{en ? "Cancel" : "Hætta"}</button>
                              </div>
                              {editVals.length && editVals.width && editVals.players && Number(editVals.players) > 0 && (
                                <div className="mt-1 text-[9px] tabular-nums text-slate-400">→ {Math.round((Number(editVals.length) * Number(editVals.width)) / Number(editVals.players))} m²/{en ? "player" : "leikm"}</div>
                              )}
                              {editErr && <div className="mt-1 text-[9px] text-rose-600">{editErr}</div>}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-0.5 text-[10px] text-slate-400">{mt.weekPlanNoDrills}</div>
                )}
                {d.drills.some((dr) => dr.areaFit !== "unknown") && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[9px] text-slate-400">
                    <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-[#1c7a4a]" />{en ? "right space" : "rétt svæði"}</span>
                    <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-[#de9328]" />{en ? "close" : "nálægt"}</span>
                    <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-slate-300" />{en ? "off / no size" : "ekki / vantar stærð"}</span>
                    <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-transparent ring-1 ring-slate-400" />{en ? "hollow = estimated from format" : "holur = áætlað út frá formati"}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Planned session load vs the periodization / train-like-you-play MD target.
 * Sums the session's drills into the LoadKpi vocabulary and shows each KPI as a
 * % of its MD-scaled target with an under/on/over band. Descriptive, read-only —
 * a load read, never the readiness colour. Companion to the historical
 * MetricComparison above.
 */
function MdTargetComparison({
  items,
  targets,
  matchPct,
  mdLabel,
  lang,
}: {
  items: SessionItem[];
  targets: KpiTarget[];
  matchPct: number;
  mdLabel: string;
  lang: Lang;
}) {
  const mt = SB_COPY[lang];
  const planned = sumSessionDrillLoad(
    items.map((it) => ({ drill: it.drill as unknown as Record<string, unknown>, sets: it.sets })),
  );
  const rows = comparePlannedToTarget(planned, targets).filter((r) => r.target != null);
  if (rows.length === 0) return null;

  const bandWord = (b: string) => (b === "on" ? mt.tgtOn : b === "over" ? mt.tgtOver : b === "under" ? mt.tgtUnder : "–");
  const onCount = rows.filter((r) => r.band === "on").length;

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b px-3 py-2">
        <div className="text-sm font-semibold">
          {mt.mdTargetTitle} {mdLabel}
          <span className="ml-1.5 text-[10px] font-normal text-slate-400">· {mt.mdTargetSub}</span>
        </div>
        <div className="text-xs text-slate-500">
          {onCount}/{rows.length} <span className="text-slate-400">{mt.tgtOn}</span>
        </div>
      </div>
      <div className="divide-y divide-slate-100">
        {rows.map((r) => {
          const icon = r.band === "on" ? "✓" : r.band === "over" ? "⚠" : r.band === "under" ? "↓" : "–";
          const color = r.band === "on" ? "text-emerald-700" : r.band === "over" ? "text-red-700" : r.band === "under" ? "text-orange-700" : "text-slate-400";
          const bg = r.band === "on" ? "bg-emerald-50" : r.band === "over" ? "bg-red-50" : r.band === "under" ? "bg-orange-50" : "bg-slate-50";
          return (
            <div key={r.kpi} className={`px-3 py-1.5 ${bg}`}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className={`font-semibold ${color}`}>{icon}</span>
                  <span className="text-slate-700">{MD_TARGET_KPI_LABEL[r.kpi] ?? r.kpi}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className={`font-semibold ${color}`}>
                    {r.pctOfTarget != null ? `${r.pctOfTarget}% ${mt.ofTarget}` : "–"}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {r.planned ?? "–"} / {r.target ?? "–"} · {bandWord(r.band)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {matchPct > 0 && (
        <div className="border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600">
          {mdLabel} {mt.mdTargetTitle.toLowerCase()} = {Math.round(matchPct)}% {mt.tgtMatchPct}
        </div>
      )}
    </div>
  );
}

/**
 * Deficit-aware warm-up prehab (Move 2, Slice 3). Advisory list of individualised
 * correctives from the reconciled ledger: team-common ones (a warm-up addition for
 * the group) then per-player extras. Read-only — the coach folds them into the
 * warm-up manually. Never a readiness colour; medical/injured items never appear.
 */
function WarmupCorrectivePanel({
  agg,
  hasWarmupDrill,
  lang,
}: {
  agg: ReturnType<typeof aggregateWarmupCorrectives>;
  hasWarmupDrill: boolean;
  lang: Lang;
}) {
  const mt = SB_COPY[lang];
  const en = lang !== "IS";
  const [expanded, setExpanded] = useState(false); // collapsed by default — advisory, expand on demand
  return (
    <div className="rounded-xl border border-violet-200 bg-violet-50/40 shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between gap-3 px-4 py-2.5"
      >
        <div className="flex items-center gap-2.5">
          <span className="text-base">🧩</span>
          <div className="text-left">
            <div className="text-sm font-semibold text-slate-900">
              {mt.warmupTitle}
              <span className="ml-1.5 text-[10px] font-normal text-slate-400">· {mt.warmupSub}</span>
            </div>
            <div className="text-[11px] text-slate-600">{hasWarmupDrill ? mt.warmupFoldIn : mt.warmupAdd}</div>
          </div>
        </div>
        <span className="text-xs text-slate-400">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="space-y-2 border-t border-violet-200 px-4 py-2.5">
          {agg.teamCommon.length > 0 && (
            <div>
              <div className="mb-1 text-[11px] font-semibold text-violet-800">{mt.warmupTeamCommon}</div>
              <div className="space-y-1">
                {agg.teamCommon.map((c) => (
                  <div key={c.slug} className="flex flex-wrap items-center gap-2 rounded-lg border border-violet-200 bg-white px-3 py-1.5">
                    <span className="text-sm font-medium text-slate-900">{en ? c.nameEN : c.nameIS}</span>
                    <span className="text-[10px] text-slate-500">{en ? c.doseEN : c.doseIS} · {en ? c.cueEN : c.cueIS}</span>
                    <span className="ml-auto shrink-0 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                      {c.count} {mt.warmupPlayers}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {agg.individual.map((p) => (
            <div key={p.playerId} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5">
              <div className="text-sm font-medium text-slate-900">{p.name}</div>
              <div className="mt-0.5 space-y-0.5">
                {p.correctives.map((c) => (
                  <div key={c.slug} className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="text-slate-800">{en ? c.nameEN : c.nameIS}</span>
                    <span className="text-[10px] text-slate-500">{en ? c.doseEN : c.doseIS} · {en ? c.cueEN : c.cueIS}</span>
                    <span className="ml-auto text-[10px] text-slate-400 truncate max-w-[200px]">{en ? c.sourceNoteEN : c.sourceNoteIS}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Train-like-you-play gap drills (Move 2, Slice 4a). Advisory list of drills that
 * close the squad's under-exposure to match demands, ranked by how many players
 * each helps. Drills already in the session are marked; the rest are add
 * candidates (coach adds manually). Read-only; never a readiness colour.
 */
function GapDrillPanel({
  drills,
  inSession,
  lang,
}: {
  drills: TeamGapDrill[];
  inSession: Set<string>;
  lang: Lang;
}) {
  const mt = SB_COPY[lang];
  const [expanded, setExpanded] = useState(false); // collapsed by default — advisory, expand on demand
  const QUAL: Record<string, string> = { sprint: lang === "IS" ? "spretti" : "sprint", decel: lang === "IS" ? "hemlun" : "decel", accel: lang === "IS" ? "hröðun" : "accel" };
  return (
    <div className="rounded-xl border border-sky-200 bg-sky-50/40 shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between gap-3 px-4 py-2.5"
      >
        <div className="flex items-center gap-2.5">
          <span className="text-base">🎯</span>
          <div className="text-left">
            <div className="text-sm font-semibold text-slate-900">
              {mt.gapTitle}
              <span className="ml-1.5 text-[10px] font-normal text-slate-400">· {mt.gapSub}</span>
            </div>
            <div className="text-[11px] text-slate-600">{drills.length}</div>
          </div>
        </div>
        <span className="text-xs text-slate-400">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="space-y-1 border-t border-sky-200 px-4 py-2.5">
          {drills.map((d) => {
            const here = inSession.has(d.id);
            return (
              <div key={d.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
                <span className="text-sm font-medium text-slate-900">{d.name}</span>
                <span className="text-[10px] text-slate-500">
                  {mt.gapClosesFor} {d.coverage} {mt.gapPlayers} ({d.qualities.map((q) => QUAL[q] ?? q).join(", ")})
                </span>
                {here ? (
                  <span className="ml-auto shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">✓ {mt.gapInSession}</span>
                ) : (
                  <span className="ml-auto shrink-0 text-[10px] text-slate-400 truncate max-w-[200px]" title={d.players.join(", ")}>{d.players.join(", ")}</span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BandBar({
  value,
  low,
  high,
  mean,
}: {
  value: number;
  low: number;
  high: number;
  mean: number;
}) {
  // Scale: 0 to 1.5× high (so 150% of upper band fills bar)
  const scaleMax = Math.max(high * 1.5, value * 1.05);
  const pct = (v: number) => Math.min(100, Math.max(0, (v / scaleMax) * 100));
  const lowPct = pct(low);
  const highPct = pct(high);
  const meanPct = pct(mean);
  const valuePct = pct(value);
  const inBand = value >= low && value <= high;
  const below = value < low;
  const color = inBand ? "bg-emerald-500" : below ? "bg-orange-500" : "bg-red-500";

  return (
    <div className="relative h-3 w-full overflow-hidden rounded bg-slate-200">
      {/* Normal band (green backdrop) */}
      <div
        className="absolute top-0 h-full bg-emerald-100"
        style={{ left: `${lowPct}%`, width: `${highPct - lowPct}%` }}
      />
      {/* Mean line */}
      <div
        className="absolute top-0 h-full w-px bg-emerald-700"
        style={{ left: `${meanPct}%` }}
      />
      {/* Value marker */}
      <div
        className={`absolute top-0 h-full w-1 ${color}`}
        style={{ left: `${Math.max(0, valuePct - 0.5)}%` }}
      />
      {/* Band edges labels */}
      <div
        className="absolute -top-0.5 h-full w-px bg-emerald-400"
        style={{ left: `${lowPct}%` }}
      />
      <div
        className="absolute -top-0.5 h-full w-px bg-emerald-400"
        style={{ left: `${highPct}%` }}
      />
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1">
      <span className="text-gray-400">{label}</span>
      <span className="font-medium text-gray-800">{value}</span>
    </div>
  );
}

function TotalTile({
  label,
  value,
  big = false,
}: {
  label: string;
  value: React.ReactNode;
  big?: boolean;
}) {
  return (
    <div className="rounded bg-white p-2">
      <div className="text-[10px] uppercase tracking-wide text-gray-500">{label}</div>
      <div className={`font-semibold text-gray-900 ${big ? "text-lg" : "text-sm"}`}>
        {value}
      </div>
    </div>
  );
}

function TotalCell({
  label,
  value,
  suffix,
  emphasis = false,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  suffix?: string;
  emphasis?: boolean;
  accent?: "blue";
}) {
  const accentClass =
    accent === "blue" ? "bg-blue-50/60" : "";
  return (
    <div className={`px-3 py-2.5 ${accentClass}`}>
      <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="mt-0.5 flex items-baseline gap-1">
        <span
          className={`tabular-nums font-bold text-slate-900 ${
            emphasis ? "text-xl" : "text-base"
          }`}
        >
          {value}
        </span>
        {suffix && (
          <span className="text-[10px] font-medium text-slate-400">{suffix}</span>
        )}
      </div>
    </div>
  );
}

// ── Drill Conflict Warning Components ──────────────────────────────

const ACTION_STYLE_SB: Record<string, { bg: string; text: string; icon: string }> = {
  skip:            { bg: "bg-red-100",    text: "text-red-800",    icon: "⛔" },
  reduce_half:     { bg: "bg-amber-100",  text: "text-amber-800",  icon: "½" },
  reduce_volume:   { bg: "bg-amber-50",   text: "text-amber-700",  icon: "↓" },
  reduce_contact:  { bg: "bg-orange-100", text: "text-orange-800", icon: "🛡" },
  lower_intensity: { bg: "bg-yellow-50",  text: "text-yellow-800", icon: "⬇" },
};

const ACTION_LABEL_SB: Record<string, Record<string, string>> = {
  IS: { skip: "Sleppa", reduce_half: "Helmingur", reduce_volume: "Minnka", reduce_contact: "Minni snerting", lower_intensity: "Lægra álag" },
  EN: { skip: "Skip", reduce_half: "Half volume", reduce_volume: "Reduce", reduce_contact: "Less contact", lower_intensity: "Lower intensity" },
};

const FLAG_DOT_SB: Record<string, string> = {
  RED: "bg-red-500", YELLOW: "bg-amber-400", GREEN: "bg-emerald-500", GRAY: "bg-gray-400",
};

const SWAP_KPI_SHORT: Record<string, string> = {
  hsr: "HSR", sprint: "Sprint", decel: "decel", accel: "accel", totalDistance: "dist", playerLoad: "PL", ima: "IMA", imaCod: "CoD", jumps: "jumps",
};

function DrillConflictBadge({ result, swaps, lang }: { result: BlockConflictResult; swaps?: SwapSuggestion[]; lang: Lang }) {
  const [open, setOpen] = useState(false);
  if (result.conflicts.length === 0) return null;

  const badgeBg = result.severity === "danger" ? "bg-red-100 border-red-300" : "bg-amber-50 border-amber-200";
  const badgeText = result.severity === "danger" ? "text-red-700" : "text-amber-700";
  const labels = ACTION_LABEL_SB[lang];

  return (
    <div className="mt-1 w-full">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-medium ${badgeBg} ${badgeText} transition-colors hover:opacity-80`}
      >
        <span>⚠</span>
        <span>
          {result.skipCount > 0 && `${result.skipCount} ${lang === "IS" ? "sleppa" : "skip"}`}
          {result.skipCount > 0 && result.reduceCount > 0 && " · "}
          {result.reduceCount > 0 && `${result.reduceCount} ${lang === "IS" ? "minnka" : "reduce"}`}
        </span>
        <span className="text-[9px]">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="mt-1 space-y-0.5 rounded-lg border border-gray-200 bg-white p-1.5 shadow-sm">
          {result.conflicts.map((c, idx) => {
            const style = ACTION_STYLE_SB[c.action] ?? ACTION_STYLE_SB.skip;
            return (
              <div key={`${c.playerId}-${idx}`} className="flex items-center gap-1.5 text-[10px]">
                <span className={`inline-block h-1.5 w-1.5 rounded-full ${FLAG_DOT_SB[c.flag] ?? "bg-gray-400"}`} />
                <span className="font-medium text-gray-900 min-w-[70px]">{c.playerName}</span>
                <span className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-medium ${style.bg} ${style.text}`}>
                  {style.icon} {labels[c.action] ?? c.action}
                </span>
                <span className="text-gray-500 truncate">{lang === "IS" ? c.reasonIs : c.reason}</span>
              </div>
            );
          })}
          {swaps && swaps.length > 0 && (
            <div className="mt-1 border-t border-gray-100 pt-1">
              {swaps.map((s) => (
                <div key={s.id} className="flex items-center gap-1.5 text-[10px] text-emerald-800">
                  <span>↔</span>
                  <span className="font-medium">{lang === "IS" ? "Minna álag" : "Lower-load swap"}:</span>
                  <span className="text-gray-900 truncate">{s.name}</span>
                  <span className="text-emerald-700 tabular-nums">
                    {s.deltas.filter((d) => d.pct < 0).map((d) => `${SWAP_KPI_SHORT[d.kpi] ?? d.kpi} ${d.pct}%`).join(", ")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function DrillConflictSummaryBanner({ summary, lang }: { summary: TeamBlockConflictSummary; lang: Lang }) {
  const [expanded, setExpanded] = useState(false);

  if (summary.totalConflicts === 0) return null;

  const borderColor = summary.hasCriticalConflict ? "border-red-300" : "border-amber-200";
  const bgColor = summary.hasCriticalConflict ? "bg-red-50" : "bg-amber-50";
  const textColor = summary.hasCriticalConflict ? "text-red-800" : "text-amber-800";
  const headerIcon = summary.hasCriticalConflict ? "🚨" : "⚠";

  const conflictWord = lang === "IS"
    ? (summary.totalConflicts === 1 ? "árekstri" : "árekstrar")
    : (summary.totalConflicts === 1 ? "conflict" : "conflicts");
  const blockWord = lang === "IS"
    ? (summary.blocksWithConflicts === 1 ? "drillu" : "drillum")
    : (summary.blocksWithConflicts === 1 ? "drill" : "drills");
  const playerWord = lang === "IS"
    ? (summary.totalPlayersAffected === 1 ? "leikmaður" : "leikmenn")
    : (summary.totalPlayersAffected === 1 ? "player" : "players");

  return (
    <div className={`rounded-xl border ${borderColor} ${bgColor} p-2.5 text-[11px] ${textColor}`}>
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2">
          <span>{headerIcon}</span>
          <div>
            <span className="font-semibold">
              {summary.totalConflicts} {conflictWord} {lang === "IS" ? "í" : "in"} {summary.blocksWithConflicts} {blockWord}
            </span>
            <span className="ml-1.5 font-normal opacity-80">
              — {summary.totalPlayersAffected} {playerWord}
            </span>
          </div>
        </div>
        <span className="text-[9px]">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="mt-2 space-y-2">
          {summary.blocks
            .filter((b) => b.conflicts.length > 0)
            .map((block) => (
              <div key={block.blockId} className="rounded-lg border border-gray-200 bg-white p-2">
                <div className="mb-1 flex items-center gap-2">
                  <span className="font-semibold text-gray-900 text-[11px]">{block.blockTitle}</span>
                  {block.exposureTags.length > 0 && (
                    <div className="flex gap-0.5">
                      {block.exposureTags.map((tag) => (
                        <span key={tag} className="rounded bg-gray-100 px-1 py-0.5 text-[9px] text-gray-600">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="space-y-0.5">
                  {block.conflicts.map((c, idx) => {
                    const style = ACTION_STYLE_SB[c.action] ?? ACTION_STYLE_SB.skip;
                    return (
                      <div key={`${c.playerId}-${idx}`} className="flex items-center gap-1.5 text-[10px]">
                        <span className={`inline-block h-1.5 w-1.5 rounded-full ${FLAG_DOT_SB[c.flag] ?? "bg-gray-400"}`} />
                        <span className="font-medium text-gray-900 min-w-[70px]">{c.playerName}</span>
                        <span className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-medium ${style.bg} ${style.text}`}>
                          {style.icon} {ACTION_LABEL_SB[lang][c.action] ?? c.action}
                        </span>
                        <span className="text-gray-500 truncate">{lang === "IS" ? c.reasonIs : c.reason}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
        </div>
      )}

      {summary.hasCriticalConflict && (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-100 p-1.5 text-[11px] text-red-900">
          <span>🚨</span>
          <span className="font-semibold">
            {lang === "IS"
              ? "Rauðir leikmenn með háálags-drillur — athugar þarf áður en samþykkt"
              : "RED players in high-load drills — review before proceeding"}
          </span>
        </div>
      )}
    </div>
  );
}

// ── Readiness Overview Panel ──────────────────────────────────────────────

const CONSTRAINT_LABELS_IS: Record<string, string> = {
  limit_total_volume: "Minnka magn",
  avoid_max_intensity: "Forðast hámarksákefð",
  limit_high_speed_running: "Takmarka háhraðahlaup",
  limit_accel_decel_density: "Takmarka accel/decel",
  avoid_eccentric_overload: "Forðast eccentric overload",
  recovery_only: "Aðeins bati",
  technique_only: "Aðeins tækni",
  no_change: "Engin breyting",
};

const CONSTRAINT_LABELS_EN: Record<string, string> = {
  limit_total_volume: "Reduce volume",
  avoid_max_intensity: "Avoid max intensity",
  limit_high_speed_running: "Limit high-speed running",
  limit_accel_decel_density: "Limit accel/decel density",
  avoid_eccentric_overload: "Avoid eccentric overload",
  recovery_only: "Recovery only",
  technique_only: "Technique only",
  no_change: "No change",
};

function ReadinessOverviewPanel({
  players,
  injured,
  sessionDurationMin,
  lang,
}: {
  players: Array<{
    athleteId: string;
    athleteName: string;
    state: "YELLOW" | "RED" | "GRAY";
    constraints: string[];
    loadAdjustment: number | null;
    coachSummary: string;
  }>;
  injured: Array<{ athleteId: string; athleteName: string; status: string; bodyPart: string | null; eta: string | null }>;
  sessionDurationMin: number;
  lang: Lang;
}) {
  const [expanded, setExpanded] = useState(true);
  const labels = lang === "IS" ? CONSTRAINT_LABELS_IS : CONSTRAINT_LABELS_EN;

  const yellowCount = players.filter((p) => p.state === "YELLOW").length;
  const redCount = players.filter((p) => p.state === "RED").length;
  const grayCount = players.filter((p) => p.state === "GRAY").length;

  const stateBadge = (state: "YELLOW" | "RED" | "GRAY") => {
    if (state === "RED") return "bg-rose-100 text-rose-700 border-rose-200";
    if (state === "YELLOW") return "bg-amber-100 text-amber-700 border-amber-200";
    return "bg-slate-100 text-slate-500 border-slate-200";
  };

  const stateLabel = (state: "YELLOW" | "RED" | "GRAY") => {
    if (state === "RED") return lang === "IS" ? "Rauður" : "Red";
    if (state === "YELLOW") return lang === "IS" ? "Gulur" : "Yellow";
    return lang === "IS" ? "Óviss" : "Unknown";
  };

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/50 shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between gap-3 px-4 py-2.5"
      >
        <div className="flex items-center gap-2.5">
          <span className="text-base">⚠</span>
          <div className="text-left">
            <div className="text-sm font-semibold text-slate-900">
              {lang === "IS" ? "Readiness — aðlögun þarf" : "Readiness — adjustments needed"}
            </div>
            <div className="text-[11px] text-slate-600">
              {yellowCount > 0 && (
                <span className="inline-flex items-center gap-1 mr-2">
                  <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
                  {yellowCount} {lang === "IS" ? "gulir" : "yellow"}
                </span>
              )}
              {redCount > 0 && (
                <span className="inline-flex items-center gap-1 mr-2">
                  <span className="inline-block h-2 w-2 rounded-full bg-rose-500" />
                  {redCount} {lang === "IS" ? "rauðir" : "red"}
                </span>
              )}
              {grayCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2 w-2 rounded-full bg-slate-400" />
                  {grayCount} {lang === "IS" ? "óvissir" : "unknown"}
                </span>
              )}
            </div>
          </div>
        </div>
        <span className="text-xs text-slate-400">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="border-t border-amber-200 px-4 py-2.5">
          <div className="space-y-1.5">
            {players.map((p) => (
              <div
                key={p.athleteId}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
              >
                {/* State badge */}
                <span
                  className={`inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${stateBadge(p.state)}`}
                >
                  {stateLabel(p.state)}
                </span>

                {/* Player name */}
                <span className="min-w-[120px] text-sm font-medium text-slate-900">
                  {p.athleteName}
                </span>

                {/* Load adjustment — % pill + concrete minute cap from the session duration */}
                {p.loadAdjustment != null && p.loadAdjustment < 0 && (
                  <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-amber-800">
                    {Math.round(p.loadAdjustment * 100)}%
                    {sessionDurationMin > 0 && (
                      <> · {lang === "IS" ? "hámark" : "cap"} ≈{Math.round(sessionDurationMin * (1 + p.loadAdjustment))} {lang === "IS" ? "mín" : "min"}</>
                    )}
                  </span>
                )}

                {/* Constraints */}
                <div className="flex flex-wrap gap-1">
                  {p.constraints
                    .filter((c) => c !== "no_change")
                    .map((c) => (
                      <span
                        key={c}
                        className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                      >
                        {labels[c] ?? c}
                      </span>
                    ))}
                </div>

                {/* Coach summary (truncated) */}
                {p.coachSummary && (
                  <span className="ml-auto text-[10px] text-slate-500 truncate max-w-[250px]" title={p.coachSummary}>
                    {p.coachSummary}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Injured / RTP — excluded from the team pitch load, on their rehab plan */}
          {injured.length > 0 && (
            <div className="mt-2 border-t border-amber-200 pt-2">
              <div className="mb-1 text-[11px] font-semibold text-violet-800">
                {lang === "IS"
                  ? `Í endurhæfingu — utan hópálags (${injured.length})`
                  : `On rehab — excluded from team load (${injured.length})`}
              </div>
              <div className="space-y-1">
                {injured.map((p) => (
                  <div key={p.athleteId} className="flex flex-wrap items-center gap-2 rounded-lg border border-violet-200 bg-violet-50/60 px-3 py-1.5">
                    <span className="min-w-[120px] text-sm font-medium text-slate-900">{p.athleteName}</span>
                    <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-medium text-violet-700">
                      {p.status}{p.bodyPart ? ` · ${p.bodyPart}` : ""}
                    </span>
                    <span className="ml-auto text-[10px] text-slate-500">
                      {lang === "IS" ? "sjá endurhæfingaráætlun" : "see rehab plan"}
                      {p.eta ? ` · ETA ${p.eta}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
