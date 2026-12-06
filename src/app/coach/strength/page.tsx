"use client";

/**
 * Coach view — Strength (Micro-dose)
 *
 * Per-player individualized strength sessions, ~15-20 minutes by design.
 * This is the core MicroPulse philosophy: small, frequent, high-quality
 * exposure rather than infrequent big sessions.
 *
 * Layout: searchable list of players in the squad with a one-line status
 * (MD-context, main lift / block summary, adaptation count). Click a row
 * to expand and see the full prescribed session with rationale per
 * exercise. The same component (PlayerStrengthSessionCard) renders in
 * both list and expanded view — list mode just shows the summary line.
 *
 * Evidence base (research/Microdosing/):
 *   - Cuthbert 2021, Rønnestad 2011, Cañadas-García 2026, Vretaros 2022.
 */

export const dynamic = "force-dynamic";

import * as React from "react";
import { useEffect, useMemo, useState, Suspense } from "react";
import nextDynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { renderPdfBlob, saveBlob } from "@/components/pdf/brand";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { positionGroup, positionGroupsForSport } from "@/lib/micropulse/positionStyle";
import PlayerStrengthSessionCard from "@/components/coach/PlayerStrengthSessionCard";
import StrengthSendModePicker from "@/components/coach/StrengthSendModePicker";
import NoMatchWeekEditor from "@/components/coach/NoMatchWeekEditor";
import AsymmetryReviewCard from "@/components/coach/AsymmetryReviewCard";
import { DSI_TIER_STYLE } from "@/components/coach/dsiTierStyle";
import { normalizeSendMode, type SendMode } from "@/lib/micropulse/strengthProgramming/sendMode";
import StrengthSessionPdf, { type StrengthSessionPdfData } from "@/components/coach/StrengthSessionPdf";
import { useLang } from "@/lib/lang";
import type { StrengthSession, MdContext, PlayerStrengthSnapshot } from "@/lib/micropulse/strengthProgramming/types";
import type { PaletteSlot, PaletteSlots } from "@/lib/micropulse/strengthProgramming/palette";
import { MATCH_WEEK_HEAVY_REPS, REPS_PER_SET_CHOICES, HEAVY_MD_DAYS, setsForReps, type MdRepsPerSet, type RepsPerSet } from "@/lib/micropulse/strengthProgramming/weekRule";
import { readinessDowngrade, STRUCTURE_LABEL, STRUCTURE_SCHEME, STRUCTURE_DEMAND, STRUCTURE_FAMILY, STRUCTURE_ISO_MODE, NO_MATCH_DAY_LABEL, NO_MATCH_DAY_MD, type StructureKey, type MdStructures, type NoMatchWeek, type NoMatchDayKind } from "@/lib/micropulse/strengthProgramming/structures";
import CoachTutorialButton from "@/components/coach/tutorials/CoachTutorialButton";
import { CiteRefs } from "@/components/coach/CiteRefs";
import { ISO_MODE_LABELS, ISO_MODE_CITATION } from "@/lib/micropulse/isometrics/protocols";

// The MD-periodised WEEK planner, folded in here as a second tab. It was the
// standalone /coach/training-programme page (kept working for deep links / the
// player-side week view); this mounts the SAME body inside the strength surface so
// coaches have one place for strength. Lazy — only boots when the Week tab opens.
const TrainingProgrammeBody = nextDynamic(() => import("../training-programme/page"), {
  ssr: false,
  loading: () => <div className="p-8 text-sm text-slate-500">Loading…</div>,
});

type PlayerRow = { id: string; full_name: string; position: string | null };

/** Today's per-player read for the list (from the same per-player route the team PDF uses). */
type DaySum = { verdict: PlayerStrengthSnapshot["verdict"]; injury: PlayerStrengthSnapshot["injuryStatus"]; dose: "full" | "light" | "skip"; lift: string | null };
const DOSE_META = {
  full: { en: "Full", is: "Full", tileEn: "Full session", tileIs: "Full æfing", subEn: "Decision: full", subIs: "Ákvörðun: full", dot: "#1c7a4a", bg: "rgba(28,122,74,0.1)", c: "#15603a" },
  light: { en: "Lighter", is: "Létt", tileEn: "Lighter", tileIs: "Létt", subEn: "Modified / reduced — one rung down", subIs: "Breytt / minnkað — eitt þrep niður", dot: "#de9328", bg: "rgba(222,147,40,0.16)", c: "#7a5210" },
  skip: { en: "Skip", is: "Sleppt", tileEn: "Skip", tileIs: "Sleppa", subEn: "Off-day, injury or recovery", subIs: "Frí, meiðsli eða endurheimt", dot: "#a83e28", bg: "rgba(168,62,40,0.1)", c: "#8a3220" },
} as const;
// Look of the page (Claude Design draft, 2026-12-06): cards, mono eyebrows, 44px fields, cobalt actions.
const CARD = "rounded-2xl bg-white p-5 shadow-card sm:p-6";
const EYEBROW = "font-mono text-[11px] uppercase tracking-[0.08em] text-[#5d6168]";
const H2 = "font-display text-[20px] font-bold tracking-tight text-[#14181c]";
const FIELD = "h-11 min-w-0 rounded-[10px] border border-[#d9d5ca] bg-white px-3 text-[14px] text-[#14181c] focus:outline-none focus:ring-2 focus:ring-[#2740e6]";
const BTN_PRIMARY = "inline-flex h-11 items-center justify-center rounded-[10px] bg-[#2740e6] px-5 text-[14px] font-semibold text-white hover:bg-[#1f33c0] disabled:cursor-not-allowed disabled:bg-[#d9d5ca] disabled:text-[#5d6168]";
const BTN_SECONDARY = "inline-flex h-11 items-center justify-center rounded-[10px] border border-[#d9d5ca] bg-white px-4 text-[14px] font-medium text-[#14181c] hover:bg-[#f7f5f0] disabled:cursor-not-allowed disabled:opacity-50";
const NOTE_AMBER = "flex w-full items-start gap-2.5 rounded-xl bg-[#fdf3e2] px-3.5 py-2.5 text-[13px] text-[#8a5a12]";
const NOTE_DOT = "mt-[5px] h-2 w-2 shrink-0 rounded-full";
const SUMMARY = "flex cursor-pointer select-none list-none items-center gap-2 [&::-webkit-details-marker]:hidden";
// Shared grid for the list header + rows: player · decision · dose · main exercise · emphasis · chevron.
const ROW_COLS = "grid-cols-[minmax(150px,1.3fr)_minmax(120px,0.9fr)_minmax(80px,0.6fr)_minmax(180px,1.6fr)_minmax(150px,1.2fr)_auto]";

/** Two letters for the round avatar in the player list. */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** One eligible library exercise for a palette slot (from the endpoint). */
type SlotOption = { id: string; nameEN: string; nameIS: string; unilateral: boolean; /** A primer-only exercise: what turning it on does. */ primer?: { en: string; is: string } };
type SlotOptionGroup = { slot: PaletteSlot; label: { en: string; is: string }; options: SlotOption[] };
/** Per-MD structure options (from the endpoint). */
type StructureOptionGroup = { md: string; defaultKey: StructureKey | null; options: { key: StructureKey; label: { en: string; is: string } }[] };

export default function CoachStrengthPage() {
  const [lang] = useLang();
  // Two surfaces on one page: today's send (default) + the MD-periodised week planner.
  const [tab, setTab] = useState<"send" | "week">("send");
  // Deep-linkable: /coach/strength?tab=week opens the week planner directly (so the
  // sidebar entry can point here once the standalone page is retired).
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("tab") === "week") setTab("week");
  }, []);
  // Keep the URL in sync so a refresh/bookmark stays on the chosen tab and the
  // sidebar's ?tab=week entry matches (send = bare /coach/strength).
  const selectTab = (key: "send" | "week") => {
    setTab(key);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (key === "week") url.searchParams.set("tab", "week");
    else url.searchParams.delete("tab");
    window.history.replaceState(null, "", url.toString());
  };
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pdfBuilding, setPdfBuilding] = useState(false);
  const [pdfMdContext, setPdfMdContext] = useState<MdContext | "AUTO">("AUTO");
  // The LIVE send's MD — its OWN control, defaulting to Auto (week_plans). It must
  // never inherit the PDF-preview dropdown above. `autoMd` is the week_plans-derived
  // MD for today (from the send-mode endpoint) so the send UI shows the real value.
  const [sendMdOverride, setSendMdOverride] = useState<MdContext | "AUTO">("AUTO");
  const [autoMd, setAutoMd] = useState<MdContext | null>(null);
  // A week without a match: what the coach's weekday plan says today is (null = a match is near, or unset).
  const [autoNoMatchDay, setAutoNoMatchDay] = useState<NoMatchDayKind | null>(null);
  // The week plan (Micro) marks today OFF — no automatic send; a hand send still goes out and says so.
  const [autoOffDay, setAutoOffDay] = useState(false);
  const [teamName, setTeamName] = useState<string>("");
  // Season-phase + in-season-mode context banner (ties the Micro-dose page to the Periodization Hub).
  type Bi = { en: string; is: string };
  type CurrentBlock = { goalKey: string; blockPhase: string; phaseLabel: Bi; quality: Bi; pct1rm: Bi; scheme: Bi; cite: string };
  const [strengthPhase, setStrengthPhase] = useState<{ phase: string; phaseGoal: Bi; phaseIntensity: Bi; inSeasonMode: "microdose" | "traditional"; currentBlock: CurrentBlock | null } | null>(null);
  // Per-player pre-season emphasis (batch), keyed by playerId — shown as a chip on each card in pre-season.
  type PlayerEmphasis = { emphasis: string; secondary: string | null; confidence: "high" | "moderate" | "low"; needsBodyComp: boolean; driver?: "dsi" | "percentile"; dsi?: { ratio: number; tier: string; recommendation: string } | null; name?: string; dsiCoverage?: "full" | "cmj_only" | "imtp_only" | "none" | "stale" };
  const [emphasisByPlayer, setEmphasisByPlayer] = useState<Record<string, PlayerEmphasis>>({});
  // Preview the per-player pre-season emphasis year-round (when the team is NOT currently in pre-season).
  // Labelled as a plan for the NEXT pre-season — lets the coach set starting emphasis ahead of time.
  const [previewPreseason, setPreviewPreseason] = useState(false);
  const [bulkSending, setBulkSending] = useState(false);
  // Who the bulk strength send goes to: the whole team, a position group, or a hand-picked set.
  const [sendGroup, setSendGroup] = useState<string>("all");
  const [customIds, setCustomIds] = useState<Set<string>>(() => new Set());
  const [bulkResult, setBulkResult] = useState<{ sent: number; skipped: number; failed: number; offDay?: boolean } | null>(null);
  const [bulkNote, setBulkNote] = useState("");
  const [showBulkConfirm, setShowBulkConfirm] = useState(false);
  // Send mode: the team default (teams.strength_send_mode), overridable per send. Three modes (2026-11-17):
  // standard / individualised / individualised + goals (players take part; sendMode.ts). teamMode = the saved one.
  const [sendMode, setSendMode] = useState<SendMode>("individualised");
  const [teamMode, setTeamMode] = useState<SendMode | null>(null);
  // Whether the team has an ACTIVE Custom Programme. Standard mode delivers that programme;
  // without one the engine fallback is a GENERIC template (team palette is individualised-only),
  // so we warn in Standard. null = not yet loaded.
  const [hasActiveCustom, setHasActiveCustom] = useState<boolean | null>(null);
  // Nearest basketball block that starts in the FUTURE when none covers today — so Standard shows a calm
  // "programme starts <date>" note instead of the alarming "no programme" warning (the coach prepped ahead).
  const [upcomingBlock, setUpcomingBlock] = useState<{ start: string; end: string } | null>(null);
  const [savingDefault, setSavingDefault] = useState(false);
  const [defaultSaved, setDefaultSaved] = useState(false);
  const [autoSend, setAutoSend] = useState(false);
  const [savingAuto, setSavingAuto] = useState(false);
  // Team strength palette — the per-slot exercise pool the individualised / auto
  // build draws from (the coach enters the standard session by hand).
  const [setupTab, setSetupTab] = useState<"palette" | "structure">("palette");
  const [paletteSlots, setPaletteSlots] = useState<PaletteSlots>({});
  const [slotOptions, setSlotOptions] = useState<SlotOptionGroup[]>([]);
  const [savingPalette, setSavingPalette] = useState(false);
  const [paletteSaved, setPaletteSaved] = useState(false);
  // Per-MD training structure (method) the coach ties to each configurable MD day.
  const [mdStructures, setMdStructures] = useState<MdStructures>({});
  // Weeks without a match: weekday → strength / power / light / rest (2026-11-17). Saved with the structures.
  const [noMatchWeek, setNoMatchWeek] = useState<NoMatchWeek>({});
  // Reps a set for the heavy lift per heavy MD day (the week rule cuts the day's reps into sets by it). Saved with the structures.
  const [mdRepsPerSet, setMdRepsPerSet] = useState<MdRepsPerSet>({});
  const [structureOptions, setStructureOptions] = useState<StructureOptionGroup[]>([]);
  const [savingStructures, setSavingStructures] = useState(false);
  const [structuresSaved, setStructuresSaved] = useState(false);
  const [ladderOpenMd, setLadderOpenMd] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const { data: sess } = await sb.auth.getSession();
        if (!sess?.session) {
          if (alive) setLoading(false);
          return;
        }
        // Get coach's team via the profiles row.
        const userId = sess.session.user.id;
        const { data: prof } = await sb
          .from("profiles")
          .select("team_id")
          .eq("id", userId)
          .maybeSingle();
        const teamId = (prof as { team_id: string } | null)?.team_id;
        if (!teamId) {
          if (alive) setLoading(false);
          return;
        }
        const { data: teamRow } = await sb
          .from("teams")
          .select("name, strength_send_mode, strength_auto_send")
          .eq("id", teamId)
          .maybeSingle();
        if (alive) {
          const tr = teamRow as { name?: string; strength_send_mode?: string; strength_auto_send?: boolean } | null;
          setTeamName(tr?.name ?? "Team");
          setSendMode(normalizeSendMode(tr?.strength_send_mode));
          setTeamMode(normalizeSendMode(tr?.strength_send_mode));
          setAutoSend(!!tr?.strength_auto_send);
        }
        const { data: pl } = await sb
          .from("players")
          .select("id, full_name, position")
          .eq("team_id", teamId)
          .eq("is_active", true)
          .order("full_name", { ascending: true });
        if (!alive) return;
        setPlayers(((pl ?? []) as PlayerRow[]));
      } catch {
        // silent
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  // Load the team palette (slots + eligible library options) once.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const token = (await sb.auth.getSession()).data.session?.access_token;
        if (!token) return;
        const res = await fetch("/api/coach/team/strength-palette", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!alive) return;
        setPaletteSlots((json.slots ?? {}) as PaletteSlots);
        setSlotOptions((json.slotOptions ?? []) as SlotOptionGroup[]);
        setMdStructures((json.mdStructures ?? {}) as MdStructures);
        setNoMatchWeek((json.noMatchWeek ?? {}) as NoMatchWeek);
        setMdRepsPerSet((json.mdRepsPerSet ?? {}) as MdRepsPerSet);
        setStructureOptions((json.structureOptions ?? []) as StructureOptionGroup[]);
      } catch {
        // silent
      }
    })();
    return () => { alive = false; };
  }, []);

  // The week_plans-derived MD for today — so the live send shows the REAL MD.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const token = (await sb.auth.getSession()).data.session?.access_token;
        if (!token) return;
        const res = await fetch("/api/coach/team/strength-send-mode", { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) return;
        const json = await res.json();
        if (alive && json.autoMd) setAutoMd(json.autoMd as MdContext);
        if (alive) setAutoNoMatchDay((json.autoNoMatchDay ?? null) as NoMatchDayKind | null);
        if (alive) setAutoOffDay(json.autoOffDay === true);
      } catch {
        // silent
      }
    })();
    return () => { alive = false; };
  }, []);

  // Does the team have an ACTIVE Custom Programme? Standard mode delivers it; without one the
  // fallback is a generic built-in template — so Standard shows a warning and auto-send skips.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const token = (await sb.auth.getSession()).data.session?.access_token;
        if (!token) return;
        const res = await fetch("/api/coach/custom-templates", { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) return;
        const json = await res.json();
        const sets = Array.isArray(json?.sets)
          ? (json.sets as Array<{ is_active?: boolean; start_date?: string | null; end_date?: string | null }>)
          : [];
        const todayIso = new Date().toISOString().slice(0, 10);
        // A date-ranged BLOCK (either sport) is "active" when it COVERS today (is_active isn't its selector);
        // a recurring programme is "active" when is_active — mirroring the player delivery + the stand-aside.
        const blockSets = sets.filter((s) => !!s.start_date && !!s.end_date);
        const covers = blockSets.some((s) => s.start_date! <= todayIso && todayIso <= s.end_date!);
        const active = covers || sets.some((s) => s.is_active === true);
        // Nearest future block → a calm note instead of the warning when nothing covers today yet.
        const future = blockSets
          .filter((s) => s.start_date! > todayIso)
          .sort((a, b) => a.start_date!.localeCompare(b.start_date!))[0];
        if (alive) {
          setHasActiveCustom(active);
          setUpcomingBlock(!active && future ? { start: future.start_date!, end: future.end_date! } : null);
        }
      } catch {
        // silent — leave null (no warning shown)
      }
    })();
    return () => { alive = false; };
  }, []);

  // Team-level strength periodization context (phase goal + in-season mode) for the banner.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const token = (await sb.auth.getSession()).data.session?.access_token;
        if (!token) return;
        const res = await fetch("/api/coach/strength-periodization?all=1", { headers: { Authorization: `Bearer ${token}` } });
        const j = await res.json().catch(() => ({}));
        if (alive && res.ok && j.ok) {
          setStrengthPhase({ phase: j.phase, phaseGoal: j.phaseGoal, phaseIntensity: j.phaseIntensity, inSeasonMode: j.inSeasonMode, currentBlock: j.currentBlock ?? null });
          const map: Record<string, PlayerEmphasis> = {};
          for (const p of (j.players ?? []) as Array<{ playerId: string } & PlayerEmphasis>) map[p.playerId] = { emphasis: p.emphasis, secondary: p.secondary, confidence: p.confidence, needsBodyComp: p.needsBodyComp, driver: p.driver, dsi: p.dsi, name: p.name, dsiCoverage: p.dsiCoverage };
          setEmphasisByPlayer(map);
        }
      } catch { /* banner optional */ }
    })();
    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return players;
    return players.filter((p) => p.full_name.toLowerCase().includes(q));
  }, [players, search]);

  const t = (en: string, is: string) => (lang === "IS" ? is : en);

  // What the live send will actually push: the coach's send-time override, else
  // the week_plans-derived MD. Shown honestly in the send UI (never pdfMdContext).
  // No match from 4 days back to 5 ahead: the individualised modes build today from the coach's weekday plan for
  // weeks without a match (engine: strengthProgramming/index.ts), so the label names that day, not the MD-3 fallback.
  const noMatchToday = sendMdOverride === "AUTO" && sendMode !== "standard" ? autoNoMatchDay : null;
  const sendMdLabel = noMatchToday
    ? noMatchToday === "rest"
      ? t("Rest day", "Hvíldardagur")
      : t(`${NO_MATCH_DAY_LABEL[noMatchToday].en} (as ${NO_MATCH_DAY_MD[noMatchToday]})`, `${NO_MATCH_DAY_LABEL[noMatchToday].is} (eins og ${NO_MATCH_DAY_MD[noMatchToday]})`)
    : sendMdOverride === "AUTO" ? (autoMd ?? t("Auto", "Sjálfvalið")) : sendMdOverride;
  const sendMdMismatch = sendMdOverride !== "AUTO" && autoMd != null && sendMdOverride !== autoMd;
  // Today is OFF in the week plan and the coach hasn't picked a day by hand.
  const offToday = sendMdOverride === "AUTO" && autoOffDay;

  // Inside the Strength Training Intelligence hub the hub owns the page title — don't repeat it.
  const pathname = usePathname();
  const inHub = (pathname ?? "").startsWith("/coach/strength-hub");
  const todayLabel = new Date().toLocaleDateString(lang === "IS" ? "is-IS" : "en-GB", { weekday: "long", day: "numeric", month: "short" });
  const paletteCount = Object.values(paletteSlots).reduce((n, ids) => n + (ids?.length ?? 0), 0);

  // TODAY'S READ PER PLAYER — fetched with the same per-player route the team PDF uses (4 at a time),
  // for the send day + mode + block in force, so each row shows the decision, dose and main exercise
  // without opening it. The decision is the load engine's (snapshot.verdict) — never the readiness colour.
  const [daySum, setDaySum] = useState<Record<string, DaySum | "loading" | "error">>({});
  const [doseFilter, setDoseFilter] = useState<"full" | "light" | "skip" | null>(null);
  const blockKeyForSum = strengthPhase?.currentBlock?.goalKey ?? null;
  const blockPhaseForSum = strengthPhase?.currentBlock?.blockPhase ?? null;
  useEffect(() => {
    if (tab !== "send" || players.length === 0) return;
    let alive = true;
    (async () => {
      const sb = getSupabaseClient();
      const { data: sess } = await sb.auth.getSession();
      const token = sess?.session?.access_token;
      if (!token || !alive) return;
      const q = new URLSearchParams();
      if (sendMdOverride !== "AUTO") q.set("md", sendMdOverride.replace("MD-", ""));
      if (blockKeyForSum) { q.set("block", blockKeyForSum); if (blockPhaseForSum) q.set("phase", blockPhaseForSum); }
      q.set("mode", sendMode);
      const qs = q.toString() ? `?${q}` : "";
      setDaySum(Object.fromEntries(players.map((p) => [p.id, "loading" as const])));
      const queue = [...players];
      const worker = async () => {
        while (alive && queue.length) {
          const p = queue.shift()!;
          let val: DaySum | "error" = "error";
          try {
            const res = await fetch(`/api/coach/player/${p.id}/strength-session${qs}`, { headers: { Authorization: `Bearer ${token}` } });
            if (res.ok) {
              const j = await res.json();
              const snap = (j.snapshot ?? null) as PlayerStrengthSnapshot | null;
              const session = (j.session ?? null) as StrengthSession | null;
              const exCount = session ? session.blocks.reduce((n, b) => n + b.exercises.length, 0) : 0;
              const verdict = snap?.verdict ?? null;
              const injury = snap?.injuryStatus ?? null;
              const dose: DaySum["dose"] = !session || exCount === 0 || injury === "injured" || verdict === "RECOVERY" || verdict === "HOLD"
                ? "skip" : verdict === "MODIFIED" || verdict === "REDUCED" ? "light" : "full";
              const main = session?.blocks.find((b) => b.type === "COMPOUND" || b.type === "FRENCH_CONTRAST") ?? session?.blocks.find((b) => b.type !== "PREP" && b.type !== "MOBILITY") ?? null;
              const ex = main?.exercises[0] ?? null;
              val = { verdict, injury, dose, lift: dose === "skip" || !ex ? null : `${lang === "IS" ? ex.nameIS : ex.nameEN}${session ? ` · ${session.durationMin} ${lang === "IS" ? "mín" : "min"}` : ""}` };
            }
          } catch { /* row shows "–" */ }
          if (alive) setDaySum((prev) => ({ ...prev, [p.id]: val }));
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
    })();
    return () => { alive = false; };
  }, [tab, players, sendMdOverride, sendMode, blockKeyForSum, blockPhaseForSum, lang]);
  const sumValues = Object.values(daySum);
  const sumLoading = players.length > 0 && (sumValues.length === 0 || sumValues.some((v) => v === "loading"));
  const doseCounts = { full: 0, light: 0, skip: 0 };
  for (const v of sumValues) if (v && v !== "loading" && v !== "error") doseCounts[v.dose]++;
  const visibleRows = doseFilter ? filtered.filter((p) => { const d = daySum[p.id]; return d && d !== "loading" && d !== "error" && d.dose === doseFilter; }) : filtered;
  const decisionOf = (d: DaySum): { label: string; c: string } =>
    d.injury === "injured" || d.injury === "rehabilitation" ? { label: t("Injury / rehab", "Meiðsli / endurhæfing"), c: "#a83e28" }
    : d.verdict === "FULL" ? { label: t("Full", "Full"), c: "#1c7a4a" }
    : d.verdict === "MODIFIED" ? { label: t("Modified", "Breytt"), c: "#de9328" }
    : d.verdict === "REDUCED" ? { label: t("Reduced", "Minnkað"), c: "#de9328" }
    : d.verdict === "RECOVERY" ? { label: t("Recovery", "Endurheimt"), c: "#a83e28" }
    : d.verdict === "HOLD" ? { label: t("Hold", "Hlé"), c: "#a83e28" }
    : { label: t("No data today", "Engin gögn í dag"), c: "#94a3b8" };

  // Recipients for the bulk send: resolve the group selection to a concrete subset of players.
  const posGroups = useMemo(() => positionGroupsForSport(null), []);
  const recipientIds = useMemo<string[] | null>(() => {
    if (sendGroup === "all") return null; // null → whole team (route default)
    if (sendGroup === "custom") return [...customIds];
    return players.filter((p) => positionGroup(p.position, null) === sendGroup).map((p) => p.id);
  }, [sendGroup, customIds, players]);
  const recipientCount = recipientIds == null ? players.length : recipientIds.length;

  /** Bulk-send the prescribed strength session to the selected players (group / subset / whole team). */
  async function bulkSendToAll() {
    if (bulkSending) return;
    setBulkSending(true);
    setBulkResult(null);
    try {
      const sb = getSupabaseClient();
      const { data: sess } = await sb.auth.getSession();
      const token = sess?.session?.access_token;
      if (!token) {
        setBulkSending(false);
        return;
      }
      // The live send uses its OWN control, defaulting to Auto (week_plans via
      // fetchMdContext on the server). It must NOT inherit the PDF-preview dropdown.
      const mdParam =
        sendMdOverride === "AUTO" ? undefined :
        sendMdOverride.startsWith("MD+") ? sendMdOverride.replace("MD", "") : // MD+2 → "+2"
        sendMdOverride.replace("MD-", "");                                    // MD-4 → "4"
      const res = await fetch("/api/coach/team/send-strength-sessions", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          md: mdParam,
          note: bulkNote.trim() || undefined,
          lang,
          mode: sendMode,
          // Omit for the whole team; a position group or hand-picked subset sends to just those.
          playerIds: recipientIds ?? undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBulkResult({ sent: 0, skipped: 0, failed: recipientCount });
        return;
      }
      setBulkResult({
        sent: Number(json.sent ?? 0),
        skipped: Number(json.skipped ?? 0),
        failed: Number(json.failed ?? 0),
        offDay: json.offDay === true,
      });
      setBulkNote("");
      setShowBulkConfirm(false);
    } finally {
      setBulkSending(false);
    }
  }

  /** Persist the current mode as the team default (still overridable per send). */
  async function saveTeamDefault() {
    if (savingDefault) return;
    setSavingDefault(true);
    setDefaultSaved(false);
    try {
      const sb = getSupabaseClient();
      const token = (await sb.auth.getSession()).data.session?.access_token;
      if (!token) return;
      const res = await fetch("/api/coach/team/strength-send-mode", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ mode: sendMode }),
      });
      if (res.ok) { setTeamMode(sendMode); setDefaultSaved(true); setTimeout(() => setDefaultSaved(false), 2500); }
    } finally {
      setSavingDefault(false);
    }
  }

  /** Opt in / out of the daily automatic send (no coach click) for this team. */
  async function toggleAutoSend(next: boolean) {
    if (savingAuto) return;
    setSavingAuto(true);
    const prev = autoSend;
    setAutoSend(next); // optimistic
    try {
      const sb = getSupabaseClient();
      const token = (await sb.auth.getSession()).data.session?.access_token;
      if (!token) { setAutoSend(prev); return; }
      const res = await fetch("/api/coach/team/strength-send-mode", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ autoSend: next }),
      });
      if (!res.ok) setAutoSend(prev);
    } catch {
      setAutoSend(prev);
    } finally {
      setSavingAuto(false);
    }
  }

  /** Add / remove an exercise from a palette slot (local, saved on click of Save). */
  function togglePaletteExercise(slot: PaletteSlot, id: string) {
    setPaletteSaved(false);
    setPaletteSlots((prev) => {
      const cur = prev[slot] ?? [];
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      return { ...prev, [slot]: next };
    });
  }

  /** Persist the team palette. */
  async function savePalette() {
    if (savingPalette) return;
    setSavingPalette(true);
    setPaletteSaved(false);
    try {
      const sb = getSupabaseClient();
      const token = (await sb.auth.getSession()).data.session?.access_token;
      if (!token) return;
      const res = await fetch("/api/coach/team/strength-palette", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ slots: paletteSlots }),
      });
      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        setPaletteSlots((json.slots ?? paletteSlots) as PaletteSlots);
        setPaletteSaved(true);
        setTimeout(() => setPaletteSaved(false), 2500);
      }
    } finally {
      setSavingPalette(false);
    }
  }

  /** Set the method for one MD day (or clear it back to default). */
  function setStructure(md: string, key: StructureKey | "rest" | "") {
    setStructuresSaved(false);
    setMdStructures((prev) => {
      const next = { ...prev };
      if (key === "") delete next[md as keyof MdStructures];
      else next[md as keyof MdStructures] = key;
      return next;
    });
  }

  /** Reps a set for a heavy MD day; "" = the method's own. */
  function setRepsPerSet(md: MdContext, value: string) {
    setStructuresSaved(false);
    setMdRepsPerSet((prev) => {
      const next = { ...prev };
      const n = Number(value);
      if ((REPS_PER_SET_CHOICES as readonly number[]).includes(n)) next[md] = n as RepsPerSet;
      else delete next[md];
      return next;
    });
  }

  /** Persist the team MD→structure map. */
  async function saveStructures() {
    if (savingStructures) return;
    setSavingStructures(true);
    setStructuresSaved(false);
    try {
      const sb = getSupabaseClient();
      const token = (await sb.auth.getSession()).data.session?.access_token;
      if (!token) return;
      const res = await fetch("/api/coach/team/strength-palette", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ mdStructures, noMatchWeek, mdRepsPerSet }),
      });
      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        setMdStructures((json.mdStructures ?? mdStructures) as MdStructures);
        setNoMatchWeek((json.noMatchWeek ?? noMatchWeek) as NoMatchWeek);
        setMdRepsPerSet((json.mdRepsPerSet ?? mdRepsPerSet) as MdRepsPerSet);
        setStructuresSaved(true);
        setTimeout(() => setStructuresSaved(false), 2500);
      }
    } finally {
      setSavingStructures(false);
    }
  }

  /** Fetch the prescribed session for every player in parallel, then build
   *  the team PDF locally (shared PDF kit) and trigger a download. */
  async function buildAndDownloadPdf() {
    if (pdfBuilding) return;
    setPdfBuilding(true);
    try {
      const sb = getSupabaseClient();
      const { data: sess } = await sb.auth.getSession();
      const token = sess?.session?.access_token;
      if (!token) {
        setPdfBuilding(false);
        return;
      }
      const qs = pdfMdContext === "AUTO" ? "" : `?md=${pdfMdContext.replace("MD-", "")}`;
      const results = await Promise.all(
        players.map(async (p) => {
          try {
            const res = await fetch(`/api/coach/player/${p.id}/strength-session${qs}`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) return { playerName: p.full_name, session: null as StrengthSession | null };
            const json = await res.json();
            return { playerName: p.full_name, session: (json.session ?? null) as StrengthSession | null };
          } catch {
            return { playerName: p.full_name, session: null as StrengthSession | null, error: "Fetch failed" };
          }
        })
      );
      const todayIso = new Date().toISOString().slice(0, 10);
      const data: StrengthSessionPdfData = {
        teamName,
        date: todayIso,
        mdContextRequested: pdfMdContext === "AUTO" ? "Auto-detected" : pdfMdContext,
        sessions: results,
      };
      // Shared PDF kit: brand fonts with a Helvetica fallback, same filename as before.
      const blob = await renderPdfBlob(() => <StrengthSessionPdf data={data} />);
      saveBlob(blob, `MicroPulse-Strength-${teamName.replace(/\s+/g, "_")}-${todayIso}.pdf`);
    } finally {
      setPdfBuilding(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6" style={{ color: "#14181c" }}>
      {/* 1 — DAY BAR: what today is + where it comes from, and the Today / Week switch */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className={EYEBROW}>{t("Strength", "Styrkur")} · {t("Daily session", "Æfing dagsins")}</span>
            {!inHub && <h1 className="sr-only">{t("Daily session", "Æfing dagsins")}</h1>}
            <div className="font-display text-[28px] font-extrabold tracking-tight text-[#14181c] md:text-[32px]">{todayLabel} · {offToday ? t("Day off", "Frídagur") : sendMdLabel}</div>
            <div className="text-[14px] text-[#3c4047]">{offToday
              ? t("Day off in this week's plan — no automatic send today.", "Frídagur í vikuplaninu — engin sjálfvirk sending í dag.")
              : noMatchToday
                ? t("No match within 5 days — from your weekday plan for weeks without a match.", "Enginn leikur innan 5 daga — úr vikuplaninu þínu fyrir vikur án leiks.")
              : sendMdOverride === "AUTO" ? t("Auto — from this week's plan", "Sjálfvirkt úr vikuáætlun") : t("Manual day override", "Handvirk yfirskrift á degi")}</div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
          <CoachTutorialButton slug="strength-build" />
          <div className="inline-flex rounded-full bg-[#ebe8e0] p-1" role="tablist" aria-label={t("Strength planning", "Styrktarskipulag")}>
            {([["send", t("Today", "Í dag")], ["week", t("Week planner", "Vikuáætlun")]] as const).map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => selectTab(key)}
                className={`h-9 rounded-full px-4 text-[13px] font-semibold ${tab === key ? "bg-[#2740e6] text-white" : "text-[#3c4047] hover:text-[#14181c]"}`}>
                {label}
              </button>
            ))}
          </div>
          </div>
        </div>
        {/* Season-phase + in-season-mode context — ties this per-day builder to the Periodization Hub.
            Collapsible: the summary shows phase + current block at a glance; the full scheme, the
            change-per-block link and the preview toggle live inside the expand to save vertical space. */}
        {strengthPhase && (
          <details className="group rounded-2xl bg-[#f1edf9] text-[13px] text-[#3d2f66]">
            <summary className={`${SUMMARY} px-4 py-3`}>
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#7a5cc4]" />
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#5a4b85]">{t("phase", "fasi")}</span>
              <span className="min-w-0 flex-1 truncate">
                <span className="font-semibold text-slate-900">{lang === "IS" ? strengthPhase.phaseGoal.is : strengthPhase.phaseGoal.en}</span>
                {strengthPhase.currentBlock && (
                  <>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="font-semibold text-[#7a5cc4]">{lang === "IS" ? strengthPhase.currentBlock.quality.is : strengthPhase.currentBlock.quality.en}</span>
                  </>
                )}
              </span>
              <span className="ml-auto shrink-0 text-[12px] text-[#5a4b85]"><span className="group-open:hidden">{t("Show details ▾", "Sýna nánar ▾")}</span><span className="hidden group-open:inline">{t("Hide ▴", "Fela ▴")}</span></span>
            </summary>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 pb-4 leading-relaxed">
            <span className="text-slate-500">{lang === "IS" ? strengthPhase.phaseIntensity.is : strengthPhase.phaseIntensity.en}</span>
            {/* MESO — the current block's strength scheme (the Periodization Hub's block lane, here). */}
            {strengthPhase.currentBlock && (
              <span className="w-full border-t border-[#7a5cc4]/15 pt-2 mt-1">
                <span className="rounded bg-[#7a5cc4]/10 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#7a5cc4]">{t("This block", "Þessi blokk")}</span>
                <span className="ml-2 font-semibold text-slate-900">{lang === "IS" ? strengthPhase.currentBlock.phaseLabel.is : strengthPhase.currentBlock.phaseLabel.en}</span>
                <span className="mx-1.5 text-slate-300">→</span>
                <span className="font-semibold text-[#7a5cc4]">{lang === "IS" ? strengthPhase.currentBlock.quality.is : strengthPhase.currentBlock.quality.en}</span>
                <span className="mx-1.5 text-slate-500">·</span>
                <span className="font-medium text-slate-700">{lang === "IS" ? strengthPhase.currentBlock.pct1rm.is : strengthPhase.currentBlock.pct1rm.en}</span>
                <span className="block text-slate-600">{lang === "IS" ? strengthPhase.currentBlock.scheme.is : strengthPhase.currentBlock.scheme.en}</span>
                <span className="mt-0.5 block text-[11px] text-slate-500">
                  <CiteRefs text={strengthPhase.currentBlock.cite} is={lang === "IS"} />
                  <span className="mx-1">·</span>
                  <Link href="/coach/periodization-hub?tab=season" className="font-semibold text-[#2740e6] hover:underline">{t("Block map →", "Blokka-kort →")}</Link>
                </span>
              </span>
            )}
            {strengthPhase.phase !== "offseason" && (
              <span className="w-full text-slate-600">
                {strengthPhase.inSeasonMode === "traditional"
                  ? t("This block: Traditional — concentrate the week onto the lift days you pick; the rest are Off.", "Þessi blokk: Hefðbundið — einbeittu vikunni á lyftidagana sem þú velur; hinir eru Off.")
                  : t("This block: Micro-dose — strength distributed across the training week (the default).", "Þessi blokk: Micro-dose — styrkur dreifður yfir æfingavikuna (sjálfgefið).")}{" "}
                <Link href="/coach/strength-hub?tab=rules" className="font-semibold text-[#2740e6] hover:underline">{t("Change per block →", "Breyta per blokk →")}</Link>
              </span>
            )}
            {strengthPhase.phase !== "preseason" && (
              <label className="w-full flex items-center gap-2 text-slate-600">
                <input
                  type="checkbox"
                  checked={previewPreseason}
                  onChange={(e) => setPreviewPreseason(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#7a5cc4] focus:ring-[#7a5cc4]"
                />
                <span>
                  {t("Preview next pre-season emphasis", "Forskoða áherslu fyrir næsta undirbúning")}
                  <span className="ml-1 text-slate-500">{t("— show each player's starting emphasis as a plan (not in effect yet).", "— sýnir upphafsáherslu hvers leikmanns sem áætlun (ekki virkt enn).")}</span>
                </span>
              </label>
            )}
            {strengthPhase.phase === "preseason" && (
              <span className="w-full text-slate-600">
                {t("Pre-season — the per-player starting emphasis (hypertrophy / max strength / power) is on the Periodization Hub.", "Undirbúningur — per-leikmanns upphafsáhersla (hypertrophy / hámarksstyrkur / afl) er á Tímabilsskipulagi.")}{" "}
                <Link href="/coach/periodization-hub?tab=players" className="font-semibold text-[#2740e6] hover:underline">{t("Players →", "Leikmenn →")}</Link>
              </span>
            )}
          </div>
          </details>
        )}
      </section>

      {tab === "week" ? (
        <Suspense fallback={<div className="p-8 text-sm text-slate-500">{t("Loading…", "Hleð…")}</div>}>
          <TrainingProgrammeBody />
        </Suspense>
      ) : (
      <>
      {/* 2 — VERDICT + how the squad splits today (click a tile to filter the list) */}
      <section className="space-y-3">
        <p className="font-display text-[22px] font-bold tracking-tight text-[#14181c]">
          {sumLoading
            ? t("Building today's sessions…", "Sæki æfingar dagsins…")
            : offToday
              ? t("Today is a day off in the week plan: no strength session goes out unless you send one.", "Í dag er frídagur í vikuplaninu: engin styrktaræfing fer út nema þú sendir hana.")
              : noMatchToday === "rest"
                ? t("Today is a rest day in your weekday plan for weeks without a match: no strength session today.", "Í dag er hvíldardagur í vikuplaninu fyrir vikur án leiks: engin styrktaræfing í dag.")
              : t(`Today (${sendMdLabel}): ${doseCounts.full} get the full session, ${doseCounts.light} a lighter one, ${doseCounts.skip} skip.`, `Í dag (${sendMdLabel}): ${doseCounts.full} fá fulla æfingu, ${doseCounts.light} létta og ${doseCounts.skip} sleppa.`)}
          {bulkResult ? <span className="text-[#1c7a4a]"> {t(`Sent to ${bulkResult.sent}.`, `Sent á ${bulkResult.sent}.`)}</span> : null}
        </p>
        {offToday && !sumLoading ? (
          <p className="text-[14px] text-[#3c4047]">{t(
            `If you send by hand (${sendMdLabel}): ${doseCounts.full} get the full session, ${doseCounts.light} a lighter one, ${doseCounts.skip} skip. Each session then says the day is off in the plan.`,
            `Ef þú sendir handvirkt (${sendMdLabel}): ${doseCounts.full} fá fulla æfingu, ${doseCounts.light} létta og ${doseCounts.skip} sleppa. Hver æfing segir þá að dagurinn sé frídagur í planinu.`,
          )}</p>
        ) : null}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3" role="group" aria-label={t("Filter by dose", "Sía eftir skammti")}>
          {(["full", "light", "skip"] as const).map((k) => {
            const m = DOSE_META[k]; const on = doseFilter === k;
            return (
              <button key={k} type="button" aria-pressed={on} onClick={() => setDoseFilter(on ? null : k)}
                className="flex flex-col gap-2 rounded-2xl border-2 bg-white p-4 text-left shadow-card"
                style={{ borderColor: on ? m.dot : "transparent" }}>
                <span className="flex items-center gap-2 text-[14px] font-semibold text-[#14181c]"><span className="h-2.5 w-2.5 rounded-full" style={{ background: m.dot }} />{t(m.tileEn, m.tileIs)}</span>
                <span className="font-display text-[34px] font-extrabold leading-none text-[#14181c]">{sumLoading ? "…" : doseCounts[k]}</span>
                <span className="block text-[13px] text-[#5d6168]">{t(m.subEn, m.subIs)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Left/right gaps wait for the coach's one tap before the lift changes (brief §4b). */}
      <AsymmetryReviewCard lang={lang === "IS" ? "IS" : "EN"} />

      {/* 3 — SEND: the day's one action */}
      <section className={`${CARD} space-y-4`}>
        <div className="flex flex-col gap-1">
          <span className={EYEBROW}>{t("Send", "Senda")}</span>
          <h2 className={H2}>{t("Send today's session", "Senda æfingu dagsins")}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 border-b border-[#ece9e1] pb-4">
          <StrengthSendModePicker
            lang={lang === "IS" ? "IS" : "EN"}
            mode={sendMode}
            teamMode={teamMode}
            onMode={setSendMode}
            onSaveDefault={saveTeamDefault}
            saving={savingDefault}
            saved={defaultSaved}
          />
          {sendMode === "standard" && hasActiveCustom === false && upcomingBlock && (
            <div className="flex w-full items-start gap-2.5 rounded-xl bg-[#eef1fe] px-3.5 py-2.5 text-[13px] text-[#1b2fb3]">
              <span className={`${NOTE_DOT} bg-[#2740e6]`} />
              <span>
              {t(
                `Your Custom Programme starts ${upcomingBlock.start} (runs to ${upcomingBlock.end}) — today is before it, so there's no session to send yet. It delivers automatically once its week begins.`,
                `Æfingakerfið þitt byrjar ${upcomingBlock.start} (til ${upcomingBlock.end}) — í dag er á undan því, svo það er engin æfing til að senda strax. Það afhendist sjálfkrafa þegar vikan hefst.`,
              )}
              </span>
            </div>
          )}
          {sendMode === "standard" && hasActiveCustom === false && !upcomingBlock && (
            <div className={NOTE_AMBER}>
              <span className={`${NOTE_DOT} bg-[#de9328]`} />
              <span>
              {t(
                "No active Custom Programme. In Standard, players would get a generic built-in template (your palette isn't used), and auto-send skips them. Build & activate one in ",
                "Ekkert virkt æfingakerfi. Í Standard fengju leikmenn generic innbyggt sniðmát (palette-ið þitt er ekki notað), og auto-send sleppir þeim. Búðu til og virkjaðu eitt í ",
              )}
              <Link href="/coach/strength-hub?tab=custom" className="font-semibold text-[#8a5a12] underline">
                {t("Custom Training Programmes", "Sérsniðin æfingakerfi")}
              </Link>.
              </span>
            </div>
          )}
          {/* Individualised only reaches the player when SENT (the view-time fallback is the generic
              standard template, not the palette-driven individualised build). Nudge to turn on Auto-send. */}
          {sendMode !== "standard" && !autoSend && (
            <div className={NOTE_AMBER}>
              <span className={`${NOTE_DOT} bg-[#de9328]`} />
              <span>
              {t(
                "In Individualised mode, players only get their individualised session when it's sent. Turn on Auto-send below (or press Send each strength day) — without a send, their Today shows the generic built-in template instead, not their palette-driven individualised session.",
                "Í Individualised fá leikmenn einstaklingsmiðuðu æfinguna sína aðeins þegar hún er send. Hakaðu við Auto-send hér fyrir neðan (eða ýttu á Send á hverjum styrktardegi) — án sendingar sýnir „Today“ hjá þeim generic innbyggt sniðmát í staðinn, ekki einstaklingsmiðuðu æfinguna.",
              )}
              </span>
            </div>
          )}
          {/* Opt-in: fully automatic morning send (no click) in the mode above. */}
          <label className="flex w-full items-start gap-3 rounded-xl bg-[#f7f5f0] px-3.5 py-3 text-[13px] text-[#5d6168]">
            <input type="checkbox" checked={autoSend} disabled={savingAuto} onChange={(e) => toggleAutoSend(e.target.checked)} className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[#2740e6]" />
            <span>
              <strong className="text-[#14181c]">{t("Auto-send every morning (opt-in)", "Sjálf-senda á hverjum morgni (valfrjálst)")}</strong>{" "}
              {t(
                "Each active player is sent their session automatically on strength days — no click. It never overwrites a session you already sent that day, and you can re-send / override or switch it off anytime.",
                "Hver virkur leikmaður fær æfinguna sjálfkrafa á styrktardögum — enginn smellur. Það yfirskrifar aldrei æfingu sem þú hefur þegar sent þann dag, og þú getur endursent / hnekkt eða slökkt hvenær sem er.",
              )}
            </span>
          </label>
        </div>
        <div className="space-y-3">
        {/* Live-send MD — its OWN control, Auto by default (this week's plan).
            Separate from the PDF-context dropdown above. */}
        <div className="flex flex-wrap items-center gap-2.5 text-[13px]">
          <label htmlFor="send-day" className="w-24 font-semibold text-[#14181c]">{t("Send day:", "Sendingardagur:")}</label>
          <select
            id="send-day"
            value={sendMdOverride}
            onChange={(e) => setSendMdOverride(e.target.value as MdContext | "AUTO")}
            className={`${FIELD} flex-1 sm:max-w-sm`}
          >
            <option value="AUTO">{t(`Auto — from this week's plan${autoMd ? ` (${autoMd})` : ""}`, `Sjálfvalið — úr vikuplani${autoMd ? ` (${autoMd})` : ""}`)}</option>
            <option value="MD-5">MD-5</option>
            <option value="MD-4">MD-4</option>
            <option value="MD-3">MD-3</option>
            <option value="MD-2">MD-2</option>
            <option value="MD-1">MD-1</option>
            <option value="MD+1">MD+1</option>
            <option value="MD+2">MD+2</option>
            <option value="MD+3">MD+3</option>
            <option value="MD+4">MD+4</option>
          </select>
          {sendMdOverride === "AUTO" && autoNoMatchDay && sendMode !== "standard" ? (
            <span className="rounded-full bg-[#f7f5f0] px-3 py-1 font-medium text-[#3c4047]" data-testid="send-day-no-match">
              {autoNoMatchDay === "rest"
                ? t("No match this week: today is rest (no strength session)", "Enginn leikur í vikunni: hvíld í dag (engin styrktaræfing)")
                : t(`No match this week: today is a ${NO_MATCH_DAY_LABEL[autoNoMatchDay].en.toLowerCase()}`, `Enginn leikur í vikunni: ${NO_MATCH_DAY_LABEL[autoNoMatchDay].is.toLowerCase()} í dag`)}
            </span>
          ) : null}
          {sendMdMismatch ? (
            <span className="rounded-full bg-[#fdf3e2] px-3 py-1 font-medium text-[#8a5a12]">
              {t(`Overriding the schedule — plan says ${autoMd}, you selected ${sendMdOverride}`, `Yfirskrifar vikuplan — plan segir ${autoMd}, þú valdir ${sendMdOverride}`)}
            </span>
          ) : null}
        </div>
        {/* Recipients — whole team, a position group, or a hand-picked subset. */}
        <div className="flex flex-wrap items-center gap-2.5 text-[13px]">
          <label htmlFor="send-group" className="w-24 font-semibold text-[#14181c]">{t("Recipients:", "Viðtakendur:")}</label>
          <select
            id="send-group"
            value={sendGroup}
            onChange={(e) => setSendGroup(e.target.value)}
            className={`${FIELD} flex-1 sm:max-w-sm`}
          >
            <option value="all">{t(`Whole team (${players.length})`, `Allt liðið (${players.length})`)}</option>
            {posGroups.map((g) => {
              const cnt = players.filter((p) => positionGroup(p.position, null) === g.key).length;
              return cnt > 0 ? <option key={g.key} value={g.key}>{(lang === "IS" ? g.is : g.en)} ({cnt})</option> : null;
            })}
            <option value="custom">{t("Pick players…", "Velja leikmenn…")}</option>
          </select>
          {sendGroup !== "all" ? (
            <span className="text-[#5d6168]">{recipientCount} {t("selected", "valdir")}</span>
          ) : null}
        </div>
        {sendGroup === "custom" ? (
          <div className="max-h-48 overflow-y-auto rounded-xl border border-[#ece9e1] bg-[#f7f5f0] p-3">
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {players.map((p) => (
                <label key={p.id} className="flex min-h-8 items-center gap-2 text-[13px] text-[#14181c]">
                  <input
                    type="checkbox"
                    checked={customIds.has(p.id)}
                    onChange={(e) => setCustomIds((prev) => { const n = new Set(prev); if (e.target.checked) n.add(p.id); else n.delete(p.id); return n; })}
                  />
                  {p.full_name}
                </label>
              ))}
            </div>
          </div>
        ) : null}
        {!showBulkConfirm ? (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div className="min-w-0 flex-1 text-[13px] text-[#3c4047]">
              <strong>{sendGroup === "all" ? t("Send to whole team:", "Senda á allt liðið:") : t("Send to selected:", "Senda á valda:")}</strong>{" "}
              {t(
                `Push today's ${sendMdLabel} session into ${sendGroup === "all" ? "every active player's app" : `${recipientCount} player${recipientCount === 1 ? "" : "s"}' app`}.`,
                `Pusha ${sendMdLabel} æfingu dagsins í app ${sendGroup === "all" ? "allra virkra leikmanna" : `${recipientCount} leikmanna`}.`,
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowBulkConfirm(true)}
              disabled={recipientCount === 0 || bulkSending}
              className={`ml-auto ${BTN_PRIMARY}`}
            >
              {t(`Send to ${recipientCount}`, `Senda á ${recipientCount}`)}
            </button>
          </div>
        ) : (
          <div className="space-y-3 rounded-xl border border-[#c9d0fb] bg-[#f3f5ff] p-4">
            <p className="text-[14px] font-semibold text-[#14181c]">
              {t(
                `Send the ${sendMdLabel} session${sendMdOverride === "AUTO" ? " (from this week's plan)" : " (manual override)"} to ${recipientCount} ${sendGroup === "all" ? "active players" : "selected players"}? Each gets a push notification + in-app message.`,
                `Senda ${sendMdLabel} æfinguna${sendMdOverride === "AUTO" ? " (úr vikuplani)" : " (handvirk yfirskrift)"} á ${recipientCount} ${sendGroup === "all" ? "virka leikmenn" : "valda leikmenn"}? Hver fær push tilkynningu + skilaboð í appinu.`,
              )}
            </p>
            <textarea
              value={bulkNote}
              onChange={(e) => setBulkNote(e.target.value.slice(0, 280))}
              rows={3}
              placeholder={t(
                "Optional team-wide note (e.g. 'Run this after the field session today').",
                "Valfrjáls liðs-athugasemd (t.d. 'Keyrðu þetta eftir velli æfinguna í dag').",
              )}
              className="w-full rounded-[10px] border border-[#d9d5ca] bg-white px-3 py-2.5 text-[14px] placeholder:text-[#8b8f96] focus:outline-none focus:ring-2 focus:ring-[#2740e6]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={bulkSendToAll}
                disabled={bulkSending}
                className={BTN_PRIMARY}
              >
                {bulkSending ? t("Sending…", "Sendi…") : t(`Confirm — send to ${recipientCount}`, `Staðfesta — senda á ${recipientCount}`)}
              </button>
              <button
                type="button"
                onClick={() => { setShowBulkConfirm(false); setBulkNote(""); }}
                className={BTN_SECONDARY}
              >
                {t("Cancel", "Hætta við")}
              </button>
            </div>
          </div>
        )}
        {bulkResult && (
          <div className="rounded-xl bg-[#e8f3ec] px-3.5 py-2.5 text-[13px] text-[#145a37]">
            <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#1c7a4a] align-middle" />
            <span className="font-semibold">{t(
              `Sent ${bulkResult.sent} · Skipped ${bulkResult.skipped} · Failed ${bulkResult.failed}`,
              `Sent ${bulkResult.sent} · Sleppt ${bulkResult.skipped} · Mistókst ${bulkResult.failed}`,
            )}</span>
            {bulkResult.skipped > 0 && (
              <span className="ml-1 text-[#1c7a4a]">
                {t(
                  "(skipped = off-day, injured, or RECOVERY verdict — handled elsewhere)",
                  "(sleppt = off-day, meidd(ur), eða RECOVERY verdict — höndlað annars staðar)",
                )}
              </span>
            )}
            {bulkResult.offDay && (
              <div className="mt-1 text-[#8a5a12]">
                {t("Today is a day off in the week plan. Sent because you chose to; each session says so.",
                  "Dagurinn er frídagur í vikuplaninu. Sent af því þú valdir það; hver æfing segir frá því.")}
              </div>
            )}
          </div>
        )}
        </div>
      </section>

      {/* 4 — TEAM SET-UP: the exercise palette + the per-MD structure (feeds individualised / auto sends) */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-card">
        <div className="flex flex-col gap-1 px-5 pt-5 sm:px-6 sm:pt-6">
          <span className={EYEBROW}>{t("Team set-up", "Uppsetning liðsins")}</span>
          <h2 className={H2}>{t("What the team trains", "Hvað liðið æfir")}</h2>
          <span className="text-[13px] text-[#5d6168]">{t("Used by individualised (and auto) sends. Standard delivers the Custom Programme.", "Notað þegar sent er einstaklingsmiðað (og sjálfvirkt). Staðlað sendir Sérsniðna æfingakerfið.")}</span>
        </div>
        <div role="tablist" aria-label={t("Team set-up", "Uppsetning liðsins")} className="mt-3 flex gap-1 border-b border-[#e3dfd5] px-4 sm:px-5">
          {([["palette", `${t("Exercise palette", "Æfingasafn")} (${paletteCount})`], ["structure", t("Structure per MD day", "Uppsetning per MD-dag")]] as const).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={setupTab === k} onClick={() => setSetupTab(k)}
              className={`h-11 px-3.5 text-[14px] font-semibold ${setupTab === k ? "text-[#14181c] shadow-[inset_0_-2px_0_#2740e6]" : "text-[#5d6168] hover:text-[#14181c]"}`}>{label}</button>
          ))}
        </div>
        <div className="p-5 sm:p-6">
          {setupTab === "palette" ? (
            <>
                <p className="text-[14px] text-[#3c4047]">{t("The exercises the system may choose from. Players' own picks also come only from this list.", "Æfingarnar sem kerfið má velja úr. Val leikmanna kemur líka aðeins úr þessum lista.")}</p>
                <details className="group mt-2 rounded-xl bg-[#f7f5f0] px-3.5 py-2.5">
                <summary className={`${SUMMARY} text-[13px] font-semibold text-[#14181c]`}>{t("How this works", "Hvernig þetta virkar")} <span className="text-[#5d6168] group-open:rotate-180">▾</span></summary>
                <p className="mt-2 text-[13px] leading-relaxed text-[#3c4047]">
                  {t(
                    "Pick the power/explosive and strength exercises the individualised (and auto) session may prescribe — the system builds each player's session from THIS pool. Pick both a unilateral and a bilateral lower-body option: the engine chooses between them per player from their symmetry. Leave a slot empty to fall back to the built-in default. This pool drives the individualised build; Standard mode instead delivers your Custom Programme (or the built-in MD template).",
                    "Veldu afl-/sprengikrafts- og styrktaræfingarnar sem einstaklingsmiðaða (og sjálfvirka) æfingin má nota — kerfið byggir æfingu hvers leikmanns úr ÞESSU safni. Veldu bæði einhliða og tvíhliða valkost fyrir neðri líkama: kerfið velur á milli þeirra fyrir hvern leikmann út frá symmetríu hans. Skildu reit eftir tóman til að nota sjálfgefna sniðmátið. Þetta safn drífur einstaklingsmiðuðu uppbygginguna; Staðlaði hátturinn afhendir þess í stað æfingakerfið þitt (eða innbyggt MD-sniðmát).",
                  )}
                </p>
                </details>
                <div className="mt-4 divide-y divide-[#ece9e1]">
                  {slotOptions.map((grp) => {
                    const chosen = new Set(paletteSlots[grp.slot] ?? []);
                    return (
                      <div key={grp.slot} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-baseline sm:gap-4">
                        <div className="shrink-0 text-[14px] font-semibold text-[#14181c] sm:w-44">
                          {t(grp.label.en, grp.label.is)}
                          <span className="ml-1 font-normal text-[#5d6168]">{chosen.size > 0 ? `· ${chosen.size}` : ""}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap gap-1.5">
                          {grp.options.map((opt) => {
                            const on = chosen.has(opt.id);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => togglePaletteExercise(grp.slot, opt.id)}
                                aria-pressed={on}
                                className={`min-h-9 rounded-full border px-3 py-1.5 text-[13px] font-medium transition ${
                                  on
                                    ? "border-[#2740e6] bg-[#2740e6] text-white"
                                    : "border-dashed border-[#c9c5ba] bg-white text-[#5d6168] hover:border-[#2740e6] hover:text-[#14181c]"
                                }`}
                              >
                                {t(opt.nameEN, opt.nameIS)}
                              </button>
                            );
                          })}
                          {grp.options.length === 0 && (
                            <span className="text-[13px] text-[#5d6168]">{t("No library exercises for this slot.", "Engar æfingar í safninu fyrir þennan reit.")}</span>
                          )}
                        </div>
                        {grp.options.filter((o) => o.primer).map((o) => (
                          <p key={o.id} className={`mt-1.5 text-[12px] leading-relaxed ${chosen.has(o.id) ? "text-[#3c4047]" : "text-[#5d6168]"}`}>
                            {t(o.primer!.en, o.primer!.is)}
                          </p>
                        ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex items-center justify-end gap-3">
                  {paletteSaved && <span className="text-[13px] font-medium text-[#1c7a4a]">{t("✓ Saved", "✓ Vistað")}</span>}
                  <button
                    type="button"
                    onClick={savePalette}
                    disabled={savingPalette}
                    className={BTN_PRIMARY}
                  >
                    {savingPalette ? t("Saving…", "Vista…") : t("Save palette", "Vista safn")}
                  </button>
                </div>
            </>
          ) : structureOptions.length > 0 ? (
            <>
                {structureOptions.length > 0 && (
                  <div>
                    <p className="text-[14px] text-[#3c4047]">{t("Which kind of session each day before and after a match gets, and how it steps down for players who are not fully ready.", "Hvers konar æfingu hver dagur fyrir og eftir leik fær, og hvernig hún léttist hjá leikmönnum sem eru ekki fullklárir.")}</p>
                    <details className="group mt-2 mb-4 rounded-xl bg-[#f7f5f0] px-3.5 py-2.5">
                    <summary className={`${SUMMARY} text-[13px] font-semibold text-[#14181c]`}>{t("How this works", "Hvernig þetta virkar")} <span className="text-[#5d6168] group-open:rotate-180">▾</span></summary>
                    <div className="mt-2 space-y-2 text-[13px] leading-relaxed text-[#3c4047]">
                    <p>
                      {t(
                        "Tie a training method to each day — the individualised (and auto) session lays that method out from your palette. MD-5 / MD-4 are the development days (strength & power); MD-3 adds power; MD-2 / MD-1 offer velocity/explosive methods (power contrast, potentiation cluster) that stay light + fast near the match. The recovery side rebuilds progressively: MD+1 adapts to each player's match minutes automatically (60+ min → protective isometrics for the legs plus fresh upper-body strength; under 30 min or a DNP → a real strength session for the missed load) — so a method you set on MD+1 applies ONLY to players who didn't play; anyone who played keeps the mandatory recovery. MD+2 (moderate), MD+3 (fuller) and MD+4 (full development) add a rebuild session only when you choose a method (Default = rest). A low-fatigue \"Yielding isometric\" (hold) option — best for muscle/tissue — is available on the development and rebuild days. Leave a day on Default to keep its built-in structure.",
                        "Tengdu æfingaaðferð við hvern dag — einstaklingsmiðaða (og sjálfvirka) æfingin raðar þeirri aðferð úr palette-inu þínu. MD-5 / MD-4 eru þróunardagarnir (styrkur & afl); MD-3 bætir við afli; MD-2 / MD-1 bjóða hraða-/sprengikrafts-aðferðir (afl-contrast, potentiation cluster) sem haldast léttar + hraðar nálægt leik. Batahliðin byggist upp stig af stigi: MD+1 aðlagast leikmínútum hvers leikmanns sjálfkrafa (60+ mín → verndandi ísómetría fyrir fæturna auk óþreytts efri-líkama styrks; undir 30 mín eða DNP → alvöru styrktaræfing fyrir álagið sem tapaðist) — svo aðferð sem þú setur á MD+1 á AÐEINS við leikmenn sem spiluðu ekki; allir sem spiluðu halda skyldu-endurheimtinni. MD+2 (hóflegt), MD+3 (fyllra) og MD+4 (full þróun) bæta við æfingu aðeins þegar þú velur aðferð (Sjálfgefið = hvíld). Létt \"Yielding ísómetría\" (hald) — best fyrir vöðva/vef — er í boði á þróunar- og bata-dögunum. Skildu dag eftir á Sjálfgefið til að halda innbyggðu uppsetningunni.",
                      )}
                    </p>
                    <p>
                      {strengthPhase?.inSeasonMode === "traditional"
                        ? t(
                            "This block is set to TRADITIONAL — concentrate the week onto 1–4 lift days and mark the others \"Off / rest\". An Off day delivers no strength session (the player simply has no lift that day). Pick your lift days below and set the rest to Off.",
                            "Þessi blokk er stillt á HEFÐBUNDIÐ — einbeittu vikunni á 1–4 lyftidaga og merktu hina \"Off / hvíld\". Off-dagur skilar engri styrktaræfingu (leikmaður fær einfaldlega enga lyftu þann dag). Veldu lyftidagana hér að neðan og settu hina á Off.",
                          )
                        : t(
                            "This block is MICRO-DOSE — strength spread across the MD week (the default). Set a method on the days you want; you can still mark any day \"Off / rest\" to skip its session. Switch a block to Traditional on the Training principles tab.",
                            "Þessi blokk er MICRO-DOSE — styrkur dreifður yfir MD-vikuna (sjálfgefið). Settu aðferð á dagana sem þú vilt; þú getur samt merkt hvaða dag sem er \"Off / hvíld\" til að sleppa æfingu hans. Skiptu blokk yfir á Hefðbundið á Þjálfunarprinsipp flipanum.",
                          )}
                    </p>
                    <p>
                      {t(
                        `Heavy reps a week are fixed by the week rule: in season and off-season ${MATCH_WEEK_HEAVY_REPS.hold["MD-4"]} on MD-4 and ${MATCH_WEEK_HEAVY_REPS.hold["MD-3"]} on MD-3; pre-season ${MATCH_WEEK_HEAVY_REPS.preseason["MD-4"]} and ${MATCH_WEEK_HEAVY_REPS.preseason["MD-3"]}; MD-5 adds ${MATCH_WEEK_HEAVY_REPS.hold["MD-5"]}. On each heavy day you choose how many reps a set holds; the sets follow. Fewer reps a set means more sets and less fatigue in each set, for the same reps.`,
                        `Þungar endurtekningar á viku eru fastar í vikureglunni: á keppnistímabili og utan tímabils ${MATCH_WEEK_HEAVY_REPS.hold["MD-4"]} á MD-4 og ${MATCH_WEEK_HEAVY_REPS.hold["MD-3"]} á MD-3; á undirbúningstímabili ${MATCH_WEEK_HEAVY_REPS.preseason["MD-4"]} og ${MATCH_WEEK_HEAVY_REPS.preseason["MD-3"]}; MD-5 bætir við ${MATCH_WEEK_HEAVY_REPS.hold["MD-5"]}. Á hverjum þungum degi velur þú hve margar endurtekningar eru í setti; settin fylgja. Færri endurtekningar í setti þýða fleiri sett og minni þreytu í hverju setti, fyrir sömu endurtekningar.`,
                      )}
                    </p>
                    </div>
                    </details>
                    <div className="divide-y divide-[#ece9e1] overflow-hidden rounded-xl border border-[#ece9e1]">
                      {structureOptions.map((grp) => {
                        const md = grp.md as MdContext;
                        const current = mdStructures[grp.md as keyof MdStructures] ?? "";
                        const isRest = current === "rest";
                        const label = (k: StructureKey) => t(STRUCTURE_LABEL[k]?.en ?? k, STRUCTURE_LABEL[k]?.is ?? k);
                        const scheme = (k: StructureKey) => t(STRUCTURE_SCHEME[k]?.en ?? "", STRUCTURE_SCHEME[k]?.is ?? "");
                        // The method actually scheduled = the coach's pick, else the day's default.
                        // A day marked Off ("rest") has no scheduled method.
                        const effective = isRest ? null : ((current || grp.defaultKey) as StructureKey | null);
                        const yellowStep = effective ? readinessDowngrade(effective, md) : null;
                        return (
                          <div key={grp.md} className="px-3.5 py-3">
                            <div className="flex items-center gap-3">
                              <span className="w-14 shrink-0 font-display text-[15px] font-bold text-[#14181c]">{grp.md}</span>
                              <select
                                aria-label={`${grp.md} — ${t("session", "æfing")}`}
                                value={current}
                                onChange={(e) => setStructure(grp.md, e.target.value as StructureKey | "rest" | "")}
                                className={`${FIELD} h-10 flex-1`}
                              >
                                <option value="">
                                  {t("Default", "Sjálfgefið")}
                                  {grp.defaultKey ? ` — ${label(grp.defaultKey)}` : ""}
                                  {grp.defaultKey && scheme(grp.defaultKey) ? `  ·  ${scheme(grp.defaultKey)}` : ""}
                                </option>
                                {grp.options.map((o) => (
                                  <option key={o.key} value={o.key}>
                                    {label(o.key)}{o.key === grp.defaultKey ? t(" (default)", " (sjálfgefið)") : ""}
                                    {scheme(o.key) ? `  ·  ${scheme(o.key)}` : ""}
                                  </option>
                                ))}
                                <option value="rest">{t("Off / rest — no session this day", "Off / hvíld — engin æfing þennan dag")}</option>
                              </select>
                            </div>
                            {/* Traffic-light preview of the selected method: green keeps it,
                                yellow steps one rung down (same family), red is recovery. */}
                            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] sm:pl-[68px]">
                              {isRest ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#f7f5f0] px-2.5 py-1 font-medium text-[#5d6168]">{t("Off — no strength session this day", "Off — engin styrktaræfing þennan dag")}</span>
                              ) : effective ? (
                                <>
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f3ec] px-2.5 py-1 font-medium text-[#145a37]"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#1c7a4a]" />{label(effective)}</span>
                                  {STRUCTURE_ISO_MODE[effective] && (
                                    <span
                                      title={ISO_MODE_CITATION}
                                      className={`inline-flex items-center rounded-full px-2.5 py-1 font-medium ${ISO_MODE_LABELS[STRUCTURE_ISO_MODE[effective]!].color}`}
                                    >
                                      {ISO_MODE_LABELS[STRUCTURE_ISO_MODE[effective]!][lang === "IS" ? "IS" : "EN"]}
                                    </span>
                                  )}
                                  <span className="text-[#8b8f96]">→</span>
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fdf3e2] px-2.5 py-1 font-medium text-[#8a5a12]"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#de9328]" />{yellowStep ? label(yellowStep) : t("same · sets −1", "sama · sett −1")}</span>
                                  <span className="text-[#8b8f96]">→</span>
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f7e9e5] px-2.5 py-1 font-medium text-[#8a3220]"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#a83e28]" />{t("recovery", "endurheimt")}</span>
                                  {(() => {
                                    const fam = STRUCTURE_FAMILY[effective];
                                    const ladder = grp.options
                                      .map((o) => o.key)
                                      .filter((k) => STRUCTURE_FAMILY[k] === fam)
                                      .sort((a, b) => STRUCTURE_DEMAND[b] - STRUCTURE_DEMAND[a]);
                                    if (ladder.length < 2) return null;
                                    return (
                                      <button type="button" onClick={() => setLadderOpenMd(ladderOpenMd === grp.md ? null : grp.md)} className="ml-1 font-medium text-[#2740e6] hover:underline">
                                        {ladderOpenMd === grp.md ? t("hide ladder", "fela stiga") : t("show ladder", "sýna stiga")}
                                      </button>
                                    );
                                  })()}
                                </>
                              ) : (
                                <span className="text-[#5d6168]">{t("Fixed taper template · yellow trims sets only", "Fast taper-sniðmát · gult lækkar aðeins sett")}</span>
                              )}
                            </div>
                            {/* Reps/sets scheme of the selected method — so a coach who doesn't
                                know the protocol by name sees what it prescribes. */}
                            {!isRest && effective && scheme(effective) ? (
                              <div className="mt-1.5 text-[12px] text-[#5d6168] sm:pl-[68px]">
                                <span className="font-medium text-[#3c4047]">{t("Scheme", "Skema")}:</span> {scheme(effective)}
                              </div>
                            ) : null}
                            {/* Reps a set for the day's heavy lift: the week rule fixes the day's reps, this cuts them into sets. */}
                            {!isRest && HEAVY_MD_DAYS.includes(md) ? (() => {
                              const chosen = mdRepsPerSet[md] ?? null;
                              const kind = effective === "french_contrast" ? "french_contrast" : effective === "contrast" ? "contrast" : "lift";
                              const how = (reps: number | undefined) => {
                                if (!reps || !chosen) return "";
                                const sets = setsForReps(reps, chosen, kind);
                                return `${reps} → ${sets} × ${chosen}${sets * chosen !== reps ? ` (${sets * chosen})` : ""}`;
                              };
                              return (
                                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#3c4047] sm:pl-[68px]">
                                  <label htmlFor={`reps-per-set-${grp.md}`} className="font-medium text-[#14181c]">{t("Reps a set (heavy lift)", "Endurtekningar í setti (þung lyfta)")}</label>
                                  <select
                                    id={`reps-per-set-${grp.md}`}
                                    value={chosen ?? ""}
                                    onChange={(e) => setRepsPerSet(md, e.target.value)}
                                    className="h-9 rounded-[10px] border border-[#d9d5ca] bg-white px-2.5 text-[13px]"
                                  >
                                    <option value="">{t("As the method gives", "Eins og aðferðin gefur")}</option>
                                    {REPS_PER_SET_CHOICES.map((n) => <option key={n} value={n}>{n}</option>)}
                                  </select>
                                  {chosen ? (
                                    <span>
                                      {t("In season and off-season", "Á keppnistímabili og utan tímabils")}: {how(MATCH_WEEK_HEAVY_REPS.hold[md])} · {t("pre-season", "undirbúningstímabil")}: {how(MATCH_WEEK_HEAVY_REPS.preseason[md])}
                                    </span>
                                  ) : null}
                                </div>
                              );
                            })() : null}
                            {/* Full family ladder for this day (educational — yellow moves ONE rung). */}
                            {effective && ladderOpenMd === grp.md && (() => {
                              const fam = STRUCTURE_FAMILY[effective];
                              const ladder = grp.options
                                .map((o) => o.key)
                                .filter((k) => STRUCTURE_FAMILY[k] === fam)
                                .sort((a, b) => STRUCTURE_DEMAND[b] - STRUCTURE_DEMAND[a]);
                              return (
                                <div className="mt-2 rounded-xl border border-[#ece9e1] bg-[#f7f5f0] p-3 sm:ml-[68px]">
                                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                    {t(`${fam === "strength" ? "Strength" : "Velocity"} family — heaviest → lightest`, `${fam === "strength" ? "Styrktar" : "Hraða"}-fjölskylda — þyngst → léttast`)}
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    {ladder.map((k, i) => {
                                      const isSel = k === effective;
                                      const isYellow = k === yellowStep;
                                      return (
                                        <div key={k} className="flex items-center gap-2 text-[11px]">
                                          <span className="w-3 text-slate-300">{i > 0 ? "↓" : ""}</span>
                                          <span className={`rounded px-1.5 py-0.5 ${isSel ? "bg-emerald-100 font-semibold text-emerald-900" : isYellow ? "bg-amber-100 font-medium text-amber-900" : "text-slate-600"}`}>
                                            {label(k)}
                                          </span>
                                          {scheme(k) ? <span className="text-[11px] text-slate-500">{scheme(k)}</span> : null}
                                          {isSel ? <span className="text-[11px] text-emerald-700">🟢 {t("selected", "valið")}</span> : null}
                                          {isYellow ? <span className="text-[11px] text-amber-700">🟡 {t("yellow lands here", "gult lendir hér")}</span> : null}
                                        </div>
                                      );
                                    })}
                                  </div>
                                  <div className="mt-1.5 text-[11px] text-slate-500">{t("A green player keeps the selected method; a yellow player moves exactly one rung down.", "Grænn leikmaður heldur völdu aðferðinni; gulur færist nákvæmlega eitt þrep niður.")}</div>
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                    <NoMatchWeekEditor lang={lang === "IS" ? "IS" : "EN"} value={noMatchWeek} onChange={setNoMatchWeek} mdStructures={mdStructures} />
                    <div className="mt-3 flex items-center justify-end gap-3">
                      {structuresSaved && <span className="text-[13px] font-medium text-[#1c7a4a]">{t("✓ Saved", "✓ Vistað")}</span>}
                      <button
                        type="button"
                        onClick={saveStructures}
                        disabled={savingStructures}
                        className={BTN_PRIMARY}
                      >
                        {savingStructures ? t("Saving…", "Vista…") : t("Save structures", "Vista uppsetningar")}
                      </button>
                    </div>
                  </div>
                )}
            </>
          ) : <p className="text-[13px] text-[#5d6168]">{t("Loading the per-MD structure…", "Hleð uppsetningu per MD-dag…")}</p>}
        </div>
      </section>

      {/* 5 — PLAYERS: today's decision, dose and main exercise visible without opening a row */}
      <section className={`${CARD} space-y-4`}>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1">
            <span className={EYEBROW}>{t("Players", "Leikmenn")}</span>
            <h2 className={H2}>{doseFilter ? t(DOSE_META[doseFilter].tileEn, DOSE_META[doseFilter].tileIs) : t("All players", "Allir leikmenn")} <span className="font-normal text-[#5d6168]">({visibleRows.length})</span></h2>
          </div>
          {doseFilter && <button type="button" onClick={() => setDoseFilter(null)} className="h-9 rounded-full bg-[#f7f5f0] px-3 text-[13px] font-semibold text-[#3c4047] hover:bg-[#ebe8e0]">{t(DOSE_META[doseFilter].tileEn, DOSE_META[doseFilter].tileIs)} ✕</button>}
        </div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          placeholder={t("Search players…", "Leita að leikmönnum…")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={t("Search players…", "Leita að leikmönnum…")}
          className={`${FIELD} w-full max-w-xs placeholder:text-[#8b8f96]`}
        />
        <div className="ml-auto flex flex-wrap items-center gap-2 text-[13px]">
          <label htmlFor="pdf-md" className="text-[#5d6168]">{t("PDF context:", "PDF samhengi:")}</label>
          <select
            id="pdf-md"
            value={pdfMdContext}
            onChange={(e) => setPdfMdContext(e.target.value as MdContext | "AUTO")}
            className={FIELD}
          >
            <option value="AUTO">{t("Auto", "Sjálfvalið")}</option>
            <option value="MD-5">MD-5</option>
            <option value="MD-4">MD-4</option>
            <option value="MD-3">MD-3</option>
            <option value="MD-2">MD-2</option>
            <option value="MD-1">MD-1</option>
            <option value="MD+1">MD+1</option>
            <option value="MD+2">MD+2</option>
            <option value="MD+3">MD+3</option>
            <option value="MD+4">MD+4</option>
          </select>
          <button
            type="button"
            onClick={buildAndDownloadPdf}
            disabled={pdfBuilding || players.length === 0}
            className={BTN_SECONDARY}
            title={t(
              "Build a PDF with one page per player — print for the whiteboard or email to players.",
              "Búa til PDF með einni síðu per leikmann — prenta á whiteboard eða senda á leikmenn.",
            )}
          >
            {pdfBuilding
              ? t("Building…", "Byggi…")
              : t(`Download team PDF (${players.length})`, `Sækja team PDF (${players.length})`)}
          </button>
        </div>
      </div>
        {/* Players missing the CMJ peak force DSI needs → prompt a new CMJ force-plate test. Descriptive. */}
        {(() => {
          const need = Object.values(emphasisByPlayer)
            .filter((e) => e.dsiCoverage === "imtp_only" || e.dsiCoverage === "none")
            .map((e) => ({ name: e.name ?? "—", alsoImtp: e.dsiCoverage === "none" }))
            .sort((a, b) => a.name.localeCompare(b.name));
          if (!need.length) return null;
          return (
            <details className="group rounded-xl bg-[#fdf3e2] text-[13px] text-[#8a5a12]">
              <summary className={`${SUMMARY} px-3.5 py-2.5 font-semibold`}>
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#de9328]" />
                {t(
                  `${need.length} player${need.length === 1 ? "" : "s"} need a new CMJ test for DSI`,
                  `${need.length} leikm${need.length === 1 ? "aður" : "enn"} þurfa nýja CMJ-mælingu fyrir DSI`,
                )}
                <span className="ml-auto text-[12px] font-normal"><span className="group-open:hidden">{t("Show who ▾", "Sýna hverjir ▾")}</span><span className="hidden group-open:inline">{t("Hide ▴", "Fela ▴")}</span></span>
              </summary>
              <div className="px-3.5 pb-3">
                <p className="text-[12px]">
                  {t(
                    "Their CMJ has no peak (concentric) force on record — DSI (CMJ ÷ IMTP) can't compute. A fresh CMJ force-plate test with the full metric set captures it.",
                    "CMJ þeirra er án peak (concentric) krafts — DSI (CMJ ÷ IMTP) reiknast ekki. Ný CMJ-kraftplötumæling með fullu mælingasetti nær honum.",
                  )}
                </p>
                <p className="mt-1 text-[12px] font-medium">
                  {need.map((n) => `${n.name}${n.alsoImtp ? " (+IMTP)" : ""}`).join(" · ")}
                </p>
              </div>
            </details>
          );
        })()}
      {loading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-[#f7f5f0]" />
          ))}
        </div>
      ) : visibleRows.length === 0 ? (
        <div className="rounded-xl bg-[#f7f5f0] p-6 text-center text-[14px] text-[#5d6168]">
          {search
            ? t("No players match your search.", "Engir leikmenn passa við leitina.")
            : t("No active players on your team yet.", "Engir virkir leikmenn í þínu liði.")}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#ece9e1]">
        <div className="min-w-[860px]">
        <div className={`grid ${ROW_COLS} gap-3 bg-[#f7f5f0] px-3.5 py-2.5 ${EYEBROW}`}>
          <span>{t("Player", "Leikmaður")}</span><span>{t("Today's decision", "Ákvörðun dagsins")}</span><span>{t("Dose", "Skammtur")}</span><span>{t("Main exercise", "Aðalæfing")}</span><span>{t("Emphasis", "Áhersla")}</span><span />
        </div>
        <ul className="divide-y divide-[#ece9e1]">
          {visibleRows.map((p) => {
            const isExpanded = expandedId === p.id;
            return (
              <li
                key={p.id}
                className="bg-white"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : p.id)}
                  aria-expanded={isExpanded}
                  className={`grid w-full ${ROW_COLS} items-center gap-3 px-3.5 py-3 text-left transition hover:bg-[#faf9f5]`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#e9ecfd] font-display text-[12px] font-bold text-[#2740e6]">{initials(p.full_name)}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-[#14181c]">{p.full_name}</span>
                      {p.position ? <span className="block truncate text-[12px] text-[#5d6168]">{p.position}</span> : null}
                    </span>
                  </span>
                  {(() => {
                    const d = daySum[p.id];
                    if (!d || d === "loading") return <span className="text-[12px] text-[#5d6168]">…</span>;
                    if (d === "error") return <span className="text-[12px] text-[#5d6168]">–</span>;
                    const v = decisionOf(d);
                    return <span className="inline-flex items-center gap-2 text-[13px] text-[#14181c]" title={t("From the load decision engine — not the readiness colour.", "Úr álags-ákvörðunarvélinni — ekki readiness-liturinn.")}><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: v.c }} />{v.label}</span>;
                  })()}
                  {(() => {
                    const d = daySum[p.id];
                    if (!d || d === "loading" || d === "error") return <span />;
                    const m = DOSE_META[d.dose];
                    return <span className="w-fit rounded-full px-2.5 py-0.5 text-[12px] font-bold" style={{ background: m.bg, color: m.c }}>{t(m.en, m.is)}</span>;
                  })()}
                  <span className="truncate text-[13px] text-[#14181c]">{(() => { const d = daySum[p.id]; return d && d !== "loading" && d !== "error" ? (d.lift ?? "—") : ""; })()}</span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    {emphasisByPlayer[p.id]?.dsi && (() => {
                      // Same thirds, words and colours as the DSI page and the daily session (tests ≤ 12 months, 2026-12-04).
                      const d = emphasisByPlayer[p.id]!.dsi!;
                      const st = DSI_TIER_STYLE[d.tier as keyof typeof DSI_TIER_STYLE];
                      return (
                        <Link href="/coach/dsi" title={t("Jump ÷ strength test (DSI), read against the team in thirds — the same third the daily session uses. Rules, not AI. Open the DSI page.", "Stökk ÷ styrkpróf (DSI), lesið í þriðjungum liðsins — sami þriðjungur og dagleg æfing notar. Reglur, ekki gervigreind. Opna DSI-síðuna.")}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${st?.chip ?? "bg-slate-100 text-slate-700"}`}>
                          DSI {lang === "IS" ? d.ratio.toFixed(2).replace(".", ",") : d.ratio.toFixed(2)} · {st ? t(st.word.en, st.word.is) : d.tier}
                        </Link>
                      );
                    })()}
                    {emphasisByPlayer[p.id]?.dsiCoverage === "stale" && (
                      <Link href="/coach/dsi" title={t("Jump or strength test older than 12 months — no DSI until a new test (the daily session ignores it too).", "Stökk- eða styrkpróf eldra en 12 mánaða — ekkert DSI fyrr en nýtt próf kemur (dagleg æfing hunsar það líka).")}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        {t("DSI · test too old", "DSI · próf of gamalt")}
                      </Link>
                    )}
                    {(strengthPhase?.phase === "preseason" || previewPreseason) && emphasisByPlayer[p.id] && (() => {
                      const e = emphasisByPlayer[p.id];
                      const isPreview = strengthPhase?.phase !== "preseason";
                      const LBL: Record<string, string> = {
                        hypertrophy: t("Hypertrophy", "Hypertrophy"),
                        max_strength: t("Max strength", "Hámarksstyrkur"),
                        power: t("Power", "Afl"),
                        strength_endurance: t("Recondition", "Enduruppbygging"),
                        injury_prevention_priority: t("Injury prev.", "Meiðslavarnir"),
                      };
                      const title = isPreview
                        ? t("Planned starting emphasis for next pre-season (from his own data) — not in effect yet. Full read on the Periodization Hub.", "Áætluð upphafsáhersla fyrir næsta undirbúning (úr hans gögnum) — ekki virkt enn. Full greining á Tímabilsskipulagi.")
                        : t("Pre-season starting emphasis (from his own data) — full read on the Periodization Hub.", "Undirbúnings-upphaf (úr hans gögnum) — full greining á Tímabilsskipulagi.");
                      return (
                        <span title={title}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-[#7a5cc4] ${isPreview ? "border border-dashed border-[#7a5cc4]/40 bg-transparent" : "bg-[#7a5cc4]/10"}`}>
                          {isPreview && <span className="text-[9px] font-normal text-slate-400">{t("plan", "áætlun")}</span>}
                          {LBL[e.emphasis] ?? e.emphasis}
                          {e.needsBodyComp && <span title={t("Record body composition to confirm", "Skráðu líkamsástand til að staðfesta")} className="text-amber-600">⚑</span>}
                        </span>
                      );
                    })()}
                  </span>
                  <span className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-full border border-[#d9d5ca] bg-white px-3.5 text-[13px] font-medium text-[#14181c]">
                    {isExpanded ? t("Hide", "Fela") : t("View session", "Sýna æfingu")} {isExpanded ? "▴" : "▾"}
                  </span>
                </button>
                {isExpanded && (
                  <div className="mx-3.5 mb-3.5 rounded-xl bg-[#f7f5f0] p-3.5">
                    <PlayerStrengthSessionCard playerId={p.id} paletteIds={Object.values(paletteSlots).flat().filter((x): x is string => typeof x === "string")} blockGoalKey={strengthPhase?.currentBlock?.goalKey ?? null} blockPhase={strengthPhase?.currentBlock?.blockPhase ?? null} playerEmphasis={emphasisByPlayer[p.id]?.emphasis ?? null} mode={sendMode} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        </div>
        </div>
      )}
      </section>

        <details className="group rounded-2xl bg-white text-[13px] text-[#3c4047] shadow-card">
          <summary className={`${SUMMARY} px-5 py-4 text-[14px] font-semibold text-[#14181c]`}>
            <span className="text-[#5d6168] transition-transform group-open:rotate-90">▸</span>
            {t("Why micro-dose by default?", "Hvers vegna micro-dose sjálfgefið?")}
          </summary>
          <p className="px-5 pb-4 leading-relaxed">
            {t(
              "15-20 min sessions 3-5×/week (MicroPulse's microdose): shorter, more frequent sessions gave similar strength gains to 1-2 long ones when the weekly volume was the same (Cuthbert 2021) — " +
              "they spread the fatigue across the week and fit congested calendars. " +
              "It's the default; switch any block to traditional (concentrated lift days) in Training principles when the week allows.",
              "15-20 mín æfingar 3-5×/viku (örskammtur MicroPulse): styttri og tíðari æfingar gáfu svipaða styrkaukningu og 1-2 langar þegar vikumagnið var það sama (Cuthbert 2021) — " +
              "þær dreifa þreytunni yfir vikuna og henta þéttri leikjadagskrá. " +
              "Þetta er sjálfgefið; skiptu hvaða blokk sem er yfir á hefðbundið (einbeittir lyftidagar) í Þjálfunarprinsipp þegar vikan leyfir.",
            )}
          </p>
        </details>
      <div className="text-[12px] leading-relaxed text-[#5d6168]">
        <p>
          {t(
            "Evidence: Cuthbert 2021 (microdosing), van Dyk 2019 (Nordic), " +
            "Harøy 2019 (Copenhagen), Pareja-Blanco 2017 (VBT), Lum & Barbosa 2019 (isometrics), " +
            "Tufano 2017 (cluster sets), Zhao 2025 (French contrast).",
            "Heimildir: Cuthbert 2021 (microdosing), van Dyk 2019 (Nordic), " +
            "Harøy 2019 (Copenhagen), Pareja-Blanco 2017 (VBT), Lum & Barbosa 2019 (isometrics), " +
            "Tufano 2017 (cluster sets), Zhao 2025 (French contrast).",
          )}
        </p>
      </div>

      </>
      )}
    </div>
  );
}
