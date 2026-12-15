"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useLang } from "@/lib/lang";
import { PLAYER_COPY } from "./playerCopy";
import { createPortal } from "react-dom";
import PlayerGoalSheet from "@/components/player/PlayerGoalSheet";
import PlayerExercisePicksSheet, { useStrengthPicksEnabled } from "@/components/player/PlayerExercisePicksSheet";
import PlayerSetupSteps from "@/components/player/PlayerSetupSteps";
import PlayerSetupFlow from "@/components/player/PlayerSetupFlow";
import type { SetupStepKey } from "@/lib/micropulse/strengthProgramming/playerSetupFlow";
import Link from "next/link";
import PlayerClient from "./PlayerClient";
import { TodayOutlookTeaser, type TodayLoad } from "./TodayOutlook";
import { buildDevDailySessionAdapterResult } from "@/lib/micropulse/trainingGraph/devAdapter";
import { buildEnforcedSessionPlan } from "@/lib/micropulse/lightAte/enforcement";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import DevPlayerTabs from "./dev-player-dashboard/DevPlayerTabs";
// Non-Today tab surfaces are code-split: each only mounts when its tab opens
// (real conditional unmount below), so lazy-loading keeps their JS out of the
// Today first-load bundle the browser must parse before the dashboard appears.
const DevPlayerRiskTab = dynamic(() => import("./dev-player-dashboard/DevPlayerRiskTab"), { ssr: false });
const DevPlayerHistoryTab = dynamic(() => import("./dev-player-dashboard/DevPlayerHistoryTab"), { ssr: false });
const DevPlayerStrengthTab = dynamic(() => import("./dev-player-dashboard/DevPlayerStrengthTab"), { ssr: false });
import PWANotificationPrompt from "./dev-player-dashboard/PWANotificationPrompt";
import { enablePushReminders } from "@/lib/push/registerPushToken";
import PlayerPrivacyConsentPrompt from "@/components/player/PlayerPrivacyConsentPrompt";
const PlayerAccessPanel = dynamic(() => import("./PlayerAccessPanel"), { ssr: false });
const PlayerBodyCompositionCard = dynamic(() => import("@/components/player/PlayerBodyCompositionCard"), { ssr: false });
// My profile (2026-12-07): every test result, explained in English. Replaced the Elite-only VALD tab.
const PlayerProfilePage = dynamic(() => import("@/components/player/PlayerProfilePage"), { ssr: false });
const PlayerStrengthLogCard = dynamic(() => import("@/components/player/PlayerStrengthLogCard"), { ssr: false });
const PlayerWorkingLoadsCard = dynamic(() => import("@/components/player/PlayerWorkingLoadsCard"), { ssr: false });
import {
  buildDevPlayerRiskViewModel,
  normalizeDevPlayerTab,
  type DevPlayerTab,
} from "@/lib/micropulse/playerDashboard/devPlayerViewModel";
import { supabase } from "@/lib/supabaseClient";
import { getJsonCached } from "@/lib/client/getJsonCached";
import { getSessionUser } from "@/lib/client/sessionUser";
import { getMyProfile, getTeamRow } from "@/lib/client/sessionRows";
import { strideVerdictBadge } from "@/lib/micropulse/strideLength/verdictBadge";
import FloatingChatBubble from "@/components/chat/FloatingChatBubble";
import ChatThread from "@/components/chat/ChatThread";
import { useUnreadCount } from "@/components/chat/useUnreadCount";
const PlayerGameReportCard = dynamic(() => import("@/components/player/PlayerGameReportCard"), { ssr: false });
const PlayerBasketballGameReportCard = dynamic(() => import("@/components/player/PlayerBasketballGameReportCard"), { ssr: false });
const PlayerScoutingCard = dynamic(() => import("@/components/player/PlayerScoutingCard"), { ssr: false });
const PlayerBasketballMovementCard = dynamic(() => import("@/components/player/PlayerBasketballMovementCard"), { ssr: false });
const PlayerFootballStatsCard = dynamic(() => import("@/components/player/PlayerFootballStatsCard"), { ssr: false });
const PlayerMatchMovementCard = dynamic(() => import("@/components/player/PlayerMatchMovementCard"), { ssr: false });
import PlayerBreakBanner from "@/components/player/PlayerBreakBanner";
import PlayerSignalPackCard from "@/components/player/PlayerSignalPackCard";
import PlayerRecoveryTodayCard from "@/components/player/PlayerRecoveryTodayCard";
import PlayerTopSpeedDueCard from "@/components/player/PlayerTopSpeedDueCard";
import ClientErrorBoundary from "@/components/util/ClientErrorBoundary";
import { useTeamMode } from "@/lib/useTeamMode";
import { isGpsOnly } from "@/lib/teamMode";
import { isFreeLocked } from "@/lib/micropulse/product/freeLock";
import { type PublishedSession, SessionCopy, dateLabel, sessionStats } from "@/components/team/sessionShared";

type PlanTier = "FREE" | "PRO" | "ELITE";

type FinalAction = "FULL" | "REDUCED" | "RECOVERY";
type AteCardState = "GREEN" | "YELLOW" | "RED" | "GRAY";
type SessionMode = "full" | "modified" | "recovery" | "pending";

type NormalizedPlayerDailyDecision = {
  playerState: AteCardState;
  sessionMode: SessionMode;
  mdContext: string | null;
  emphasis: string;
  message: string | null;
  why: string | null;
  adjustments: {
    setReduction?: number;
    velocityLossCap?: number | null;
    extraRestSeconds?: number;
    disablePlyo?: boolean;
    disableBallistic?: boolean;
    forceRecoveryBlocks?: boolean;
  };
};

function detectFinalActionFromPage(): FinalAction | null {
  const cards = Array.from(document.querySelectorAll("div.rounded-xl, div.rounded-2xl")) as HTMLElement[];
  const hero = cards.find((el) => {
    const txt = el.textContent ?? "";
    return txt.includes("Í dag") && (txt.includes("FULL") || txt.includes("REDUCED") || txt.includes("RECOVERY"));
  });

  const source = hero?.textContent ?? document.body.textContent ?? "";
  if (/\bRECOVERY\b/.test(source)) return "RECOVERY";
  if (/\bREDUCED\b/.test(source)) return "REDUCED";
  if (/\bFULL\b/.test(source)) return "FULL";
  return null;
}

function detectHeaderCard(): HTMLElement | null {
  // Primary: data attribute (language-agnostic)
  const byKey = document.querySelector('[data-player-card="header"]') as HTMLElement | null;
  if (byKey) return byKey;
  // Fallback: text-based (IS and EN)
  const cards = Array.from(document.querySelectorAll("div.rounded-xl, div.rounded-2xl")) as HTMLElement[];
  return (
    cards.find((el) => {
      const txt = el.textContent ?? "";
      return (txt.includes("Player ·") || txt.includes("Leikmaður ·")) &&
        (txt.includes("FULL") || txt.includes("REDUCED") || txt.includes("RECOVERY"));
    }) ?? null
  );
}

function normalizeReadinessScore(rawTotalScore: number | null): number | null {
  if (rawTotalScore == null) return null;
  return Math.max(0, Math.min(100, ((rawTotalScore - 5) / 20) * 100));
}

function detectFlagFromPage(): "GREEN" | "YELLOW" | "RED" | null {
  const header = detectHeaderCard();
  const source = header?.textContent ?? document.body.textContent ?? "";
  if (/\bRED\b/.test(source)) return "RED";
  if (/\bYELLOW\b/.test(source)) return "YELLOW";
  if (/\bGREEN\b/.test(source)) return "GREEN";
  return null;
}

function detectMdContextFromPage(): string | null {
  const header = detectHeaderCard();
  const source = header?.textContent ?? document.body.textContent ?? "";
  const token = source.match(/\bMD(?:[+-]\d+)?\b/i)?.[0] ?? null;
  return token ? token.toUpperCase() : null;
}

function detectRawTotalScoreFromPage(): number | null {
  const source = document.body.textContent ?? "";
  const m = source.match(/Total:\s*(\d{1,3})/i);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

function detectDecisionCardText(): { message: string | null; why: string | null } {
  const decisionTitle = Array.from(document.querySelectorAll("div.text-base.font-semibold.text-zinc-900")).find((el) =>
    (el.textContent ?? "").includes("Ákvörðun:") || (el.textContent ?? "").includes("Training Context")
  ) as HTMLElement | undefined;
  if (!decisionTitle) return { message: null, why: null };
  const decisionCard = decisionTitle.closest("div.rounded-2xl.border") as HTMLElement | null;
  if (!decisionCard) return { message: null, why: null };

  const messageEl = decisionCard.querySelector("div.mt-3.text-sm.leading-relaxed.text-zinc-800") as HTMLElement | null;
  const message = (messageEl?.textContent ?? "").trim() || null;

  const whyContainer = Array.from(decisionCard.querySelectorAll("div.rounded-xl.border")).find((el) =>
    (el.textContent ?? "").toLowerCase().includes("af hverju:")
  ) as HTMLElement | undefined;
  let why: string | null = null;
  if (whyContainer) {
    const raw = (whyContainer.textContent ?? "").replace(/^\s*Af hverju:\s*/i, "").trim();
    why = raw || null;
  }

  return { message, why };
}

function athleteStateFromFlag(flag: "GREEN" | "YELLOW" | "RED" | null): "GREEN_PLUS" | "GREEN" | "YELLOW" | "RED" | null {
  if (!flag) return null;
  if (flag === "RED") return "RED";
  if (flag === "YELLOW") return "YELLOW";
  return "GREEN";
}

function mapStateFromMode(mode: SessionMode): AteCardState {
  if (mode === "full") return "GREEN";
  if (mode === "modified") return "YELLOW";
  if (mode === "recovery") return "RED";
  return "GRAY";
}

function emphasisTextForState(state: AteCardState): string {
  if (state === "GREEN") return "Execution and quality";
  if (state === "YELLOW") return "Control and freshness";
  if (state === "RED") return "Recovery and freshness";
  return "Complete check-in first";
}

function reduceSetsInLine(line: string, by: number): string {
  if (by <= 0) return line;
  const fromPair = line.replace(/(\d+)\s*[x×]\s*(\d+)/i, (_, sets, reps) => `${Math.max(1, Number(sets) - by)}x${reps}`);
  return fromPair.replace(/(\d+)\s*sets?/i, (_, sets) => `${Math.max(1, Number(sets) - by)} set`);
}

function enforceRenderedWorkoutBlocks(decision: NormalizedPlayerDailyDecision): void {
  const sectionRoots = Array.from(document.querySelectorAll("div.space-y-3")) as HTMLElement[];
  const trainingRoot =
    sectionRoots.find((root) => {
      const txt = root.textContent ?? "";
      return (txt.includes("Æfing dagsins") || txt.includes("Today's Session")) && root.querySelector("div.rounded-2xl.border.p-4");
    }) ?? null;
  if (!trainingRoot) return;

  const blockCards = Array.from(trainingRoot.querySelectorAll("div.rounded-2xl.border.p-4")) as HTMLElement[];
  if (!blockCards.length) return;

  const pendingId = "dev-ate-pending-note";
  const existingPending = trainingRoot.querySelector(`#${pendingId}`) as HTMLElement | null;
  if (existingPending) existingPending.remove();

  if (decision.sessionMode === "pending") {
    for (const card of blockCards) card.style.display = "none";
    const pending = document.createElement("div");
    pending.id = pendingId;
    pending.className = "rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 text-sm text-zinc-700";
    pending.textContent = "Complete readiness check to unlock today’s training blocks.";
    trainingRoot.appendChild(pending);
    return;
  }

  const shouldHideHighOutput =
    decision.sessionMode === "recovery" || !!decision.adjustments.disableBallistic || !!decision.adjustments.disablePlyo;
  const setReduction = Math.min(1, Math.max(0, decision.adjustments.setReduction ?? 0));
  const extraRestSeconds = Math.min(60, Math.max(0, decision.adjustments.extraRestSeconds ?? 0));
  const velocityLossCap = typeof decision.adjustments.velocityLossCap === "number" ? decision.adjustments.velocityLossCap : null;
  const highOutputPattern = /(primer|ballistic|plyo|explosive|contrast|main force)/i;

  for (const card of blockCards) {
    const titleEl = card.querySelector("div.text-sm.font-semibold.text-zinc-900") as HTMLElement | null;
    const title = titleEl?.textContent ?? "";
    const isHighOutput = highOutputPattern.test(title);

    if (shouldHideHighOutput && isHighOutput) {
      card.style.display = "none";
      continue;
    }
    card.style.display = "";

    const items = Array.from(card.querySelectorAll("li")) as HTMLElement[];
    for (const item of items) {
      let line = item.textContent ?? "";
      if (setReduction > 0) line = reduceSetsInLine(line, setReduction);
      if (extraRestSeconds > 0 && /(rest|hvíld)/i.test(line) && !line.includes("+")) line = `${line} (+${extraRestSeconds}s)`;
      if (velocityLossCap != null && /vl/i.test(line)) line = line.replace(/vl\s*[<≤=]\s*\d+%/i, `VL ≤ ${Math.round(velocityLossCap * 100)}%`);
      item.textContent = line;
    }
  }
}

function buildNormalizedDailyDecision(): NormalizedPlayerDailyDecision {
  const rawTotalScore = detectRawTotalScoreFromPage();
  const readinessScore = normalizeReadinessScore(rawTotalScore);
  const headerFlag = detectFlagFromPage();
  const mdContext = detectMdContextFromPage();
  const connectedText = detectDecisionCardText();
  const adapterResult = buildDevDailySessionAdapterResult({
    athleteState: athleteStateFromFlag(headerFlag),
    mdContext:
      mdContext === "MD5" ||
      mdContext === "MD4" ||
      mdContext === "MD3" ||
      mdContext === "MD2" ||
      mdContext === "MD1" ||
      mdContext === "MD+1"
        ? mdContext === "MD+1"
          ? "MD_PLUS_1"
          : (mdContext as "MD5" | "MD4" | "MD3" | "MD2" | "MD1")
        : mdContext === "OFF"
          ? "OFF"
          : mdContext === "UNKNOWN"
            ? "UNKNOWN"
            : null,
    readinessScore,
  });
  const rawAteState = adapterResult.lightAteDecision?.athleteState ?? null;
  if (rawAteState) {
    const enforcedPlan = buildEnforcedSessionPlan({
      ateState: rawAteState,
      modifiers: adapterResult.lightAteDecision?.modifiers ?? null,
      fallbackSessionMode: "pending",
      hasCheckIn: rawTotalScore != null,
    });
    const playerState: AteCardState = enforcedPlan.state;
    const sessionMode: SessionMode = enforcedPlan.sessionMode;
    return {
      playerState,
      sessionMode,
      mdContext,
      emphasis: emphasisTextForState(playerState),
      message: connectedText.message,
      why: connectedText.why,
      adjustments: enforcedPlan.adjustments,
    };
  }

  // Fallback only when no valid ATE state is available.
  let sessionMode: SessionMode = "pending";
  const action = detectFinalActionFromPage();
  if (action === "FULL") sessionMode = "full";
  if (action === "REDUCED") sessionMode = "modified";
  if (action === "RECOVERY") sessionMode = "recovery";

  let playerState = mapStateFromMode(sessionMode);
  if (playerState === "GRAY") {
    if (headerFlag === "GREEN" || headerFlag === "YELLOW" || headerFlag === "RED") playerState = headerFlag;
  }

  return {
    playerState,
    sessionMode,
    mdContext,
    emphasis: emphasisTextForState(playerState),
    message: connectedText.message,
    why: connectedText.why,
    adjustments: {
      forceRecoveryBlocks: sessionMode === "recovery",
    },
  };
}

function detectCardByKey(key: string): HTMLElement | null {
  return document.querySelector(`[data-player-card="${key}"]`) as HTMLElement | null;
}

function detectCardByTitle(title: string): HTMLElement | null {
  const titleNode = Array.from(document.querySelectorAll("div.text-base.font-semibold.text-zinc-900")).find(
    (el) => (el.textContent ?? "").trim() === title
  ) as HTMLElement | undefined;
  return (titleNode?.closest("div.rounded-2xl.border.bg-white.shadow-sm") as HTMLElement | null) ?? null;
}

function detectRpeCard(): HTMLElement | null {
  const explicit = detectCardByKey("rpe");
  if (explicit) return explicit;
  // Find the existing Post-Session RPE card rendered by PlayerClient
  const cards = Array.from(document.querySelectorAll("div.rounded-2xl.border, div.rounded-xl.border")) as HTMLElement[];
  const match =
    cards.find((el) => {
      const txt = el.textContent ?? "";
      return (
        (txt.includes("Post-Session RPE") || txt.includes("EFTIR ÆFINGU")) &&
        (txt.includes("Rate how hard") || txt.includes("RPE compliance") || txt.includes("Submit Session RPE") || txt.includes("Session load preview"))
      );
    }) ?? null;
  return (match?.closest("div.rounded-2xl.border.bg-white.shadow-sm") as HTMLElement | null) ?? match;
}

function detectValdCard(): HTMLElement | null {
  // Find any card that contains "VALD" as a section kicker label
  const cards = Array.from(document.querySelectorAll("div.rounded-2xl.border, div.rounded-xl.border")) as HTMLElement[];
  const match =
    cards.find((el) => {
      const txt = el.textContent ?? "";
      return (
        txt.includes("VALD") &&
        (txt.includes("CMJ") || txt.includes("NordBord") || txt.includes("No recent VALD") || txt.includes("Neuromuscular") || txt.includes("VALD data"))
      );
    }) ?? null;
  return (match?.closest("div.rounded-2xl.border.bg-white.shadow-sm") as HTMLElement | null) ?? match;
}

function detectDecisionHeroCard(): HTMLElement | null {
  // Primary: data attribute (language-agnostic)
  const byKey = document.querySelector('[data-player-card="decision"]') as HTMLElement | null;
  if (byKey) return byKey;
  // Fallback: text-based (IS and EN)
  const cards = Array.from(document.querySelectorAll("div.rounded-2xl.border")) as HTMLElement[];
  return (
    cards.find((el) => {
      const txt = el.textContent ?? "";
      return txt.includes("Ákvörðun:") || txt.includes("Decision:") || txt.includes("Training Context");
    }) ?? null
  );
}

function findSectionGrid(card: HTMLElement, sectionTitle: string): HTMLElement | null {
  const headings = Array.from(
    card.querySelectorAll("div.text-\\[11px\\].font-semibold.uppercase.tracking-wide")
  ) as HTMLElement[];
  for (const heading of headings) {
    const text = (heading.textContent ?? "").trim().toLowerCase();
    if (text !== sectionTitle.toLowerCase()) continue;
    const candidate = heading.nextElementSibling as HTMLElement | null;
    if (candidate?.classList.contains("grid")) return candidate;
  }
  return null;
}

function applyDashboardMetricsLayout(metricsCard: HTMLElement, expanded: boolean) {
  const todayVsTeamGrid = findSectionGrid(metricsCard, "Today vs Team");
  const weeklyLoadGrid = findSectionGrid(metricsCard, "Weekly Load");

  for (const grid of [todayVsTeamGrid, weeklyLoadGrid]) {
    if (!grid) continue;
    if (expanded) {
      grid.style.gridTemplateColumns = "repeat(3, minmax(0, 1fr))";
      grid.style.alignItems = "stretch";
    } else {
      grid.style.gridTemplateColumns = "";
      grid.style.alignItems = "";
    }
  }
}

function applyStickyPlayerHeroLayout(header: HTMLElement, activeTab: DevPlayerTab) {
  const tabsSlot = document.getElementById("dev-player-tabs-slot") as HTMLElement | null;
  const commandSlot = document.getElementById("dev-ate-command-card-slot") as HTMLElement | null;
  void header;
  void activeTab;

  if (tabsSlot) {
    tabsSlot.style.position = "";
    tabsSlot.style.top = "";
    tabsSlot.style.zIndex = "";
    tabsSlot.style.background = "";
    tabsSlot.style.paddingBottom = "";
  }

  if (!commandSlot) return;

  commandSlot.style.position = "";
  commandSlot.style.top = "";
  commandSlot.style.zIndex = "";
  commandSlot.style.background = "";
  commandSlot.style.paddingTop = "";
  commandSlot.style.paddingBottom = "";
  commandSlot.style.marginBottom = "";
}

function ensureTabSlot(id: string, anchor: HTMLElement | null): HTMLElement | null {
  if (!anchor?.parentElement) return null;
  let slot = document.getElementById(id);
  if (!slot) {
    slot = document.createElement("div");
    slot.id = id;
    if (id === "dev-player-tab-panel-slot") {
      slot.className = "mt-3";
      slot.style.width = "100%";
    }
  }
  if (slot.parentElement !== anchor.parentElement) {
    anchor.parentElement.insertBefore(slot, anchor.nextSibling);
  } else if (slot.previousElementSibling !== anchor) {
    anchor.parentElement.insertBefore(slot, anchor.nextSibling);
  }
  return slot;
}

function ateCardCopy(state: AteCardState, lang: "IS" | "EN" = "EN"): { title: string; body: string; secondary: string } {
  const isIS = lang === "IS";
  if (state === "GREEN") {
    return isIS
      ? { title: "Tilbúin/n til æfingar", body: "Þú ert leyfð/ur í fulla þjálfun í dag.", secondary: "Fylgdu áætlaðri æfingu." }
      : { title: "Ready to Train", body: "You are cleared for full training today.", secondary: "Follow today’s planned session." };
  }
  if (state === "YELLOW") {
    return isIS
      ? { title: "Aðlöguð þjálfun", body: "Æfðu í dag með minni ákefð og þéttari stjórn.", secondary: "Einbeittu þér að gæðum og hreinni framkvæmd." }
      : { title: "Modified Training", body: "Train today with reduced intensity and tighter control.", secondary: "Focus on quality, pacing, and clean execution." };
  }
  if (state === "RED") {
    return isIS
      ? { title: "Endurheimtar-fókus", body: "Endurheimt er í forgangi í dag. Haltu vinnu léttri og uppbyggjandi.", secondary: "Forgangsraðaðu hreyfanleika, léttri hreyfingu og endurheimt." }
      : { title: "Recovery Focus", body: "Recovery is prioritized today. Keep work light and restorative.", secondary: "Prioritize mobility, light movement, and recovery work." };
  }
  return isIS
    ? { title: "Innskráning vantar", body: "Kláraðu reiðu-innskráningu fyrir æfingu.", secondary: "Skráðu líðan til að opna leiðbeiningar dagsins." }
    : { title: "Check-In Required", body: "Complete your readiness check before training.", secondary: "Submit your check-in to unlock today’s guidance." };
}

function sessionModeLabel(mode: SessionMode): string {
  if (mode === "full") return "Full";
  if (mode === "modified") return "Modified";
  if (mode === "recovery") return "Recovery";
  return "Pending";
}

function refineLegacyDecisionCard(decision: NormalizedPlayerDailyDecision): void {
  const decisionTitle = Array.from(document.querySelectorAll("div.text-base.font-semibold.text-zinc-900")).find((el) =>
    (el.textContent ?? "").includes("Ákvörðun:")
  ) as HTMLElement | undefined;
  if (!decisionTitle) return;

  const decisionCard = decisionTitle.closest("div.rounded-2xl.border") as HTMLElement | null;
  if (!decisionCard) return;

  decisionTitle.textContent = "Training Context";

  const kicker = decisionTitle.previousElementSibling as HTMLElement | null;
  if (kicker && (kicker.textContent ?? "").trim() === "Í dag") kicker.textContent = "Context";

  const whySpan = Array.from(decisionCard.querySelectorAll("span")).find((el) =>
    (el.textContent ?? "").toLowerCase().includes("af hverju:")
  );
  const whyBlock = whySpan?.closest("div.rounded-xl.border") as HTMLElement | null;
  if (whyBlock) whyBlock.remove();

  if (decision.message) {
    const messageEl = decisionCard.querySelector("div.mt-3.text-sm.leading-relaxed.text-zinc-800") as HTMLElement | null;
    if (messageEl) messageEl.textContent = decision.message;
  }

  const statLabels = Array.from(decisionCard.querySelectorAll("div.text-\\[11px\\].font-semibold.uppercase.tracking-wide.text-zinc-500"));
  for (const label of statLabels) {
    const text = (label.textContent ?? "").trim();
    if (text === "Ákvörðun") {
      label.textContent = "Session mode";
      const value = label.nextElementSibling as HTMLElement | null;
      if (value) value.textContent = sessionModeLabel(decision.sessionMode);
    }
    if (text === "MD context") {
      label.textContent = "Matchday context";
      const value = label.nextElementSibling as HTMLElement | null;
      if (value) value.textContent = decision.mdContext ?? "—";
    }
    if (text === "Kerfi") {
      label.textContent = "Emphasis";
      const value = label.nextElementSibling as HTMLElement | null;
      if (value) value.textContent = decision.emphasis;
    }
  }
}

function AteCommandCardPortal({ activeTab, clubThemeColor, lang }: { activeTab: DevPlayerTab; clubThemeColor?: string | null; lang?: "IS" | "EN" }) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [dailyDecision, setDailyDecision] = useState<NormalizedPlayerDailyDecision>({
    playerState: "GRAY",
    sessionMode: "pending",
    mdContext: null,
    emphasis: emphasisTextForState("GRAY"),
    message: null,
    why: null,
    adjustments: {},
  });

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;

    const sameDecision = (a: NormalizedPlayerDailyDecision, b: NormalizedPlayerDailyDecision) =>
      a.playerState === b.playerState &&
      a.sessionMode === b.sessionMode &&
      a.mdContext === b.mdContext &&
      a.emphasis === b.emphasis &&
      a.message === b.message &&
      (a.adjustments.setReduction ?? 0) === (b.adjustments.setReduction ?? 0) &&
      (a.adjustments.velocityLossCap ?? null) === (b.adjustments.velocityLossCap ?? null) &&
      (a.adjustments.extraRestSeconds ?? 0) === (b.adjustments.extraRestSeconds ?? 0) &&
      !!a.adjustments.disablePlyo === !!b.adjustments.disablePlyo &&
      !!a.adjustments.disableBallistic === !!b.adjustments.disableBallistic &&
      !!a.adjustments.forceRecoveryBlocks === !!b.adjustments.forceRecoveryBlocks;

    const place = () => {
      if (cancelled) return;
      attempts += 1;
      const header = detectHeaderCard();
      if (!header || !header.parentElement) {
        if (attempts < 25) window.setTimeout(place, 200);
        return;
      }

      let slot = document.getElementById("dev-ate-command-card-slot");
      if (!slot) {
        slot = document.createElement("div");
        slot.id = "dev-ate-command-card-slot";
      }

      // Lota E / E3 — the readiness/decision card must lead the Today view.
      // Every Today portal (RTP, outlook, recap, RPE, more) anchors off this
      // slot, so placing the slot right AFTER the decision card pulls the whole
      // chain below the verdict. Fall back to the header only until the decision
      // card has mounted (early hydration); a later pass self-corrects.
      const decisionAnchor = detectDecisionHeroCard() ?? header;
      if (
        decisionAnchor.parentElement &&
        (slot.parentElement !== decisionAnchor.parentElement || slot.previousElementSibling !== decisionAnchor)
      ) {
        decisionAnchor.parentElement.insertBefore(slot, decisionAnchor.nextSibling);
      }

      const nextDecision = buildNormalizedDailyDecision();
      setDailyDecision((prev) => (sameDecision(prev, nextDecision) ? prev : nextDecision));
      refineLegacyDecisionCard(nextDecision);
      enforceRenderedWorkoutBlocks(nextDecision);
      setMountNode((prev) => (prev === slot ? prev : slot));

      // Re-run a few times to catch async content hydration, then stop.
      if (attempts < 8) window.setTimeout(place, 250);
    };

    place();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!mountNode || activeTab !== "today") return null;

  const copy = ateCardCopy(dailyDecision.playerState, lang === "IS" ? "IS" : "EN");
  // Matchday chip label — "MD4" → "MD-4" to match the design; other tokens
  // (e.g. "MD", game day) pass through unchanged.
  const mdChipLabel = dailyDecision.mdContext
    ? dailyDecision.mdContext.replace(/^MD(\d)$/, "MD-$1")
    : null;

  const chipColor =
    dailyDecision.playerState === "GREEN" ? "#2b8a54" :
    dailyDecision.playerState === "YELLOW" ? "#cb8420" :
    dailyDecision.playerState === "RED" ? "#b34a30" :
    "#a9a493";

  // Light "decision of the day" card (round-14a look): cream surface, a
  // state-coloured dot + "TODAY'S DECISION" kicker, the verdict as a big title,
  // and the plain reason beneath. A thin team-colour left accent keeps club
  // identity without the old full dark fill.
  const kicker = lang === "IS" ? "ÁKVÖRÐUN DAGSINS" : "TODAY'S DECISION";
  const accent = clubThemeColor ?? chipColor;

  return createPortal(
    <div
      className="mt-3 overflow-hidden rounded-2xl border border-zinc-200 bg-[#faf7f0] p-4 shadow-sm"
      style={{ borderLeft: `3px solid ${accent}` }}
    >
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: chipColor }} />
        {kicker}
      </div>
      <div className="mt-1.5 text-xl font-bold tracking-tight text-zinc-900">{copy.title}</div>
      <div className="mt-1 text-sm leading-relaxed text-zinc-600">{copy.body}</div>
      {/* Matchday + session chips — the readiness block now carries the MD
          context (E2) so today's colour, verdict, "why" line and MD live in
          one block. */}
      {(mdChipLabel || dailyDecision.sessionMode !== "pending") && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {mdChipLabel && (
            <span className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700">
              {mdChipLabel}
            </span>
          )}
          {dailyDecision.sessionMode !== "pending" && (
            <span className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600">
              {dailyDecision.sessionMode === "full" ? (lang === "IS" ? "Full æfing" : "Full session") :
               dailyDecision.sessionMode === "modified" ? (lang === "IS" ? "Aðlöguð æfing" : "Modified session") :
               (lang === "IS" ? "Endurheimt" : "Recovery session")}
            </span>
          )}
        </div>
      )}
    </div>,
    mountNode
  );
}

// ── Weekly digest card portal ───────────────────────────────────────────────
//
// "Vikan þín" — rolling 7-day summary including streak indicators.
// Sits directly under the AteCommandCard. Replaces the older StreakCard mount
// (StreakCard is still used on /team page).

// ── "See more" (Skoða meira) portal ──────────────────────────────────────────
//
// Round 14a: the daily content (decision + session) owns the top of Today; the
// deeper surfaces — Game Report, Movement, Overview — become quiet "See more"
// link rows at the bottom so they don't compete with the day. Anchored after the
// explanation card (the last visible Today card). Replaces the earlier last-match
// hero + weekly-digest portals; that content now lives on its own tabs, one tap
// away via these links (and the bottom nav).

function TodayMorePortal({ activeTab, lang, onOpen, isBasketball }: { activeTab: DevPlayerTab; lang?: "IS" | "EN"; onOpen: (tab: DevPlayerTab) => void; isBasketball?: boolean }) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  // "Set up your training" sits right under the day's session (2026-12-06), in its own slot that the Today layout puts
  // first below the grid; the rest of this portal stays at the bottom ("See more").
  const [setupNode, setSetupNode] = useState<HTMLElement | null>(null);
  // "My goal" sheet (goal plan request). Reads nothing until opened, so Today's first load is unchanged.
  const [goalOpen, setGoalOpen] = useState(false);
  // "My exercises" (player exercise picks) and "My goal": shown only when the player takes part under the team's send
  // mode ("My goal" also when they have a goal plan to look at); checked lazily, cached (2026-11-17).
  const [picksOpen, setPicksOpen] = useState(false);
  const { picks: picksOn, goal: goalOn } = useStrengthPicksEnabled();
  // Bumped when a sheet closes, so "Set up your training" re-reads what the player chose.
  const [setupKey, setSetupKey] = useState(0);
  // The guided "Set up your training" flow (2026-12-05): open at this step, or closed (null).
  const [flowStep, setFlowStep] = useState<SetupStepKey | null>(null);
  const is = lang === "IS";

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;

    const place = () => {
      if (cancelled) return;
      attempts += 1;

      // Anchor after the ATE command card (the proven mount point the old
      // last-match / weekly-digest portals used) — a sibling of the header,
      // OUTSIDE the card column whose "hide unknown cards" rule was swallowing
      // this slot when it was anchored after the explanation card. Falls back to
      // the header card.
      const ateSlot = document.getElementById("dev-ate-command-card-slot");
      const anchor = ateSlot ?? detectHeaderCard();
      if (!anchor?.parentElement) {
        if (attempts < 25) window.setTimeout(place, 300);
        return;
      }

      let slot = document.getElementById("dev-today-more-slot");
      if (!slot) {
        slot = document.createElement("div");
        slot.id = "dev-today-more-slot";
        slot.className = "mt-3";
      }

      if (slot.parentElement !== anchor.parentElement || slot.previousElementSibling !== anchor) {
        anchor.parentElement!.insertBefore(slot, anchor.nextSibling);
      }

      // The setup card's own slot: first placed just before "See more"; the Today layout (apply) then moves it to
      // right under the session.
      let setup = document.getElementById("dev-setup-steps-slot");
      if (!setup) {
        setup = document.createElement("div");
        setup.id = "dev-setup-steps-slot";
        setup.className = "mt-3";
        slot.parentElement!.insertBefore(setup, slot);
      }

      setMountNode((prev) => (prev === slot ? prev : slot));
      setSetupNode((prev) => (prev === setup ? prev : setup));
    };

    place();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!mountNode || activeTab !== "today") return null;

  // Game and Overview are not here: both sit in the bottom nav (Match / Dashboard), the coach's call 2026-12-06.
  const items: { key: DevPlayerTab; title: string; sub: string; Icon: typeof IconReport }[] = [
    { key: "stats", title: is ? "Tölfræði" : "Stats", sub: isBasketball ? (is ? "Tölfræðin þín — stig, fráköst, stoð" : "Your stats — points, rebounds, assists") : (is ? "Tölfræðin þín — tímabilið" : "Your stats — the season"), Icon: IconBarChart },
    { key: "profile", title: "My profile", sub: "All your test results and what they mean", Icon: IconZap },
    { key: "movement", title: is ? "Hreyfing" : "Movement", sub: isBasketball ? (is ? "Hreyfing — PlayerLoad, stökk, ákefð (Titan)" : "Movement — PlayerLoad, jumps, intensity (Titan)") : (is ? "Match movement — spretta, hröðun, vegalengd" : "Match movement — sprint, accel, distance"), Icon: IconActivity },
  ];

  const setupCard = (
    <ClientErrorBoundary>
      <PlayerSetupSteps lang={lang} enabled={picksOn || goalOn} refreshKey={setupKey} onOpenFlow={(step) => setFlowStep(step)} />
    </ClientErrorBoundary>
  );

  return <>
    {setupNode ? createPortal(setupCard, setupNode) : null}
    {createPortal(
    <div className="mt-3">
      {setupNode ? null : setupCard}
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">{is ? "Skoða meira" : "See more"}</div>
      {/* Compact two-column links (the coach's call, 2026-12-06): the full cards took too much of Today. The one-line
          description stays as the tooltip / screen-reader label. */}
      <div className="grid grid-cols-2 gap-1.5">
        {[
          ...items.map((it) => ({ key: it.key as string, title: it.title, sub: it.sub, Icon: it.Icon, open: () => onOpen(it.key) })),
          ...(goalOn ? [{
            key: "goal", title: is ? "Markmiðið mitt" : "My goal", Icon: IconActivity, open: () => setGoalOpen(true),
            sub: is ? "Veldu 8 vikna áætlun: hraði, hröðun, bremsun, stökk eða styrkur" : "Choose an 8-week plan: speed, acceleration, braking, jump or strength",
          }] : []),
          ...(picksOn ? [{
            key: "picks", title: is ? "Mínar æfingar" : "My exercises", Icon: IconActivity, open: () => setPicksOpen(true),
            sub: is ? "Veldu fótaæfingar og efri hluta í styrktaræfinguna" : "Choose your leg and upper-body exercises",
          }] : []),
        ].map((row) => {
          const Icon = row.Icon;
          return (
            <button
              key={row.key}
              type="button"
              onClick={row.open}
              title={row.sub}
              aria-label={`${row.title}: ${row.sub}`}
              className="flex min-h-[44px] min-w-0 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-left transition hover:bg-zinc-50"
            >
              <span className="shrink-0 text-zinc-500 [&_svg]:h-4 [&_svg]:w-4"><Icon active={false} /></span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-zinc-800">{row.title}</span>
              <span className="text-base leading-none text-zinc-300">›</span>
            </button>
          );
        })}
      </div>
      {goalOpen ? <PlayerGoalSheet
        lang={lang}
        onClose={() => { setGoalOpen(false); setSetupKey((k) => k + 1); }}
        // A goal just started from "My goal": lead straight on to the exercises when the team has a list.
        onStarted={picksOn ? () => { setGoalOpen(false); setFlowStep("legs"); } : undefined}
      /> : null}
      {picksOpen ? <PlayerExercisePicksSheet lang={lang} onClose={() => { setPicksOpen(false); setSetupKey((k) => k + 1); }} /> : null}
      {flowStep ? <PlayerSetupFlow lang={lang} startAt={flowStep} onClose={() => { setFlowStep(null); setSetupKey((k) => k + 1); }} /> : null}
    </div>,
    mountNode,
  )}
  </>;
}

// ── Return-to-training progress portal ───────────────────────────────────────
//
// For a player mid-ramp (graded return started by the coach), an encouraging
// "where am I" card: which week, a progress bar, this week's focus in plain
// words, what unlocks next, and a gentle on-track signal. Deliberately plain —
// no ACWR, no re-injury framing, no raw numbers (that lives on the coach/S&C
// surface). Self-scoped: /api/player/return-to-training reads the player from
// their own token. Renders nothing unless there's an active started plan.

const RTT_QUALITY_LABEL: Record<string, { en: string; is: string }> = {
  volume:    { en: "training volume",    is: "æfingaálag" },
  distance:  { en: "running distance",   is: "hlaupavegalengd" },
  hsr:       { en: "high-speed running", is: "hraðahlaup" },
  sprint:    { en: "sprinting",          is: "sprettir" },
  // stride / strideTop = IMA Free Running stride counts. Those bands measure how long a
  // continuous run lasted (bout duration), not speed — so they are long runs, not sprints.
  stride:    { en: "long continuous runs", is: "löng samfelld hlaup" },
  strideTop: { en: "longest continuous runs", is: "lengstu samfelldu hlaupin" },
  accel:     { en: "accelerations",      is: "hröðun" },
  decel:     { en: "decelerations",      is: "hemlun" },
  decelHigh: { en: "hard braking",       is: "kröpp hemlun" },
  cod:       { en: "change of direction", is: "stefnubreytingar" },
  efforts:   { en: "high-effort actions", is: "átök" },
};

type RttProgress = {
  active: boolean;
  currentWeek: number;
  totalWeeks: number;
  finalWeek: boolean;
  thisWeekFocus: string[];
  unlocksNext: string[];
  onTrack: "on" | "over" | null;
  sessionsThisWeek: number;
  inProgress: boolean;
  weekNumbers?: { key: string; target: number; actual: number | null; unit: string; status: string | null }[];
  todaySession?: {
    sessionType: "locomotive" | "mechanical" | "mixed";
    sessionsDone: number;
    plannedSessions: number;
    remainingSessions: number;
    fromWeekSetup: boolean;
    targets: { key: string; today: number; unit: string }[];
  } | null;
};

/**
 * Resolve the current access token, waiting for auth to restore from storage if
 * it isn't ready yet (first paint races the session hydration). Replaces the
 * portals' getSession() poll loops (up to 20× at 400ms ≈ 8s) with a single
 * onAuthStateChange wait bounded by a timeout.
 */
async function awaitAccessToken(timeoutMs = 5000): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) return session.access_token;
  return new Promise<string | null>((resolve) => {
    let done = false;
    const finish = (tok: string | null) => {
      if (done) return;
      done = true;
      try { sub.data.subscription.unsubscribe(); } catch { /* noop */ }
      clearTimeout(timer);
      resolve(tok);
    };
    const sub = supabase.auth.onAuthStateChange((_e, s) => {
      if (s?.access_token) finish(s.access_token);
    });
    const timer = setTimeout(() => finish(null), timeoutMs);
  });
}

/**
 * Deduped fetch of the player's return-to-training plan. Both the RTT progress
 * card and the team-session card need it; without sharing they fire two
 * identical requests on every Today load. A module-scoped in-flight promise
 * collapses them into ONE request (a no-token result is not cached, so a later
 * mount can retry once auth is ready).
 */
let rttOncePromise: Promise<RttProgress | null> | null = null;
function fetchRttProgressOnce(): Promise<RttProgress | null> {
  if (!rttOncePromise) {
    rttOncePromise = (async () => {
      const token = await awaitAccessToken();
      if (!token) { rttOncePromise = null; return null; }
      try {
        const res = await fetch("/api/player/return-to-training", { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) return null;
        return (await res.json()) as RttProgress;
      } catch {
        return null;
      }
    })();
  }
  return rttOncePromise;
}

function PlayerRttProgressPortal({ activeTab, lang }: { activeTab: DevPlayerTab; lang?: "IS" | "EN"; clubThemeColor?: string | null }) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [data, setData] = useState<RttProgress | null>(null);
  const [showNumbers, setShowNumbers] = useState(false);
  const is = lang === "IS";

  // Fetch the player's own plan once (shared/deduped with the team-session card).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const j = await fetchRttProgressOnce();
      if (!cancelled && j?.active) setData(j);
    })();
    return () => { cancelled = true; };
  }, []);

  // Anchor after the ATE command card slot (falls back to the header card).
  // Gated on `data.active` — matching RpeReminderPortal — so placement only runs
  // once there's content AND the Today DOM has settled (the mount-time `[]` variant
  // raced the anchor before it existed and then stopped retrying, so the card
  // silently never appeared). A MutationObserver re-inserts the slot if a React
  // re-render of the Today column drops our manually-injected node.
  useEffect(() => {
    if (!data?.active) return;
    let cancelled = false;
    let attempts = 0;
    let observer: MutationObserver | null = null;
    const ensure = () => {
      if (cancelled) return false;
      const ateSlot = document.getElementById("dev-ate-command-card-slot");
      const anchor = ateSlot ?? detectHeaderCard();
      if (!anchor?.parentElement) return false;
      let slot = document.getElementById("dev-rtt-progress-slot");
      if (!slot) { slot = document.createElement("div"); slot.id = "dev-rtt-progress-slot"; }
      if (slot.parentElement !== anchor.parentElement || slot.previousElementSibling !== anchor) {
        anchor.parentElement.insertBefore(slot, anchor.nextSibling);
      }
      setMountNode((prev) => (prev === slot ? prev : slot));
      return true;
    };
    const place = () => {
      if (cancelled) return;
      attempts += 1;
      if (!ensure() && attempts < 25) window.setTimeout(place, 300);
      else if (!observer && document.body) {
        // Keep the slot alive across Today re-renders.
        observer = new MutationObserver(() => { if (!document.getElementById("dev-rtt-progress-slot")?.isConnected) ensure(); });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    };
    const t = window.setTimeout(place, 0); // defer so setState isn't synchronous in the effect body
    return () => { cancelled = true; window.clearTimeout(t); observer?.disconnect(); };
  }, [data?.active]);

  if (!mountNode || activeTab !== "today" || !data?.active) return null;

  const label = (q: string) => (is ? RTT_QUALITY_LABEL[q]?.is : RTT_QUALITY_LABEL[q]?.en) ?? q;
  const focus = data.thisWeekFocus.map(label);
  const next = data.unlocksNext.map(label);
  const pct = Math.max(6, Math.round((data.currentWeek / Math.max(1, data.totalWeeks)) * 100));
  // RTP surfaces are ALWAYS purple in the design system (distinct from the
  // green/amber/red readiness surfaces) — see the --rtp token in globals.css.
  const accent = "#7a5cc4";

  return createPortal(
    <div className="mt-3 overflow-hidden rounded-2xl border border-[#e4dcf5] bg-[#f4f1fb] p-4 shadow-sm" style={{ borderLeft: `3px solid ${accent}` }}>
      <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
        <span aria-hidden>🏃</span>{is ? "ENDURKOMAN ÞÍN" : "YOUR RETURN TO TRAINING"}
      </div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className="font-display text-2xl font-bold tracking-tight text-zinc-900">{is ? `Vika ${data.currentWeek} af ${data.totalWeeks}` : `Week ${data.currentWeek} of ${data.totalWeeks}`}</span>
        {data.finalWeek && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">{is ? "lokavika" : "final week"}</span>}
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: accent }} />
      </div>
      <div className="mt-2 text-sm leading-relaxed text-zinc-600">
        {data.finalWeek
          ? (is ? "Lokavikan — næstum kominn í fulla æfingu. Flott vinna 💪" : "Final week — almost back to full training. Great work 💪")
          : (is ? "Þú ert að byggja þig upp, skref fyrir skref." : "You're building back up, step by step.")}
      </div>

      {/* Your session today — the estimated load for ONE session today, plus a
          plain running / change-of-direction / mixed steer. Same shared engine
          the coach's Return-to-Training page uses. */}
      {data.todaySession && data.todaySession.targets.length > 0 && (() => {
        const ts = data.todaySession!;
        const TYPE = {
          locomotive: { is: "Hlaupaáhersla", en: "Running focus", subIs: "lengri, hraðari hlaup", subEn: "longer, higher-speed running", icon: "🏃", bg: "#e0f2fe", fg: "#0369a1" },
          mechanical: { is: "Stefnubreytingar", en: "Change-of-direction focus", subIs: "klippingar & hemlun", subEn: "cutting & braking", icon: "🔄", bg: "#faf1de", fg: "#9a6410" },
          mixed:      { is: "Blönduð æfing", en: "Mixed session", subIs: "smá af hvoru", subEn: "a bit of both", icon: "⚖️", bg: "#efe8fb", fg: "#5b4794" },
        }[ts.sessionType];
        return (
          <div className="mt-3 rounded-xl border border-[#e4dcf5] bg-white/70 p-3">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
              {is ? "ÆFINGIN ÞÍN Í DAG" : "YOUR SESSION TODAY"}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-bold" style={{ background: TYPE.bg, color: TYPE.fg }}>
                <span aria-hidden>{TYPE.icon}</span>{is ? TYPE.is : TYPE.en}
              </span>
              <span className="text-[11px] text-zinc-500">{is ? TYPE.subIs : TYPE.subEn}</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {ts.targets.map((t) => (
                <div key={t.key} className="flex items-baseline justify-between gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5">
                  <span className="min-w-0 truncate text-[11px] text-zinc-500">{label(t.key)}</span>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-zinc-900">{t.today.toLocaleString()}<span className="ml-0.5 text-[10px] font-medium text-zinc-400">{t.unit}</span></span>
                </div>
              ))}
            </div>
            <div className="mt-1.5 text-[10px] text-zinc-400">
              {is ? `Áætlað fyrir eina æfingu í dag · ${ts.remainingSessions} eftir í vikunni.` : `Estimated for one session today · ${ts.remainingSessions} left this week.`}
            </div>
          </div>
        );
      })()}
      {/* Lota E / E5 — a plain count instead of an 8-item comma pile
          ("training volume, running distance, high-speed running, …"). On the
          final week it's redundant with "almost back to full training" above,
          so it's dropped entirely. */}
      {focus.length > 0 && !data.finalWeek && (
        <div className="mt-2 text-sm text-zinc-700">
          <span className="text-zinc-400">{is ? "Þessa viku: " : "This week: "}</span>
          {is ? `${focus.length} álagsþættir komnir aftur inn` : `${focus.length} training loads back in play`}
        </div>
      )}
      {next.length > 0 && !data.finalWeek && (
        <div className="mt-1 text-sm text-zinc-700">
          <span className="text-zinc-400">{is ? "Næst: " : "Next up: "}</span>
          {is ? `${next.length} til viðbótar á næstunni` : `${next.length} more coming soon`}
        </div>
      )}
      {data.onTrack === "on" && (
        <div className="mt-2 inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">{is ? "Á áætlun þessa viku ✓" : "On track this week ✓"}</div>
      )}
      {data.onTrack === "over" && (
        <div className="mt-2 text-xs leading-snug text-amber-700">{is ? "Þú ert kominn fram úr planinu vikunnar — það er í lagi að taka aðeins af. Stigvaxandi upptröppun verndar þig." : "You're ahead of this week's plan — it's okay to ease back a little. The gradual ramp protects you."}</div>
      )}
      {/* Layered read: the numbers live behind a tap so the card stays plain. */}
      {data.weekNumbers && data.weekNumbers.length > 0 ? (
        <div className="mt-3 border-t border-zinc-200/70 pt-2">
          <button
            type="button"
            onClick={() => setShowNumbers((v) => !v)}
            className="flex w-full items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500"
          >
            <span>{is ? "Sýna tölur vikunnar" : "Show this week's numbers"}</span>
            <span aria-hidden style={{ color: accent }}>{showNumbers ? "▲" : "▼"}</span>
          </button>
          {showNumbers ? (
            <div className="mt-2 space-y-1">
              {data.weekNumbers.map((n) => {
                const tone = n.status === "over" ? "text-amber-600" : n.status === "under" ? "text-zinc-500" : "text-zinc-800";
                return (
                  <div key={n.key} className="flex items-baseline justify-between gap-3 text-[12px]">
                    <span className="min-w-0 truncate text-zinc-600">{label(n.key)}</span>
                    <span className={`shrink-0 tabular-nums font-semibold ${tone}`}>
                      {n.actual != null ? n.actual.toLocaleString() : "—"}
                      <span className="text-zinc-400"> / {n.target.toLocaleString()}{n.unit ? ` ${n.unit}` : ""}</span>
                    </span>
                  </div>
                );
              })}
              <div className="pt-1 text-[10px] text-zinc-400">
                {is ? "Það sem þú hefur gert / markmið vikunnar." : "What you've done / this week's target."}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="mt-3 border-t border-zinc-200/70 pt-2 text-[11px] text-zinc-400">
        {is ? "Þjálfarinn þinn setti þetta plan með þér." : "Your coach set this plan with you."}
      </div>
    </div>,
    mountNode,
  );
}

// ── Explainable Signal Pack portal ───────────────────────────────────────────
//
// The player-voiced Signal Pack ("What your data is flagging") — cited supporting
// signals on the player's own norm. The visible Today is composed entirely from
// portals (the base PlayerClient render is a hidden source layer), so this card must
// be portal-injected like the others, not inline JSX. Resolves the player's own
// id + team from the profile, then mounts the self-fetching card; the card itself
// self-hides on clean days (no flagged signal), so an empty slot is harmless.

/**
 * Where the day's information cards live (2026-12-15, the coach: Today had too much on it): expected load, the day's
 * recap, watch recovery, supporting signals and "top speed due" sit at the top of the Dashboard. Teams without a
 * Dashboard (FREE) keep them on Today, else they would be gone. Null until the team row is read, so nothing flashes.
 */
type InfoTab = "today" | "dashboard" | null;
const INFO_SLOT_IDS = ["dev-today-load-slot", "dev-today-recap-slot", "dev-signal-pack-slot"];

function PlayerSignalPackPortal({ activeTab, infoTab, lang }: { activeTab: DevPlayerTab; infoTab: InfoTab; lang?: "IS" | "EN" }) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [ids, setIds] = useState<{ playerId: string; teamId: string } | null>(null);

  // Resolve the current player's id + team from the profile (same source PlayerClient
  // uses), then the card self-fetches its 6 signal queries. This is a supplementary
  // card that self-hides on clean days, so it's DEFERRED off the first-paint path:
  // resolving on idle keeps its ~7 queries from competing with the plan/readiness
  // fetches for the browser's limited per-origin connections during initial load.
  useEffect(() => {
    let cancelled = false;
    const resolve = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const uid = session?.user?.id;
        if (!uid) return;
        const { data: prof } = await getMyProfile(supabase, uid);
        const playerId = prof?.player_id ?? null;
        const teamId = prof?.team_id ?? null;
        if (!cancelled && playerId && teamId) setIds({ playerId, teamId });
      } catch { /* optional card — never break Today */ }
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | null = null;
    let timer: number | null = null;
    if (typeof w.requestIdleCallback === "function") {
      idleId = w.requestIdleCallback(() => { void resolve(); }, { timeout: 3000 });
    } else {
      timer = window.setTimeout(() => { void resolve(); }, 1200);
    }
    return () => {
      cancelled = true;
      if (idleId != null && typeof w.cancelIdleCallback === "function") w.cancelIdleCallback(idleId);
      if (timer != null) window.clearTimeout(timer);
    };
  }, []);

  // Anchor a full-width slot below the session/RPE block. MutationObserver re-inserts
  // it if a Today re-render drops our manually-injected node (same as the RTT portal).
  useEffect(() => {
    if (!ids) return;
    let cancelled = false;
    let attempts = 0;
    let observer: MutationObserver | null = null;
    const ensure = () => {
      if (cancelled) return false;
      const anchor =
        document.getElementById("dev-rpe-reminder-slot") ??
        document.getElementById("dev-today-load-slot") ??
        document.getElementById("dev-ate-command-card-slot") ??
        detectHeaderCard();
      if (!anchor?.parentElement) return false;
      let slot = document.getElementById("dev-signal-pack-slot");
      if (!slot) { slot = document.createElement("div"); slot.id = "dev-signal-pack-slot"; }
      if (slot.parentElement !== anchor.parentElement || slot.previousElementSibling !== anchor) {
        anchor.parentElement.insertBefore(slot, anchor.nextSibling);
      }
      setMountNode((prev) => (prev === slot ? prev : slot));
      return true;
    };
    const place = () => {
      if (cancelled) return;
      attempts += 1;
      if (!ensure() && attempts < 25) window.setTimeout(place, 300);
      else if (!observer && document.body) {
        observer = new MutationObserver(() => { if (!document.getElementById("dev-signal-pack-slot")?.isConnected) ensure(); });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    };
    const t = window.setTimeout(place, 0); // defer so setState isn't synchronous in the effect body
    return () => { cancelled = true; window.clearTimeout(t); observer?.disconnect(); };
  }, [ids]);

  // Kept mounted (hidden by the layout) on Today, so the cards are already read when the Dashboard opens and nothing
  // pushes the GPS numbers down after the "My numbers" button has scrolled to them.
  if (!mountNode || !ids || !infoTab || (activeTab !== infoTab && activeTab !== "today")) return null;

  return createPortal(
    <div className="space-y-3">
      {/* The goal plan card moved off Today (2026-12-15, the coach: it sat above the session and Today was too full):
          it is now in See more → My goal (PlayerGoalSheet). */}
      {/* Always-on daily recovery readout (self-hides when no watch data). */}
      <PlayerRecoveryTodayCard playerId={ids.playerId} lang={lang === "IS" ? "IS" : "EN"} />
      {/* Exception-only supporting signals (self-hides on clean days). */}
      <PlayerSignalPackCard playerId={ids.playerId} teamId={ids.teamId} lang={lang === "IS" ? "IS" : "EN"} />
      {/* "Top speed due" — same reminder the coach sees (10 / 21 days since 90% of own top speed).
          Self-hides when there is nothing to say; boundaried so it can never blank Today. */}
      <ClientErrorBoundary>
        <PlayerTopSpeedDueCard lang={lang === "IS" ? "IS" : "EN"} />
      </ClientErrorBoundary>
    </div>,
    mountNode,
  );
}

// ── Published team session portal ────────────────────────────────────────────
//
// A compact nudge for the coach's next published team session (the field-drill
// plan built in the session builder). Shows the next/today session and links to
// the full detail page. Time-relevant daily content, so it belongs on Today —
// the browse/overview lives at /player/sessions (also in More). Self-hides when
// there is no published upcoming session. Same reliable mount as the RTT portal.

function PlayerTeamSessionPortal({ activeTab, lang }: { activeTab: DevPlayerTab; lang?: "IS" | "EN" }) {
  const router = useRouter();
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [session, setSession] = useState<PublishedSession | null>(null);
  // When the player is on an active Return-to-Training plan, their session of the
  // day IS the RTT rehab plan (its own Today card) — so the team session must not
  // also appear as a competing "today's session". null = still resolving.
  const [rttActive, setRttActive] = useState<boolean | null>(null);
  const t = SessionCopy[lang === "IS" ? "IS" : "EN"];
  const locale = lang === "IS" ? "is-IS" : "en-GB";

  useEffect(() => {
    // Reuses the shared/deduped RTT fetch (the RTT progress card fetches the same
    // endpoint). null (no token / error) → treat RTT as inactive, i.e. keep
    // showing the session — never break Today.
    let cancelled = false;
    (async () => {
      const j = await fetchRttProgressOnce();
      if (!cancelled) setRttActive(!!j?.active);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Wait once for auth to restore (no getSession() polling storm), then try
      // the upcoming-sessions read with a couple of bounded retries for a
      // transient network/5xx error only.
      const token = await awaitAccessToken();
      if (cancelled || !token) return;
      for (let attempt = 0; attempt < 3 && !cancelled; attempt++) {
        try {
          const res = await fetch("/api/team/training-sessions?range=upcoming", { headers: { Authorization: `Bearer ${token}` } });
          const j = await res.json();
          if (cancelled) return;
          if (res.ok && j?.ok) { setSession((j.sessions ?? [])[0] ?? null); return; }
        } catch { /* fall through to a bounded retry */ }
        await new Promise((r) => setTimeout(r, 500));
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    // Wait for RTT to resolve; hide (and tear down any slot) while RTT is active.
    if (!session || rttActive !== false) {
      document.getElementById("dev-team-session-slot")?.remove();
      return;
    }
    let cancelled = false;
    let attempts = 0;
    let observer: MutationObserver | null = null;
    const ensure = () => {
      if (cancelled) return false;
      // Anchor right after the readiness DECISION card — a daily plan item
      // belongs high on Today, directly under the verdict, not buried below the
      // RTP/outlook cards where it fell below the fold.
      const anchor =
        (document.querySelector('[data-player-card="decision"]') as HTMLElement | null) ??
        (document.querySelector('[data-player-card="header"]') as HTMLElement | null) ??
        detectHeaderCard();
      if (!anchor?.parentElement) return false;
      let slot = document.getElementById("dev-team-session-slot");
      if (!slot) { slot = document.createElement("div"); slot.id = "dev-team-session-slot"; }
      if (slot.parentElement !== anchor.parentElement || slot.previousElementSibling !== anchor) {
        anchor.parentElement.insertBefore(slot, anchor.nextSibling);
      }
      setMountNode((prev) => (prev === slot ? prev : slot));
      return true;
    };
    const place = () => {
      if (cancelled) return;
      attempts += 1;
      if (!ensure() && attempts < 25) window.setTimeout(place, 300);
      else if (!observer && document.body) {
        observer = new MutationObserver(() => { if (!document.getElementById("dev-team-session-slot")?.isConnected) ensure(); });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    };
    const tmr = window.setTimeout(place, 0);
    return () => { cancelled = true; window.clearTimeout(tmr); observer?.disconnect(); };
  }, [session, rttActive]);

  if (!mountNode || activeTab !== "today" || !session || rttActive !== false) return null;

  const { drillCount, duration, targetPl } = sessionStats(session);
  const dl = dateLabel(session.session_date, locale, t);
  const isToday = t.today === dl;

  return createPortal(
    <div className="mt-3">
    <button
      type="button"
      onClick={() => router.push(`/player/sessions/${session.id}`)}
      className="block w-full rounded-2xl border border-zinc-200 bg-white p-4 text-left shadow-sm transition hover:shadow-md active:scale-[0.997]"
    >
      <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
        <span aria-hidden>📋</span>{lang === "IS" ? "NÆSTA ÆFING FRÁ ÞJÁLFARA" : "NEXT SESSION FROM YOUR COACH"}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${isToday ? "bg-emerald-100 text-emerald-700" : "bg-indigo-100 text-indigo-700"}`}>{dl}</span>
        {session.md_day && <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600">{session.md_day}</span>}
        {session.your_group?.name && (
          <span className="rounded-full bg-[var(--primary,#2740e6)]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--primary,#2740e6)]">
            {(lang === "IS" ? "Þitt lið: " : "Your team: ") + session.your_group.name}
          </span>
        )}
      </div>
      <div className="mt-1.5 font-display text-lg font-bold tracking-tight text-zinc-900">{session.session_name || "–"}</div>
      <div className="mt-0.5 text-[12px] text-zinc-500">
        {drillCount} {t.drills.toLowerCase()}
        {duration != null ? ` · ${duration} ${t.min}` : ""}
        {targetPl != null ? ` · ${t.load} ${targetPl}` : ""}
      </div>
      <div className="mt-2.5 inline-flex items-center gap-1 text-sm font-semibold text-[var(--primary,#2740e6)]">
        {lang === "IS" ? "Opna æfingu" : "Open session"} <span aria-hidden>→</span>
      </div>
    </button>
    {/* Always offer the full sessions overview too (not just this one session). */}
    <button
      type="button"
      onClick={() => router.push("/player/sessions")}
      className="mt-1.5 inline-flex items-center gap-1 px-1 text-[13px] font-semibold text-[var(--primary,#2740e6)] hover:underline"
    >
      {lang === "IS" ? "Allar æfingar" : "All sessions"} <span aria-hidden>→</span>
    </button>
    </div>,
    mountNode,
  );
}

// ── Today's expected load portal ─────────────────────────────────────────────
//
// A forward-looking "what's coming today" card: the microcycle outlook (effort
// band + intensity meter, ~duration, focus, % of a match, a plain reason) and
// the player's own target — eased when their own check-in is yellow/red. Plain
// and anticipatory; the raw target AU is framed with "% of a match". Data from
// /api/player/today-load (shared source with the coach Pre-session report), so
// the player's outlook can never disagree with the coach plan. Self-hides on
// off-days / no plan. Same reliable mount as PlayerRttProgressPortal.

// Type + card live in ./TodayOutlook now (shared with /player/sessions, which
// shows the full card). On Today we render only a compact teaser that links to
// the sessions page — the football-session detail lives next to the coach's
// posted session, not on the Today tab.

function PlayerTodayLoadPortal({ activeTab, infoTab, lang, clubThemeColor }: { activeTab: DevPlayerTab; infoTab: InfoTab; lang?: "IS" | "EN"; clubThemeColor?: string | null }) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [data, setData] = useState<TodayLoad | null>(null);
  const is = lang === "IS";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) return;
        const res = await fetch("/api/player/today-load", { headers: { Authorization: `Bearer ${token}` } });
        const j = (await res.json()) as TodayLoad;
        if (!cancelled && res.ok && j?.show) setData(j);
      } catch { /* optional card — never break Today */ }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!data?.show) return;
    let cancelled = false;
    let attempts = 0;
    let observer: MutationObserver | null = null;
    const ensure = () => {
      if (cancelled) return false;
      const ateSlot = document.getElementById("dev-ate-command-card-slot");
      const anchor = ateSlot ?? detectHeaderCard();
      if (!anchor?.parentElement) return false;
      let slot = document.getElementById("dev-today-load-slot");
      if (!slot) { slot = document.createElement("div"); slot.id = "dev-today-load-slot"; }
      if (slot.parentElement !== anchor.parentElement || slot.previousElementSibling !== anchor) {
        anchor.parentElement.insertBefore(slot, anchor.nextSibling);
      }
      setMountNode((prev) => (prev === slot ? prev : slot));
      return true;
    };
    const place = () => {
      if (cancelled) return;
      attempts += 1;
      if (!ensure() && attempts < 25) window.setTimeout(place, 300);
      else if (!observer && document.body) {
        observer = new MutationObserver(() => { if (!document.getElementById("dev-today-load-slot")?.isConnected) ensure(); });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    };
    const t = window.setTimeout(place, 0);
    return () => { cancelled = true; window.clearTimeout(t); observer?.disconnect(); };
  }, [data?.show]);

  if (!mountNode || activeTab !== infoTab || !data?.show) return null;

  const accent = clubThemeColor ?? "#2b8a54";

  // Today shows only a compact teaser that deep-links to /player/sessions, where
  // the full field-session outlook sits beside the coach's posted session.
  return createPortal(
    <Link
      href="/player/sessions"
      className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-[#faf7f0] px-4 py-3 text-sm shadow-sm transition-colors active:bg-zinc-100"
      style={{ borderLeft: `3px solid ${accent}` }}
    >
      <TodayOutlookTeaser data={data} is={is} />
      <span className="shrink-0 text-zinc-400" aria-hidden>→</span>
    </Link>,
    mountNode,
  );
}

// ── Today recap portal (close the loop) ──────────────────────────────────────
//
// The evening resolution to the morning outlook: predicted vs actual for today
// plus one honest, positive insight. Appears only once a real session lands.
// Health-first framing — plan-adherence, NOT "you topped your load": over-plan
// is a recovery nudge, never a celebration. Layered read: verdict → planned vs
// actual → provenance behind "details". Same reliable mount as the other cards.

type RecapStrideVerdict = {
  verdict: "normal" | "shortened" | "lengthened" | "unmeasurable";
  kind: "match" | "big_session" | "light_session";
  strideLengthM: number | null;
  normM: number | null;
  deltaPct: number | null;
  historyN: number;
  confidence: number;
  provisional: boolean;
  reason: string;
  reasonIs: string;
};

type TodayRecap = {
  show: boolean;
  mdLabel: string | null;
  plannedTarget: number | null;
  plannedN: number;
  actual: number | null;
  adherencePct: number | null;
  status: "on" | "over" | "well_over" | "under" | "well_under" | null;
  eased: "yellow" | "red" | null;
  insightKind: "pb" | "adherence" | "readiness" | null;
  pb: { exercise: string; deltaKg: number } | null;
  strideVerdict?: RecapStrideVerdict | null;
};

const RECAP_VERDICT: Record<"on" | "over" | "well_over" | "under" | "well_under", { en: string; is: string; dot: string }> = {
  on:         { en: "On plan — you trained like a typical", is: "Á áætlun — þú æfðir eins og venjulegur", dot: "#2b8a54" },
  under:      { en: "Lighter than your usual", is: "Léttari en venjulegur", dot: "#2740e6" },
  well_under: { en: "Much lighter than your usual", is: "Mun léttari en venjulegur", dot: "#2740e6" },
  over:       { en: "A bigger day than your usual", is: "Stærri dagur en venjulegur", dot: "#de9328" },
  well_over:  { en: "Much bigger than your usual", is: "Mun stærri en venjulegur", dot: "#a83e28" },
};

/**
 * "My GPS & movement numbers" (2026-12-15) — one button right under the decision on Today that opens the Dashboard's
 * GPS / IMA numbers on the player's latest GPS day (players could not find them: they sat in the Dashboard tab inside
 * the readiness card). Always shown (Pro, football): a player who wore no vest still finds the page; when he has a GPS
 * day in the pager's reach (6 days) the button opens on it, else on today.
 */
function PlayerGpsButtonPortal({ activeTab, lang, onOpen }: { activeTab: DevPlayerTab; lang?: "IS" | "EN"; onOpen: (date: string | null) => void }) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const is = lang === "IS";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) return;
        const res = await fetch("/api/player/last-session", { headers: { Authorization: `Bearer ${token}` } });
        const j = (await res.json()) as { show?: boolean; date?: string };
        if (!cancelled && res.ok && j?.show && j.date) setDate(j.date);
      } catch { /* optional button — never break Today */ }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    let observer: MutationObserver | null = null;
    const ensure = () => {
      if (cancelled) return false;
      const ateSlot = document.getElementById("dev-ate-command-card-slot");
      const anchor = ateSlot ?? detectHeaderCard();
      if (!anchor?.parentElement) return false;
      let slot = document.getElementById("dev-gps-button-slot");
      if (!slot) { slot = document.createElement("div"); slot.id = "dev-gps-button-slot"; }
      if (slot.parentElement !== anchor.parentElement || slot.previousElementSibling !== anchor) {
        anchor.parentElement.insertBefore(slot, anchor.nextSibling);
      }
      setMountNode((prev) => (prev === slot ? prev : slot));
      return true;
    };
    const place = () => {
      if (cancelled) return;
      attempts += 1;
      if (!ensure() && attempts < 25) window.setTimeout(place, 300);
      else if (!observer && document.body) {
        observer = new MutationObserver(() => { if (!document.getElementById("dev-gps-button-slot")?.isConnected) ensure(); });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    };
    const t = window.setTimeout(place, 0);
    return () => { cancelled = true; window.clearTimeout(t); observer?.disconnect(); };
  }, []);

  if (!mountNode || activeTab !== "today") return null;
  return createPortal(
    <button
      type="button"
      onClick={() => onOpen(date)}
      className="mt-3 flex w-full items-center justify-between gap-3 rounded-2xl bg-[#2740e6] px-4 py-3 text-left text-white shadow-sm hover:bg-[#1f33c0]"
    >
      <span>
        <span className="block text-[15px] font-bold leading-tight">{is ? "Tölurnar mínar — GPS og hreyfing" : "My numbers — GPS and movement"}</span>
        <span className="block text-[12px] text-white/80">{is ? "Vegalengd, hraði, hraðanir og hvert drill eftir æfingar og leiki" : "Distance, speed, accelerations and each drill after training and matches"}</span>
      </span>
      <span aria-hidden className="text-[20px]">→</span>
    </button>,
    mountNode,
  );
}

function PlayerTodayRecapPortal({ activeTab, infoTab, lang, clubThemeColor }: { activeTab: DevPlayerTab; infoTab: InfoTab; lang?: "IS" | "EN"; clubThemeColor?: string | null }) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [data, setData] = useState<TodayRecap | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const is = lang === "IS";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) return;
        const res = await fetch("/api/player/today-recap", { headers: { Authorization: `Bearer ${token}` } });
        const j = (await res.json()) as TodayRecap;
        if (!cancelled && res.ok && j?.show) setData(j);
      } catch { /* optional card — never break Today */ }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!data?.show) return;
    let cancelled = false;
    let attempts = 0;
    let observer: MutationObserver | null = null;
    const ensure = () => {
      if (cancelled) return false;
      const ateSlot = document.getElementById("dev-ate-command-card-slot");
      const anchor = ateSlot ?? detectHeaderCard();
      if (!anchor?.parentElement) return false;
      let slot = document.getElementById("dev-today-recap-slot");
      if (!slot) { slot = document.createElement("div"); slot.id = "dev-today-recap-slot"; }
      if (slot.parentElement !== anchor.parentElement || slot.previousElementSibling !== anchor) {
        anchor.parentElement.insertBefore(slot, anchor.nextSibling);
      }
      setMountNode((prev) => (prev === slot ? prev : slot));
      return true;
    };
    const place = () => {
      if (cancelled) return;
      attempts += 1;
      if (!ensure() && attempts < 25) window.setTimeout(place, 300);
      else if (!observer && document.body) {
        observer = new MutationObserver(() => { if (!document.getElementById("dev-today-recap-slot")?.isConnected) ensure(); });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    };
    const t = window.setTimeout(place, 0);
    return () => { cancelled = true; window.clearTimeout(t); observer?.disconnect(); };
  }, [data?.show]);

  if (!mountNode || activeTab !== infoTab || !data?.show) return null;

  const accent = clubThemeColor ?? "#2b8a54";
  const md = data.mdLabel ?? "";
  const plannedShown = data.plannedTarget != null && data.actual != null && data.status != null;
  const v = data.status ? RECAP_VERDICT[data.status] : null;
  const overshoot = data.status === "over" || data.status === "well_over";
  // Verdict line: base + MD + (recovery nudge on overshoot | eased note on under).
  const easedNote = data.eased && (data.status === "under" || data.status === "well_under");
  const verdict = v
    ? `${is ? v.is : v.en} ${md}`.trim()
      + (overshoot ? (is ? " — settu endurheimt í forgang." : " — make recovery a priority.")
        : easedNote ? (is ? " — skynsamlegt miðað við líðan þína í dag." : " — a smart call for how you felt today.")
        : ".")
    : "";

  const insight = data.insightKind === "pb" && data.pb
    ? (is ? `Nýtt PB í ræktinni í dag: ${data.pb.exercise} +${data.pb.deltaKg}kg 💪` : `New gym PB today: ${data.pb.exercise} +${data.pb.deltaKg}kg 💪`)
    : data.insightKind === "adherence"
      ? (is ? "Flott stjórn — nákvæmlega í þínum takti." : "Nicely controlled — right in your rhythm.")
      : data.insightKind === "readiness"
        ? (is ? "Góð ákvörðun að taka því rólega — þannig heldurðu þér ferskum." : "Good call taking it easy — that's how you stay fresh.")
        : null;

  // Post-match stride verdict — "still pushing, or just turning his legs over?"
  const sv = data.strideVerdict ?? null;
  const svBadge = sv ? strideVerdictBadge(sv, is ? "IS" : "EN") : null;

  return createPortal(
    <div className="mt-3 overflow-hidden rounded-2xl border border-zinc-200 bg-[#faf7f0] p-4 shadow-sm" style={{ borderLeft: `3px solid ${accent}` }}>
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
        <span aria-hidden>✅</span>{is ? "DAGURINN ÞINN" : "YOUR DAY"}
      </div>

      {plannedShown && v && (
        <>
          {/* Layer 0 — verdict */}
          <div className="mt-1.5 flex items-start gap-2">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: v.dot }} />
            <span className="text-[15px] font-bold leading-snug tracking-tight text-zinc-900">{verdict}</span>
          </div>

          {/* Layer 1 — planned vs actual + insight */}
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
            <span><span className="text-zinc-400">{is ? "Venjulega" : "Usual"} </span><span className="font-semibold text-zinc-700">~{data.plannedTarget}</span></span>
            <span><span className="text-zinc-400">{is ? "Í dag" : "Today"} </span><span className="font-semibold text-zinc-900">~{data.actual}</span></span>
            {data.adherencePct != null && <span className="text-xs text-zinc-500">({data.adherencePct}%)</span>}
          </div>
          {insight && <div className="mt-1.5 text-sm text-zinc-700">{insight}</div>}
        </>
      )}

      {/* Stride length verdict (post-match) — its own layered read inside the card */}
      {sv && svBadge && (
        <div className={`border-zinc-200/70 ${plannedShown ? "mt-3 border-t pt-2.5" : "mt-1.5"}`}>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
            {is ? "SKREFLENGD" : "STRIDE LENGTH"}
          </div>
          {/* Layer 0 — one-line verdict */}
          <div className="mt-1 flex items-start gap-2">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: svBadge.dot }} />
            <span className="text-[15px] font-bold leading-snug tracking-tight text-zinc-900">{svBadge.label}</span>
          </div>
          {/* Layer 1 — the plain why + the two numbers */}
          <div className="mt-1 text-sm leading-snug text-zinc-700">{is ? sv.reasonIs : sv.reason}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {sv.strideLengthM != null && (
              <span><span className="text-zinc-400">{is ? "Í dag" : "Today"} </span><span className="font-semibold text-zinc-900">{sv.strideLengthM} m</span></span>
            )}
            {sv.normM != null && (
              <span><span className="text-zinc-400">{is ? "Venjulega" : "Usual"} </span><span className="font-semibold text-zinc-700">{sv.normM} m</span></span>
            )}
            {sv.provisional && (
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-500">
                {is ? `Lítið öryggi · ${sv.historyN} leikir` : `Low confidence · ${sv.historyN} matches`}
              </span>
            )}
          </div>
        </div>
      )}

      {(plannedShown || sv) && (
        <button type="button" onClick={() => setShowDetails((s) => !s)} className="mt-2 text-[11px] font-semibold text-zinc-500 hover:text-zinc-700">
          {showDetails ? (is ? "Fela smáatriði ▲" : "Hide details ▲") : (is ? "Smáatriði ▼" : "Details ▼")}
        </button>
      )}
      {showDetails && (
        <div className="mt-1.5 space-y-1.5 border-t border-zinc-200/70 pt-2 text-[11px] leading-snug text-zinc-500">
          {plannedShown && (
            <div>{is
              ? `Í dag = mæld álagsgögn (áætluð álög undanskilin). Venjulega = þitt ${md} meðaltal úr ${data.plannedN} æfingum. Þetta er samanburður við þinn eigin takt — ekki keppni um hæsta álag.`
              : `Today = measured load (estimated loads excluded). Usual = your ${md} average from ${data.plannedN} sessions. This compares to your own rhythm — not a contest for the highest load.`}</div>
          )}
          {sv && (
            <div>{is
              ? `Skreflengd = vegalengd ÷ skref í löngum samfelldum hlaupum (18 sek eða lengri, eftir lengd hlaups í IMA — ekki hraða). Borið saman við þína eigin leiki (${sv.historyN}); flaggað við 2,5 staðalfrávik (viðmið MicroPulse; Girard 2011 og Morin 2011 skoðuðu endurtekna spretti, ekki löng hlaup).`
              : `Stride length = distance ÷ strides in long continuous runs (18 s or more, from IMA free-running run length — not speed). Compared to your own matches (${sv.historyN}); flagged at 2.5 SD (MicroPulse's line; Girard 2011 and Morin 2011 studied repeated sprints, not long runs).`}</div>
          )}
        </div>
      )}
    </div>,
    mountNode,
  );
}

// ── Daily-nudge opt-in toggles ───────────────────────────────────────────────
//
// Opt-IN toggles for the gentle morning outlook + evening recap push nudges.
// Off by default; shown only once the player has granted push (so the toggles
// are meaningful). Sits quietly at the bottom of Today. Easy to turn off.

function NudgeRow({ label, sub, enabled, onToggle }: { label: string; sub: string; enabled: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} className="flex w-full items-center justify-between gap-3 py-1.5 text-left">
      <span className="min-w-0">
        <span className="block text-sm text-zinc-800">{label}</span>
        <span className="block text-[11px] text-zinc-400">{sub}</span>
      </span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${enabled ? "bg-emerald-500" : "bg-zinc-300"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${enabled ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

// A prominent, top-of-Today banner that lets a player turn push on. This is the
// "always visible" entry point — it sits ABOVE the decision card (not buried at
// the bottom), and it's the single gateway for ALL reminders (check-in, RPE,
// morning/evening). Shows only when push is NOT granted; disappears once enabled.
// Dismiss is session-only (state, never persisted) so it can never hide for good —
// the original bug was a permanent localStorage dismiss.
function PlayerEnableNotifBanner({ activeTab, lang }: { activeTab: DevPlayerTab; lang?: "IS" | "EN" }) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [granted, setGranted] = useState<boolean | null>(null);
  const [enabling, setEnabling] = useState(false);
  const [err, setErr] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const is = lang === "IS";

  useEffect(() => {
    const t = window.setTimeout(() => {
      try { setGranted(typeof Notification !== "undefined" && Notification.permission === "granted"); }
      catch { setGranted(true); } // can't tell → don't nag
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const needsEnable = granted === false && !dismissed;

  useEffect(() => {
    if (!needsEnable) return;
    let cancelled = false; let attempts = 0; let observer: MutationObserver | null = null;
    const ensure = () => {
      if (cancelled) return false;
      let slot = document.getElementById("dev-enable-notif-slot");
      if (!slot) { slot = document.createElement("div"); slot.id = "dev-enable-notif-slot"; }
      // Anchor ABOVE the decision hero card so it's the first thing on Today.
      const decision = detectDecisionHeroCard();
      if (decision?.parentElement) {
        if (slot.nextElementSibling !== decision) decision.parentElement.insertBefore(slot, decision);
        setMountNode((p) => (p === slot ? p : slot));
        return true;
      }
      const header = detectHeaderCard();
      if (header?.parentElement) {
        if (slot.previousElementSibling !== header) header.parentElement.insertBefore(slot, header.nextSibling);
        setMountNode((p) => (p === slot ? p : slot));
        return true;
      }
      return false;
    };
    const place = () => {
      if (cancelled) return;
      attempts += 1;
      if (!ensure() && attempts < 25) window.setTimeout(place, 300);
      else if (!observer && document.body) {
        observer = new MutationObserver(() => { if (!document.getElementById("dev-enable-notif-slot")?.isConnected) ensure(); });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    };
    const t = window.setTimeout(place, 0);
    return () => { cancelled = true; window.clearTimeout(t); observer?.disconnect(); };
  }, [needsEnable]);

  const enable = async () => {
    setEnabling(true); setErr(false);
    try {
      await enablePushReminders();
      try { setGranted(typeof Notification !== "undefined" && Notification.permission === "granted"); } catch { /* ignore */ }
    } catch { setErr(true); }
    finally { setEnabling(false); }
  };

  if (!mountNode || activeTab !== "today" || !needsEnable) return null;

  return createPortal(
    <div className="mb-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-bold text-foreground">🔔 {is ? "Kveiktu á tilkynningum" : "Turn on notifications"}</div>
          <div className="mt-0.5 text-[13px] text-zinc-600">
            {is ? "Fáðu áminningar um check-in og RPE, auk daglegrar yfirsýnar." : "Get reminders for check-in and RPE, plus your daily outlook."}
          </div>
          {err ? <div className="mt-1 text-[12px] text-red-600">{is ? "Tókst ekki — leyfðu tilkynningar í stillingum símans." : "Couldn't enable — allow notifications in your phone settings."}</div> : null}
        </div>
        <button type="button" onClick={() => setDismissed(true)} className="shrink-0 text-[11px] text-zinc-400 hover:text-zinc-600">{is ? "Ekki núna" : "Not now"}</button>
      </div>
      <button
        type="button"
        onClick={enable}
        disabled={enabling}
        className="mt-3 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
      >
        {enabling ? (is ? "Kveiki…" : "Enabling…") : (is ? "Kveikja á tilkynningum" : "Enable notifications")}
      </button>
    </div>,
    mountNode,
  );
}

function PlayerNudgePrefsPortal({ activeTab, lang }: { activeTab: DevPlayerTab; lang?: "IS" | "EN" }) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [prefs, setPrefs] = useState<{ daily_outlook: boolean; daily_recap: boolean; personal_best: boolean } | null>(null);
  const [granted, setGranted] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const is = lang === "IS";

  useEffect(() => {
    const t = window.setTimeout(() => {
      try { setGranted(typeof Notification !== "undefined" && Notification.permission === "granted"); } catch { setGranted(false); }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!granted) return;
    let cancelled = false;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) return;
        const res = await fetch("/api/player/notification-prefs", { headers: { Authorization: `Bearer ${token}` } });
        const j = await res.json();
        if (!cancelled && res.ok && j?.prefs) setPrefs(j.prefs);
      } catch { /* optional */ }
    })();
    return () => { cancelled = true; };
  }, [granted]);

  useEffect(() => {
    if (!prefs) return;
    let cancelled = false;
    let attempts = 0;
    let observer: MutationObserver | null = null;
    const ensure = () => {
      if (cancelled) return false;
      let slot = document.getElementById("dev-nudge-prefs-slot");
      if (!slot) { slot = document.createElement("div"); slot.id = "dev-nudge-prefs-slot"; }
      // Lota E / E3 — nudges belong at the very BOTTOM, below the session. The
      // decision card is in the main-grid LEFT column, but the session /
      // after-session live in the RIGHT column (which stacks below on mobile),
      // so appending to the left column still left nudges above the session.
      // Append after the whole main grid instead (its parent = the page content
      // wrapper) so nudges sit below everything. The portal self-hides off-Today
      // (activeTab guard), so it needs no per-tab visibility handling here.
      const leftColumn = detectDecisionHeroCard()?.parentElement ?? null;
      const mainGrid = leftColumn?.parentElement ?? null;
      const contentWrapper = mainGrid?.parentElement ?? null;
      if (contentWrapper && mainGrid) {
        if (slot.parentElement !== contentWrapper || slot !== contentWrapper.lastElementChild) {
          contentWrapper.appendChild(slot);
        }
        setMountNode((prev) => (prev === slot ? prev : slot));
        return true;
      }
      const anchor = document.getElementById("dev-today-more-slot") ?? document.getElementById("dev-ate-command-card-slot") ?? detectHeaderCard();
      if (!anchor?.parentElement) return false;
      if (slot.parentElement !== anchor.parentElement || slot.previousElementSibling !== anchor) {
        anchor.parentElement.insertBefore(slot, anchor.nextSibling);
      }
      setMountNode((prev) => (prev === slot ? prev : slot));
      return true;
    };
    const place = () => {
      if (cancelled) return;
      attempts += 1;
      if (!ensure() && attempts < 25) window.setTimeout(place, 300);
      else if (!observer && document.body) {
        observer = new MutationObserver(() => { if (!document.getElementById("dev-nudge-prefs-slot")?.isConnected) ensure(); });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    };
    const t = window.setTimeout(place, 0);
    return () => { cancelled = true; window.clearTimeout(t); observer?.disconnect(); };
  }, [prefs]);

  const toggle = async (type: "daily_outlook" | "daily_recap" | "personal_best") => {
    if (!prefs) return;
    const next = !prefs[type];
    setPrefs({ ...prefs, [type]: next }); // optimistic
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) return;
      await fetch("/api/player/notification-prefs", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ notification_type: type, enabled: next }),
      });
    } catch { setPrefs((p) => (p ? { ...p, [type]: !next } : p)); /* revert */ }
  };

  if (!mountNode || activeTab !== "today" || !granted || !prefs) return null;

  // Design spec: nudges collapse to ONE muted line by default (state + a
  // "Manage" affordance). Tapping expands the toggles inline so no reminder
  // control is removed — it just stops being a hero card on Today.
  const anyOn = prefs.daily_outlook || prefs.daily_recap || prefs.personal_best;
  const stateText = is
    ? (anyOn ? "Daglegar áminningar eru á" : "Daglegar áminningar eru af")
    : (anyOn ? "Daily reminders are on" : "Daily reminders are off");

  return createPortal(
    <div className="mt-3">
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="flex w-full items-center justify-between gap-2 px-1 py-2 text-left"
        >
          <span className="text-xs text-zinc-400">{stateText}</span>
          <span className="text-xs font-medium text-primary">{is ? "Stjórna ›" : "Manage ›"}</span>
        </button>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">{is ? "DAGLEGAR ÁMINNINGAR" : "DAILY NUDGES"}</div>
            <button type="button" onClick={() => setExpanded(false)} className="text-xs text-zinc-400 hover:text-zinc-600">{is ? "Fela" : "Hide"}</button>
          </div>
          <div className="mt-1.5 divide-y divide-zinc-100">
            <NudgeRow label={is ? "Morgunn: áætlun dagsins" : "Morning: today's outlook"} sub={is ? "Stutt yfirsýn yfir daginn" : "A quick look at your day"} enabled={prefs.daily_outlook} onToggle={() => toggle("daily_outlook")} />
            <NudgeRow label={is ? "Kvöld: hvernig gekk" : "Evening: how it went"} sub={is ? "Samanburður við þinn takt" : "How today compared to your usual"} enabled={prefs.daily_recap} onToggle={() => toggle("daily_recap")} />
            <NudgeRow label={is ? "🏆 Persónuleg met" : "🏆 Personal bests"} sub={is ? "Fáðu tilkynningu þegar þú slærð þitt eigið met" : "Get a ping when you beat your own record"} enabled={prefs.personal_best} onToggle={() => toggle("personal_best")} />
          </div>
          <p className="mt-2 text-[10px] text-zinc-400">{is ? "Slökkt sjálfgefið. Þú stjórnar þessu — engin pressa." : "Off by default. You're in control — no pressure."}</p>
        </div>
      )}
    </div>,
    mountNode,
  );
}

// ── Contextual RPE reminder portal ───────────────────────────────────────────
//
// RPE is a time-sensitive daily action (log it right after training), not an
// analysis — so instead of burying it behind the More-sheet, a prominent nudge
// appears on Today ONLY when a session is expected today and RPE hasn't been
// logged yet. It reuses the existing /api/player/session-rpe/status endpoint
// (state === "REMINDER_DUE_TODAY"); once submitted the card self-hides. Tapping
// through opens the RPE tab where the full form + history live.

function RpeReminderPortal({ activeTab, lang, onLogRpe }: { activeTab: DevPlayerTab; lang?: "IS" | "EN"; onLogRpe: () => void }) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [due, setDue] = useState(false);
  const is = lang === "IS";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) return;
        const json = (await getJsonCached("/api/player/session-rpe/status", session.access_token, { ttlMs: 15_000 })).json;
        if (!cancelled && json?.ok && json.status?.state === "REMINDER_DUE_TODAY") setDue(true);
      } catch { /* soft — no reminder if status can't be read */ }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!due) return;
    let cancelled = false;
    let attempts = 0;

    const place = () => {
      if (cancelled) return;
      attempts += 1;
      // Anchor just after the ATE command card so the RPE nudge sits directly
      // under the readiness decision, above the last-match hero.
      const ateSlot = document.getElementById("dev-ate-command-card-slot");
      const anchor = ateSlot ?? detectHeaderCard();
      if (!anchor?.parentElement) {
        if (attempts < 25) window.setTimeout(place, 300);
        return;
      }
      let slot = document.getElementById("dev-rpe-reminder-slot");
      if (!slot) {
        slot = document.createElement("div");
        slot.id = "dev-rpe-reminder-slot";
        slot.className = "mt-3";
      }
      if (slot.parentElement !== anchor.parentElement || slot.previousElementSibling !== anchor) {
        anchor.parentElement!.insertBefore(slot, anchor.nextSibling);
      }
      setMountNode((prev) => (prev === slot ? prev : slot));
    };

    place();
    return () => { cancelled = true; };
  }, [due]);

  if (!mountNode || activeTab !== "today" || !due) return null;

  // Compact tappable row (design spec 22a): [RPE badge] title · subtitle · ›.
  // It sits under the session — a quick action, not a hero card.
  return createPortal(
    <button
      type="button"
      onClick={onLogRpe}
      className="mt-3 flex w-full items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-left transition hover:bg-primary/10"
    >
      <span className="inline-flex shrink-0 items-center rounded-md bg-primary/10 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-primary">
        RPE
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-primary">
          {is ? "Skráðu RPE fyrir æfingu dagsins" : "Log today's session RPE"}
        </span>
        <span className="block text-xs text-slate-600">
          {is ? "30 sek — stillir áætlun morgundagsins" : "30 sec — tunes tomorrow's plan"}
        </span>
      </span>
      <span aria-hidden className="shrink-0 text-lg leading-none text-slate-400">›</span>
    </button>,
    mountNode,
  );
}

// ── PWA detection ────────────────────────────────────────────────────────────

function usePwaMode(): boolean {
  const [isPwa, setIsPwa] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(display-mode: standalone)");
    const update = () => setIsPwa(mq.matches || !!(navigator as any).standalone);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return isPwa;
}

// ── PWA bottom nav icons ──────────────────────────────────────────────────────

function IconHome({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12L12 4l9 8" />
      <path d="M9 21V12h6v9" />
    </svg>
  );
}
function IconActivity({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}
function IconBarChart({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="12" width="4" height="9" />
      <rect x="10" y="7" width="4" height="14" />
      <rect x="17" y="3" width="4" height="18" />
    </svg>
  );
}
function IconClock({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 15" />
    </svg>
  );
}
function IconZap({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

function IconDumbbell({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M6.5 6.5h11M6.5 17.5h11" />
      <rect x="2" y="6.5" width="4.5" height="11" rx="1" />
      <rect x="17.5" y="6.5" width="4.5" height="11" rx="1" />
      <path d="M12 6.5v11" />
    </svg>
  );
}

function IconChat({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
    </svg>
  );
}

function IconTeam({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 00-3-3.87" />
      <path d="M16 3.13a4 4 0 010 7.75" />
    </svg>
  );
}

function IconReport({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h2v4H8zM14 11h2v6h-2z" />
    </svg>
  );
}

function IconSessions({ active }: { active: boolean }) {
  // Clipboard + lines — a coach's published session plan.
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 4H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-3" />
      <rect x="9" y="2" width="6" height="4" rx="1" />
      <path d="M8 11h8M8 15h8" />
    </svg>
  );
}

function IconShield({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

function IconMoreH({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="5" cy="12" r="1.5" fill="currentColor" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" />
    </svg>
  );
}

// ── PWA bottom navigation bar ────────────────────────────────────────────────
// Split into PRIMARY (always-visible at the bottom, max 5 incl. More button)
// and SECONDARY (opens in a bottom-sheet via More). 9 tabs crammed in at
// text-[9px] was unusable on iPhones — labels ran together. Best-practice
// mobile nav is 4-5 primary items; the rest go behind More.

// Primary (bottom bar): Today · Match · RPE · Dashboard · More (Lota E / E6).
// These are the daily / high-value surfaces. Movement is an analysis surface
// viewed less often, so it lives in the More-sheet alongside Chat and History,
// and is also surfaced on Today via the "See more" section. Four primary + More
// keeps the bar readable on a phone (three when wellness/RPE is hidden). minTier
// is unchanged so the free/pro/elite locks hold; no tab removed.
// NOTE (deferred): the design spec (21d) swaps one slot for an "Endurhæft" item
// for RTP-active players. That needs a dedicated player-facing RTP surface,
// which does not exist yet (the RTP progress lives only in the Today card), so
// it is intentionally not wired here — no dead nav item.
const PWA_PRIMARY_TABS = [
  { key: "today"      as DevPlayerTab, tabKey: "today"      as const, Icon: IconHome,     minTier: "free" as const, href: null as string | null },
  // Sessions ("Æfingar") — the practice page, promoted to the primary bar so it's one tap
  // from Today. href-based: it navigates to /player/sessions rather than switching a tab.
  { key: "today"      as DevPlayerTab, tabKey: "team"       as const, Icon: IconSessions, minTier: "free" as const, href: "/player/sessions" as string | null, labelOverride: { IS: "Æfingar", EN: "Sessions" } as { IS: string; EN: string } | undefined },
  { key: "gamereport" as DevPlayerTab, tabKey: "gamereport" as const, Icon: IconReport,   minTier: "free" as const, href: null as string | null },
  // RPE is a daily action (log right after training) → give it a primary slot
  // (per the round-14a note that RPE also belongs in the bottom bar). Movement
  // stays in the More-sheet and is surfaced on Today via the "See more" section.
  { key: "rpe"        as DevPlayerTab, tabKey: "rpe"        as const, Icon: IconActivity, minTier: "pro"  as const, href: null as string | null },
  { key: "dashboard"  as DevPlayerTab, tabKey: "dashboard"  as const, Icon: IconBarChart, minTier: "pro"  as const, href: null as string | null },
];

const PWA_SECONDARY_TABS = [
  { key: "movement" as DevPlayerTab, tabKey: "movement" as const, Icon: IconActivity, minTier: "free"  as const, href: null as string | null },
  { key: "stats"    as DevPlayerTab, tabKey: "stats"    as const, Icon: IconBarChart, minTier: "free"  as const, href: null as string | null },
  // Scouting — opponent scout the coach sends (basketball only). Filtered out for
  // non-basketball teams in PWABottomNav, like `rpe` under hideWellness.
  { key: "scouting" as DevPlayerTab, tabKey: "scouting" as const, Icon: IconReport,   minTier: "free"  as const, href: null as string | null },
  { key: "chat"     as DevPlayerTab, tabKey: "chat"     as const, Icon: IconChat,     minTier: "free"  as const, href: null as string | null },
  { key: "history"  as DevPlayerTab, tabKey: "history"  as const, Icon: IconClock,    minTier: "free"  as const, href: null as string | null },
  { key: "strength" as DevPlayerTab, tabKey: "strength" as const, Icon: IconDumbbell, minTier: "pro"   as const, href: null as string | null },
  // No secondary tab is Elite-only since My profile replaced the VALD tab; the type keeps "elite" for the badge.
  { key: "profile"  as DevPlayerTab, tabKey: "profile"  as const, Icon: IconZap,      minTier: "free"  as "free" | "pro" | "elite", href: null as string | null },
  { key: "privacy"  as DevPlayerTab, tabKey: "privacy"  as const, Icon: IconShield,   minTier: "free"  as const, href: null as string | null },
];

// FREE clubs (trial over, Nov 2026): these read GPS / match data, which is Pro. Free keeps Today, check-in,
// sessions, chat, history and privacy. Personal-trainer teams are never locked (see freeLock.ts).
const FREE_LOCKED_PLAYER_TABS = new Set<DevPlayerTab>(["gamereport", "movement", "stats"]);

// Kept for backwards-compat with anything still importing the old name.
const PWA_NAV_TAB_KEYS = [...PWA_PRIMARY_TABS, ...PWA_SECONDARY_TABS];
void PWA_NAV_TAB_KEYS;

function PWABottomNav({
  activeTab,
  onChange,
  planTier,
  unreadChatCount = 0,
  hideWellness = false,
  isBasketball = false,
  freeLocked = false,
}: {
  activeTab: DevPlayerTab;
  onChange: (tab: DevPlayerTab) => void;
  planTier: PlanTier;
  /** FREE club team (freeLock.ts): match report, movement and stats are Pro too. */
  freeLocked?: boolean;
  unreadChatCount?: number;
  /** GPS-only team mode: hide RPE (and any future wellness tabs) from
   *  the bottom nav. The slot stays balanced because primary tabs without
   *  RPE come to 3 + More button = 4. */
  hideWellness?: boolean;
  /** Scouting is a basketball-only surface (coach-sent opponent scout) — drop it
   *  from the More-sheet for football/other teams. */
  isBasketball?: boolean;
}) {
  const router = useRouter();
  const isAtLeastPro = planTier === "PRO" || planTier === "ELITE";
  const isElite = planTier === "ELITE";
  const [lang] = useLang();
  const tabs = PLAYER_COPY[lang].tabs;
  const [moreOpen, setMoreOpen] = useState(false);

  const primaryTabs = PWA_PRIMARY_TABS;
  // RPE now lives in the More-sheet; when wellness is hidden for this player,
  // drop it there (previously it was filtered out of the primary bar).
  const secondaryTabs = PWA_SECONDARY_TABS.filter(
    (t) => (hideWellness ? t.key !== "rpe" : true) && (t.key === "scouting" ? isBasketball : true),
  );

  function isLocked(tier: string, key?: DevPlayerTab) {
    if (freeLocked && key && FREE_LOCKED_PLAYER_TABS.has(key)) return true;
    return (tier === "pro" && !isAtLeastPro) || (tier === "elite" && !isElite);
  }

  function tabIsActive(key: DevPlayerTab, href: string | null) {
    return !href && activeTab === key;
  }

  // True if the active tab is one of the secondary (More-sheet) entries —
  // we highlight the More button in that case so the user knows where they
  // are. Skip entries whose `key` collides with a primary (eg. "team" maps
  // to key:"today" via href:"/team" — that's an href-only entry).
  const secondaryActive = secondaryTabs.some(
    (t) => !t.href && t.key === activeTab,
  );

  const moreLabel = lang === "IS" ? "Meira" : "More";

  return (
    <>
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-zinc-200"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex">
          {primaryTabs.map((entry) => {
            const { key, tabKey, Icon, minTier, href } = entry;
            const labelOverride = (entry as { labelOverride?: { IS: string; EN: string } }).labelOverride;
            const label = labelOverride ? labelOverride[lang] : (tabs[tabKey] ?? tabKey);
            const locked = isLocked(minTier, key);
            const isActive = tabIsActive(key, href);
            const showBadge = key === "chat" && unreadChatCount > 0 && !isActive;
            return (
              <button
                key={tabKey}
                className={`flex-1 flex flex-col items-center justify-center py-2 gap-0.5 transition-colors relative ${
                  isActive ? "text-green-700" : locked ? "text-zinc-300" : "text-zinc-500"
                }`}
                onClick={() => {
                  if (locked) return;
                  if (href) { router.push(href); return; }
                  onChange(key);
                }}
                aria-label={label}
              >
                <div className="relative">
                  <Icon active={isActive} />
                  {showBadge && (
                    <span className="absolute -top-1.5 -right-2.5 flex items-center justify-center min-w-[16px] h-4 px-1 bg-red-500 rounded-full text-[9px] font-bold text-white">
                      {unreadChatCount > 99 ? "99+" : unreadChatCount}
                    </span>
                  )}
                </div>
                <span className={`text-[11px] font-medium tracking-tight mt-0.5 ${isActive ? "text-green-700" : locked ? "text-zinc-300" : "text-zinc-500"}`}>
                  {label}
                </span>
              </button>
            );
          })}
          <button
            className={`flex-1 flex flex-col items-center justify-center py-2 gap-0.5 transition-colors ${
              secondaryActive ? "text-green-700" : "text-zinc-500"
            }`}
            onClick={() => setMoreOpen(true)}
            aria-label={moreLabel}
          >
            <IconMoreH active={secondaryActive} />
            <span className={`text-[11px] font-medium tracking-tight mt-0.5 ${secondaryActive ? "text-green-700" : "text-zinc-500"}`}>
              {moreLabel}
            </span>
          </button>
        </div>
      </nav>

      {/* More-sheet — opens upward, lists secondary tabs as a grid. Tap
          anywhere outside or on a tab to close. Sized so it never collides
          with the bottom nav. */}
      {moreOpen && (
        <>
          <div
            className="fixed inset-0 z-[60] bg-black/40"
            onClick={() => setMoreOpen(false)}
            aria-hidden
          />
          <div
            className="fixed bottom-0 left-0 right-0 z-[61] bg-white rounded-t-2xl shadow-lg border-t border-zinc-200"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}
          >
            <div className="flex items-center justify-between px-4 pt-3 pb-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                {moreLabel}
              </span>
              <button
                onClick={() => setMoreOpen(false)}
                className="text-zinc-400 hover:text-zinc-700 -m-2 p-2"
                aria-label={lang === "IS" ? "Loka" : "Close"}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 px-3 pb-3">
              {secondaryTabs.map((entry) => {
                const { key, tabKey, Icon, minTier, href } = entry;
                const labelOverride = (entry as { labelOverride?: { IS: string; EN: string } }).labelOverride;
                const label = labelOverride ? labelOverride[lang] : (tabs[tabKey] ?? tabKey);
                const locked = isLocked(minTier, key);
                const isActive = tabIsActive(key, href);
                return (
                  <button
                    key={tabKey}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 rounded-xl border transition-colors ${
                      isActive
                        ? "border-green-200 bg-green-50 text-green-700"
                        : locked
                          ? "border-zinc-100 text-zinc-300"
                          : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                    }`}
                    onClick={() => {
                      if (locked) return;
                      setMoreOpen(false);
                      if (href) { router.push(href); return; }
                      onChange(key);
                    }}
                    aria-label={label}
                  >
                    <Icon active={isActive} />
                    <span className="text-xs font-medium">{label}</span>
                    {locked && (
                      <span className="text-[9px] font-semibold uppercase tracking-wide text-zinc-400">
                        {minTier === "elite" ? "ELITE" : "PRO"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {/* Integrations / Settings — moved here from the Today header
                (Lota E / E1) so the PWA Today stays free of dev chips. */}
            <div className="px-3 pb-2 space-y-2">
              <button
                onClick={() => {
                  setMoreOpen(false);
                  router.push("/player/settings/profile");
                }}
                className="w-full rounded-xl border border-zinc-200 px-3 py-3 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
              >
                {lang === "IS" ? "Nafnið mitt" : "My name"}
              </button>
              <button
                onClick={() => {
                  setMoreOpen(false);
                  router.push("/player/settings/integrations");
                }}
                className="w-full rounded-xl border border-zinc-200 px-3 py-3 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
              >
                {lang === "IS" ? "Tengingar" : "Integrations"}
              </button>
            </div>
            {/* Sign out — always reachable here in the mobile shell (the
                desktop header's sign-out isn't shown in the PWA layout). */}
            <div className="px-3 pb-3">
              <button
                onClick={async () => {
                  setMoreOpen(false);
                  await supabase.auth.signOut();
                  window.location.href = "/login";
                }}
                className="w-full rounded-xl border border-zinc-200 px-3 py-3 text-sm font-semibold text-zinc-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                {lang === "IS" ? "Útskrá" : "Sign out"}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

export default function DevPlayerClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [lang] = useLang();
  const activeTab = useMemo(() => normalizeDevPlayerTab(searchParams?.get("tab")), [searchParams]);
  const [tabsMountNode, setTabsMountNode] = useState<HTMLElement | null>(null);
  const [panelMountNode, setPanelMountNode] = useState<HTMLElement | null>(null);
  const [layoutReady, setLayoutReady] = useState(false);

  // ── Plan tier + club branding + player info for chat ──────────────────────────────
  const [planTier, setPlanTier] = useState<PlanTier>("FREE");
  const [tierKnown, setTierKnown] = useState(false);
  // Only set once the team row is read, so a failed lookup never locks a paying team (freeLock.ts).
  const [freeLocked, setFreeLocked] = useState(false);
  const [clubThemeColor, setClubThemeColor] = useState<string | null>(null);
  const [chatPlayerId, setChatPlayerId] = useState<string | null>(null);
  const [chatPlayerName, setChatPlayerName] = useState<string>("Leikmaður");
  const [teamId, setTeamId] = useState<string | null>(null);
  const [teamIsBasketball, setTeamIsBasketball] = useState(false); // basketball "Match" tab uses the KKÍ box-score report, not the football GPS one

  useEffect(() => {
    let alive = true;
    async function loadPlanTier() {
      const { data: auth } = await supabase.auth.getSession();
      const userId = auth.session?.user?.id;
      if (!userId) return;

      // Shared reads: the same profile and team rows every other reader on the page uses.
      const { data: prof } = await getMyProfile(supabase, userId);

      if (alive && prof?.player_id) {
        setChatPlayerId(prof.player_id);
        setChatPlayerName(prof.display_name || "Leikmaður");
      }

      const tid = prof?.team_id;
      if (!tid || !alive) return;
      setTeamId(tid);

      const { data: team } = await getTeamRow(supabase, tid);

      if (alive && team) {
        setPlanTier((team.plan_tier as PlanTier) ?? "FREE");
        setTierKnown(true);
        setFreeLocked(isFreeLocked((team.plan_tier ?? "FREE") as PlanTier, team.team_type ?? null));
        setClubThemeColor(team.club_theme_color ?? null);
        setTeamIsBasketball(String(team.sport ?? "").toLowerCase() === "basketball");
      }
    }
    loadPlanTier();
    return () => { alive = false; };
  }, []);

  const isAtLeastPro = planTier === "PRO" || planTier === "ELITE";
  const isElite = planTier === "ELITE";
  const infoTab: InfoTab = !tierKnown ? null : isAtLeastPro ? "dashboard" : "today";
  const isPwa = usePwaMode();
  // Re-read when the player leaves the chat tab, so messages just read stop counting.
  const unreadChatCount = useUnreadCount(chatPlayerId, "player", activeTab === "chat");

  // GPS-only team mode: hide check-in / RPE / wearable / decision UI for
  // players whose team is running on objective-data-only mode.
  const teamMode = useTeamMode(teamId);
  const hideWellness = isGpsOnly(teamMode);

  // If on a locked tab, redirect to today
  useEffect(() => {
    const proOnlyTabs = new Set<DevPlayerTab>(["dashboard", "risk", "rpe", "strength", ...(freeLocked ? FREE_LOCKED_PLAYER_TABS : [])]);
    const eliteOnlyTabs = new Set<DevPlayerTab>([]);
    const tabLocked =
      (!isAtLeastPro && proOnlyTabs.has(activeTab)) ||
      (!isElite && eliteOnlyTabs.has(activeTab));
    if (tabLocked) {
      const params = new URLSearchParams(searchParams?.toString() ?? "");
      params.delete("tab");
      const next = params.toString();
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    }
  }, [activeTab, isAtLeastPro, isElite, freeLocked, pathname, router, searchParams]);
  const [dailyDecision, setDailyDecision] = useState<NormalizedPlayerDailyDecision>({
    playerState: "GRAY",
    sessionMode: "pending",
    mdContext: null,
    emphasis: emphasisTextForState("GRAY"),
    message: null,
    why: null,
    adjustments: {},
  });

  useEffect(() => {
    let cancelled = false;

    async function ensureAuth() {
      // Stored session, no network call: this ran on every tab switch (searchParams dep), and a failed
      // getUser() under database load sent signed-in players to the login page.
      const user = await getSessionUser(supabase);
      if (cancelled) return;

      if (!user) {
        const qs = searchParams?.toString();
        const next = `${pathname}${qs ? `?${qs}` : ""}`;
        router.replace(`/login?next=${encodeURIComponent(next)}`);
      }
    }

    ensureAuth();
    return () => {
      cancelled = true;
    };
  }, [pathname, router, searchParams]);

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    let observer: MutationObserver | null = null;
    setLayoutReady(false);

    // Safety timeout: if DOM detection never finds the expected cards
    // (e.g. auth failure, no plan, pending status), force visibility after 6s
    const safetyTimer = setTimeout(() => {
      if (!cancelled) {
        setLayoutReady(true);
      }
    }, 6000);

    const apply = () => {
      if (cancelled) return;
      attempts += 1;
      const header = detectHeaderCard();
      const decisionCard = detectDecisionHeroCard();
      const metricsCard = detectCardByKey("metrics") ?? detectCardByTitle("Mælingar dagsins") ?? detectCardByTitle("Today's Measurements");
      const riskCard = detectCardByKey("risk") ?? detectCardByTitle("Player Risk Trend");
      const rpeCard = detectRpeCard();
      const valdCard = detectValdCard();
      const leftColumn = (decisionCard?.parentElement as HTMLElement | null) ?? null;
      const mainGrid = (leftColumn?.parentElement as HTMLElement | null) ?? null;
      const rightColumn = (mainGrid?.children?.[1] as HTMLElement | null) ?? null;

      if (!header || !decisionCard || !mainGrid) {
        if (attempts < 30) window.setTimeout(apply, 200);
        return;
      }

      const nextDecision = buildNormalizedDailyDecision();
      setDailyDecision(nextDecision);

      const tabsSlot = ensureTabSlot("dev-player-tabs-slot", header);
      const panelSlot = tabsSlot ? ensureTabSlot("dev-player-tab-panel-slot", tabsSlot) : null;
      setTabsMountNode((prev) => (prev === tabsSlot ? prev : tabsSlot));
      setPanelMountNode((prev) => (prev === panelSlot ? prev : panelSlot));

      applyStickyPlayerHeroLayout(header, activeTab);

      // PWA: hide top tabs slot (bottom nav handles navigation), add body padding
      if (tabsSlot) tabsSlot.style.display = isPwa ? "none" : "";
      // PWA: hide the header's dev/account chips (Integrations · lock · decision
      // · Sign out) — they move to the bottom-nav "More" sheet (Lota E / E1).
      // On desktop (no More sheet) they stay reachable in the header.
      const devChips = header.querySelector("[data-player-devchips]") as HTMLElement | null;
      if (devChips) devChips.style.display = isPwa ? "none" : "";
      const pageRoot = mainGrid?.closest(".min-h-screen") as HTMLElement | null;
      if (pageRoot) pageRoot.style.paddingBottom = isPwa ? "calc(68px + env(safe-area-inset-bottom))" : "";

      const showToday = activeTab === "today";
      const showHistory = activeTab === "history";
      const showDashboard = activeTab === "dashboard";
      const showRisk = activeTab === "risk";
      const showRpe = activeTab === "rpe";
      const showProfile = activeTab === "profile";
      const showStrength = activeTab === "strength";
      const showChat = activeTab === "chat";
      const showPrivacy = activeTab === "privacy";
      const showGameReport = activeTab === "gamereport";
      const showMovement = activeTab === "movement";
      const showStats = activeTab === "stats";
      const expandContent = showHistory || showDashboard || showRisk || showRpe || showProfile || showStrength || showChat || showPrivacy || showGameReport || showMovement || showStats;

      decisionCard.style.display = showToday ? "" : "none";
      if (metricsCard) metricsCard.style.display = showDashboard ? "" : "none";
      if (riskCard) riskCard.style.display = showRisk ? "" : "none";
      if (rpeCard) rpeCard.style.display = showRpe ? "" : "none";
      // Hide the existing VALD card from Today — it lives in the Neuromuscular Testing tab now
      if (valdCard) valdCard.style.display = "none";
      if (rightColumn) rightColumn.style.display = showToday ? "" : "none";

      mainGrid.style.gridTemplateColumns = expandContent ? "minmax(0, 1fr)" : "";

      if (leftColumn) {
        leftColumn.style.maxWidth = expandContent ? "none" : "";
        leftColumn.style.width = expandContent ? "100%" : "";
      }

      if (metricsCard) {
        metricsCard.style.maxWidth = showDashboard ? "none" : "";
        metricsCard.style.width = showDashboard ? "100%" : "";
        applyDashboardMetricsLayout(metricsCard, showDashboard);
      }

      if (leftColumn) {
        const cards = Array.from(leftColumn.children) as HTMLElement[];
        for (const card of cards) {
          if (card.id === "dev-player-tabs-slot") {
            card.style.display = "";
            continue;
          }
          if (card.id === "dev-player-tab-panel-slot") {
            card.style.display = showToday ? "none" : "";
            continue;
          }
          if (card === decisionCard) {
            card.style.display = showToday ? "" : "none";
            continue;
          }
          if (metricsCard && card === metricsCard) {
            card.style.display = showDashboard ? "" : "none";
            continue;
          }
          if (riskCard && card === riskCard) {
            card.style.display = showRisk ? "" : "none";
            continue;
          }
          if (rpeCard && card === rpeCard) {
            card.style.display = showRpe ? "" : "none";
            continue;
          }
          if (valdCard && card === valdCard) {
            // Always hide the old VALD card — new tab has its own component
            card.style.display = "none";
            continue;
          }
          // Our own injected Today portals must NOT be caught by the "hide
          // unknown cards" default — show them on Today. Since the ate-command
          // anchor now sits after the decision card (Lota E / E3), the RTP /
          // outlook / recap slots live in this left column too, so they are
          // whitelisted here alongside the more / RPE / nudge slots.
          if (
            card.id === "dev-gps-button-slot" ||
            card.id === "dev-rtt-progress-slot" ||
            card.id === "dev-today-more-slot" ||
            card.id === "dev-setup-steps-slot" ||
            card.id === "dev-rpe-reminder-slot" ||
            card.id === "dev-nudge-prefs-slot"
          ) {
            card.style.display = showToday ? "" : "none";
            continue;
          }
          // The day's information cards: on the Dashboard (Pro), on Today for teams without one.
          if (INFO_SLOT_IDS.includes(card.id)) {
            card.style.display = infoTab != null && activeTab === infoTab ? "" : "none";
            continue;
          }
          // Default: hide unknown legacy cards so tabs stay focused.
          card.style.display = "none";
        }
      }

      // On history tab, hide all left-column cards (history renders in the portal slot)
      if (leftColumn && showHistory) {
        const cards = Array.from(leftColumn.children) as HTMLElement[];
        for (const card of cards) {
          if (card.id === "dev-player-tabs-slot") continue;
          card.style.display = "none";
        }
      }

      // Lota E / E3 — deterministic Today order matching the design spec:
      //   header → decision → RTP → session → after-session → RPE → nudges.
      // The main grid is single-column on mobile, so its RIGHT column (the
      // Today's-session card) always stacks BELOW the entire LEFT column. So
      // the split is: decision + the RTP/outlook/recap context cards live in
      // the left column (before the session); RPE, see-more and nudges are
      // placed below the whole grid (after the session). This effect re-runs on
      // DOM mutations, so the order converges and stays stable. It only moves
      // known slots and never removes anything, so the worst case is a no-op.
      if (showToday || showDashboard) {
        // (0) Force the ate-command anchor to sit right after the decision card.
        // The portal's own placement only retries for ~2s, so if the decision
        // card stabilises later the slot can get stuck after the header — which
        // left RTP/outlook rendering ABOVE the verdict. apply() reruns on every
        // DOM mutation, so re-asserting it here reliably keeps the decision on
        // top. decisionCard is guaranteed non-null past the early-return guard.
        let ateSlot = document.getElementById("dev-ate-command-card-slot");
        if (!ateSlot) {
          ateSlot = document.createElement("div");
          ateSlot.id = "dev-ate-command-card-slot";
        }
        if (
          decisionCard.parentElement &&
          (ateSlot.parentElement !== decisionCard.parentElement || ateSlot.previousElementSibling !== decisionCard)
        ) {
          decisionCard.parentElement.insertBefore(ateSlot, decisionCard.nextSibling);
        }

        // (1) Left column, after the decision card: GPS button → RTP → outlook → recap → signals (the last three
        // show on the Dashboard, above its numbers). Each
        // of these portals anchors off the ate-slot, so re-chain them here.
        const chainParent = ateSlot.parentElement ?? null;
        if (ateSlot && chainParent) {
          let prevSlot: HTMLElement = ateSlot;
          for (const id of [
            "dev-gps-button-slot",
            "dev-rtt-progress-slot",
            ...INFO_SLOT_IDS,
          ]) {
            const el = document.getElementById(id);
            if (!el) continue;
            // Heal: a portal's own placement may have dropped its slot in a
            // different container (e.g. the header parent, before the anchor
            // moved under the decision card). Pull it into the chain container
            // so the order can never scatter across containers.
            if (el.parentElement !== chainParent || el.previousElementSibling !== prevSlot) {
              chainParent.insertBefore(el, prevSlot.nextSibling);
            }
            prevSlot = el;
          }
        }

        // (2) Below the whole grid (= under the session): "Set up your training" (until done, 2026-12-06) → RPE →
        // see-more, then
        // nudge-prefs stays last (it self-appends as the wrapper's lastChild).
        // This puts the RPE row and reminders under the session, per the spec.
        const contentWrapper = mainGrid.parentElement;
        if (showToday && contentWrapper) {
          let prevAfterGrid: ChildNode = mainGrid;
          for (const id of ["dev-setup-steps-slot", "dev-rpe-reminder-slot", "dev-today-more-slot"]) {
            const el = document.getElementById(id);
            if (!el) continue;
            if (el.parentElement !== contentWrapper || el.previousSibling !== prevAfterGrid) {
              contentWrapper.insertBefore(el, prevAfterGrid.nextSibling);
            }
            prevAfterGrid = el;
          }
          const nudge = document.getElementById("dev-nudge-prefs-slot");
          if (nudge && nudge.parentElement === contentWrapper && nudge !== contentWrapper.lastElementChild) {
            contentWrapper.appendChild(nudge);
          }
        }
      }

      refineLegacyDecisionCard(nextDecision);
      enforceRenderedWorkoutBlocks(nextDecision);
      setLayoutReady(true);

      if (attempts < 10) window.setTimeout(apply, 250);
    };

    observer = new MutationObserver(() => {
      if (!cancelled) apply();
    });
    observer.observe(document.body, { childList: true, subtree: true });

    apply();
    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
      observer?.disconnect();
    };
  }, [activeTab, isPwa, infoTab]);

  function setTab(tab: DevPlayerTab) {
    // Block navigation to locked tabs
    if (!isAtLeastPro && (tab === "dashboard" || tab === "risk" || tab === "rpe")) return;
    if (!isAtLeastPro && tab === "strength") return;
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (tab === "today") params.delete("tab");
    else params.set("tab", tab);
    const next = params.toString();
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }

  const riskViewModel = buildDevPlayerRiskViewModel({
    playerState: dailyDecision.playerState,
    message: dailyDecision.message,
    why: dailyDecision.why,
    mdContext: dailyDecision.mdContext,
  });
  const tabsElement = <DevPlayerTabs activeTab={activeTab} onChange={setTab} planTier={planTier} isBasketball={teamIsBasketball} />;

  const tabbedShellCss = `
        .dev-player-tabbed-shell[data-player-active-tab="today"] [data-player-card="metrics"],
        .dev-player-tabbed-shell[data-player-active-tab="today"] [data-player-card="risk"],
        .dev-player-tabbed-shell[data-player-active-tab="today"] [data-player-card="rpe"],
        .dev-player-tabbed-shell[data-player-active-tab="today"] [data-player-card="reminders"],
        .dev-player-tabbed-shell[data-player-active-tab="today"] [data-player-card="vald"] {
          display: none !important;
        }

        .dev-player-tabbed-shell[data-player-active-tab="dashboard"] [data-player-card="decision"],
        .dev-player-tabbed-shell[data-player-active-tab="dashboard"] [data-player-card="risk"],
        .dev-player-tabbed-shell[data-player-active-tab="dashboard"] [data-player-card="rpe"],
        .dev-player-tabbed-shell[data-player-active-tab="dashboard"] [data-player-card="reminders"],
        .dev-player-tabbed-shell[data-player-active-tab="dashboard"] [data-player-card="vald"] {
          display: none !important;
        }

        .dev-player-tabbed-shell[data-player-active-tab="risk"] [data-player-card="decision"],
        .dev-player-tabbed-shell[data-player-active-tab="risk"] [data-player-card="metrics"],
        .dev-player-tabbed-shell[data-player-active-tab="risk"] [data-player-card="rpe"],
        .dev-player-tabbed-shell[data-player-active-tab="risk"] [data-player-card="reminders"],
        .dev-player-tabbed-shell[data-player-active-tab="risk"] [data-player-card="vald"] {
          display: none !important;
        }

        .dev-player-tabbed-shell[data-player-active-tab="rpe"] [data-player-card="decision"],
        .dev-player-tabbed-shell[data-player-active-tab="rpe"] [data-player-card="metrics"],
        .dev-player-tabbed-shell[data-player-active-tab="rpe"] [data-player-card="risk"],
        .dev-player-tabbed-shell[data-player-active-tab="rpe"] [data-player-card="reminders"],
        .dev-player-tabbed-shell[data-player-active-tab="rpe"] [data-player-card="vald"] {
          display: none !important;
        }

        .dev-player-tabbed-shell[data-player-active-tab="profile"] [data-player-card="decision"],
        .dev-player-tabbed-shell[data-player-active-tab="profile"] [data-player-card="metrics"],
        .dev-player-tabbed-shell[data-player-active-tab="profile"] [data-player-card="risk"],
        .dev-player-tabbed-shell[data-player-active-tab="profile"] [data-player-card="rpe"],
        .dev-player-tabbed-shell[data-player-active-tab="profile"] [data-player-card="reminders"],
        .dev-player-tabbed-shell[data-player-active-tab="profile"] [data-player-card="vald"] {
          display: none !important;
        }

        .dev-player-tabbed-shell[data-player-active-tab="history"] [data-player-card="decision"],
        .dev-player-tabbed-shell[data-player-active-tab="history"] [data-player-card="metrics"],
        .dev-player-tabbed-shell[data-player-active-tab="history"] [data-player-card="risk"],
        .dev-player-tabbed-shell[data-player-active-tab="history"] [data-player-card="rpe"],
        .dev-player-tabbed-shell[data-player-active-tab="history"] [data-player-card="reminders"],
        .dev-player-tabbed-shell[data-player-active-tab="history"] [data-player-card="vald"] {
          display: none !important;
        }

        .dev-player-tabbed-shell[data-player-active-tab="strength"] [data-player-card="decision"],
        .dev-player-tabbed-shell[data-player-active-tab="strength"] [data-player-card="metrics"],
        .dev-player-tabbed-shell[data-player-active-tab="strength"] [data-player-card="risk"],
        .dev-player-tabbed-shell[data-player-active-tab="strength"] [data-player-card="rpe"],
        .dev-player-tabbed-shell[data-player-active-tab="strength"] [data-player-card="reminders"],
        .dev-player-tabbed-shell[data-player-active-tab="strength"] [data-player-card="vald"] {
          display: none !important;
        }
      `;

  return (
    <>
      <style suppressHydrationWarning dangerouslySetInnerHTML={{ __html: tabbedShellCss }} />
      {!isPwa && !tabsMountNode ? (
        <div className="mx-auto w-full max-w-[1200px] px-4 pt-4">
          {tabsElement}
        </div>
      ) : null}
      {activeTab === "today" && (
        <div className="mx-auto w-full max-w-[1200px] px-4 pt-3">
          <PlayerBreakBanner lang={lang as "IS" | "EN"} />
        </div>
      )}
      {/* Instant skeleton over the blank window: the shell is visibility:hidden
          until the cards are detected (up to ~6s worst case). A lightweight fixed
          overlay shows structure immediately so first paint FEELS fast; it unmounts
          the moment layoutReady flips. Purely additive — it does not touch the
          detection/reveal logic below. aria-hidden: it's a visual placeholder. */}
      {!layoutReady && (
        <div aria-hidden className="fixed inset-0 z-[5] overflow-hidden bg-[#f4f2ec]">
          <div className="mx-auto w-full max-w-[1200px] px-4 pt-4">
            <div className="mb-4 h-14 rounded-xl border border-slate-200/70 bg-white animate-pulse motion-reduce:animate-none" />
            <div className="mb-4 h-40 rounded-2xl border border-slate-200/70 bg-white animate-pulse motion-reduce:animate-none" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="h-28 rounded-xl border border-slate-200/70 bg-white animate-pulse motion-reduce:animate-none" />
              <div className="h-28 rounded-xl border border-slate-200/70 bg-white animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
        </div>
      )}
      <div
        className="dev-player-tabbed-shell"
        data-player-active-tab={activeTab}
        style={{ visibility: layoutReady ? "visible" : "hidden" }}
      >
        <PlayerClient />
      </div>
      {/* Decision card depends on wellness check-in data — hide it entirely
          in GPS-only team mode (would otherwise show "PENDING" forever). */}
      {!hideWellness && <AteCommandCardPortal activeTab={activeTab} clubThemeColor={clubThemeColor} lang={lang as "IS" | "EN"} />}
      {/* Today's expected load — a forward-looking "what's coming today" outlook
          (effort band, duration, focus, % of a match) + the player's own target.
          Self-hides on off-days / when there's no plan. Not gated by wellness. */}
      <PlayerTodayLoadPortal activeTab={activeTab} infoTab={infoTab} lang={lang as "IS" | "EN"} clubThemeColor={clubThemeColor} />
      {/* Today recap — the evening "close the loop": predicted vs actual + one
          honest insight. Appears only once a real session lands (self-hides
          otherwise). Health-first framing; over-plan is a recovery nudge. */}
      <PlayerTodayRecapPortal activeTab={activeTab} infoTab={infoTab} lang={lang as "IS" | "EN"} clubThemeColor={clubThemeColor} />
      {/* "My numbers — GPS and movement": one button under the decision that opens the Dashboard's GPS / IMA numbers on
          the latest GPS day (players could not find them). Mounted after the other decision-anchored cards so it lands
          right under the decision. GPS is Pro (FREE clubs: none); basketball has no GPS pager. */}
      {isAtLeastPro && !freeLocked && !teamIsBasketball && (
        <PlayerGpsButtonPortal
          activeTab={activeTab}
          lang={lang as "IS" | "EN"}
          onOpen={(date) => {
            setTab("dashboard");
            // No GPS day in reach: the Dashboard opens on today and still scrolls to the numbers.
            window.setTimeout(() => {
              window.dispatchEvent(new CustomEvent("micropulse:gps-date", { detail: { date } }));
            }, 50);
          }}
        />
      )}
      {/* Return-to-training progress — an encouraging "where am I in my ramp"
          card, shown on Today only while the player has an active graded-return
          plan (self-hides otherwise). Not gated by wellness: an injured player
          on a GPS-only team still ramps. */}
      <PlayerRttProgressPortal activeTab={activeTab} lang={lang as "IS" | "EN"} clubThemeColor={clubThemeColor} />
      {/* Explainable Signal Pack — player-voiced cited supporting signals on the
          player's own norm. Portal-injected (the visible Today is portal-composed);
          self-hides on clean days. */}
      <PlayerSignalPackPortal activeTab={activeTab} infoTab={infoTab} lang={lang as "IS" | "EN"} />
      {/* Next published team session — a daily nudge that taps through to the
          full session detail. Overview/browse lives at /player/sessions. */}
      <PlayerTeamSessionPortal activeTab={activeTab} lang={lang as "IS" | "EN"} />
      {/* Contextual RPE nudge — appears on Today only when a session is expected
          and RPE is unlogged; taps through to the RPE tab (round 14a). Gated to
          Pro+ since the RPE tab itself is Pro-locked (don't nudge to a locked tab). */}
      {isAtLeastPro && <RpeReminderPortal activeTab={activeTab} lang={lang as "IS" | "EN"} onLogRpe={() => setTab("rpe")} />}
      {/* NOTE: the player's "why am I this colour?" explanation lives in
          PlayerClient's inline decision-explanation card ("Af hverju er ég
          ekki græn/n?"), not a portal. The earlier PlayerWhyFlaggedCard
          portal was removed 2026-05-28 — it duplicated that inline card and
          (being portal-mounted) sometimes failed to appear. One reliable
          inline explanation surface, mirroring the coach Daily Briefing. */}
      {/* "See more" (Skoða meira) — quiet links to Game / Movement / Overview at
          the bottom of Today, replacing the old last-match + weekly-digest cards
          (round 14a). Their content lives on their own tabs, one tap away. */}
      <TodayMorePortal activeTab={activeTab} lang={lang as "IS" | "EN"} onOpen={setTab} isBasketball={teamIsBasketball} />
      {/* Prominent "turn on notifications" banner at the TOP of Today — the single
          gateway for check-in / RPE / daily reminders. Shows only when push isn't
          granted; disappears once enabled. */}
      <PlayerEnableNotifBanner activeTab={activeTab} lang={lang as "IS" | "EN"} />
      {/* Opt-in toggles for the daily nudges — bottom of Today, shown once push
          is granted. Off by default; easy to turn on/off. */}
      <PlayerNudgePrefsPortal activeTab={activeTab} lang={lang as "IS" | "EN"} />
      {/* Top tabs — hidden in PWA mode (bottom nav used instead) */}
      {!isPwa && tabsMountNode
        ? createPortal(tabsElement, tabsMountNode)
        : null}
      {/* Tab panel content */}
      {panelMountNode
        ? createPortal(
            <div className="mt-3">
              {activeTab === "history" && <DevPlayerHistoryTab />}
              {activeTab === "risk" && <DevPlayerRiskTab viewModel={riskViewModel} />}
              {activeTab === "profile" && (
                <ClientErrorBoundary><PlayerProfilePage /></ClientErrorBoundary>
              )}
              {activeTab === "strength" && (
                <div className="space-y-3">
                  <DevPlayerStrengthTab />
                  {/* Quick per-set log (kg × reps, optional m/s) → feeds e1RM / kg targets and the suggested weight. */}
                  <PlayerStrengthLogCard />
                  {/* His working 1RM + working kg per lift (non-VBT loop; self-hides for VBT teams). */}
                  <PlayerWorkingLoadsCard />
                </div>
              )}
              {/* Basketball (indoor, no GPS): Game = Titan movement on game days, Stats = KKÍ box score,
                  Movement = the season's Titan movement. Football keeps the GPS game report / stats / movement. */}
              {activeTab === "gamereport" && (
                <div className="space-y-4">
                  {teamIsBasketball
                    ? <PlayerBasketballMovementCard lang={lang as "IS" | "EN"} mode="gameday" />
                    : <PlayerGameReportCard lang={lang as "IS" | "EN"} />}
                </div>
              )}
              {activeTab === "stats" && (
                <div className="space-y-4">
                  {teamIsBasketball
                    ? <PlayerBasketballGameReportCard lang={lang as "IS" | "EN"} />
                    : <PlayerFootballStatsCard lang={lang as "IS" | "EN"} />}
                </div>
              )}
              {/* Scouting — the coach-sent opponent scout, its own page (basketball
                  only). Self-hides until a scout has been shared to this player. */}
              {activeTab === "scouting" && teamIsBasketball && (
                <div className="mx-auto max-w-lg pb-24">
                  <PlayerScoutingCard lang={lang as "IS" | "EN"} />
                </div>
              )}
              {activeTab === "movement" && (
                <div className="mx-auto max-w-lg pb-24">
                  {teamIsBasketball
                    ? <PlayerBasketballMovementCard lang={lang as "IS" | "EN"} mode="all" />
                    : <PlayerMatchMovementCard />}
                </div>
              )}
              {activeTab === "chat" && chatPlayerId && (
                <div className="mx-auto max-w-lg pb-24">
                  <ChatThread
                    playerId={chatPlayerId}
                    playerName={chatPlayerName}
                    entryDate={new Date().toISOString().slice(0, 10)}
                    viewerRole="player"
                    compact={false}
                  />
                </div>
              )}
              {activeTab === "privacy" && (
                <div className="mx-auto max-w-3xl space-y-3 pb-24">
                  <PlayerAccessPanel
                    playerId={chatPlayerId}
                    lang={lang as "IS" | "EN"}
                  />
                  {/* Body-composition trend — read-only; self-hides until a practitioner records a
                      measurement, so the athlete is never prompted about body fat unbidden. */}
                  <PlayerBodyCompositionCard />
                </div>
              )}
            </div>,
            panelMountNode
          )
        : null}
      {/* Floating chat bubble — shown on Today tab in PWA mode */}
      {isPwa && activeTab === "today" && chatPlayerId && (
        <FloatingChatBubble
          playerId={chatPlayerId}
          playerName={chatPlayerName}
          entryDate={new Date().toISOString().slice(0, 10)}
          unreadCount={unreadChatCount}
          isPwa
        />
      )}
      {/* Non-PWA floating chat bubble */}
      {!isPwa && activeTab === "today" && chatPlayerId && (
        <FloatingChatBubble
          playerId={chatPlayerId}
          playerName={chatPlayerName}
          entryDate={new Date().toISOString().slice(0, 10)}
          unreadCount={unreadChatCount}
        />
      )}
      {/* Notification opt-in prompt — shows in PWA AND browser. Browser permission
          ask works on Android Chrome + desktop; iOS Safari outside standalone
          gets an "install as PWA" message instead (iOS only supports push from
          installed PWAs). Component self-gates based on platform + permission.
          Was previously gated to PWA-only which created a chicken-and-egg
          problem and contributed to 17-50% adoption rates on new clubs. */}
      {/* Clear the fixed bottom nav (68px) + the phone's home-indicator safe area,
          otherwise the "Virkja" button lands under the tab bar and can't be tapped. */}
      <div style={{ paddingBottom: `calc(${isPwa ? "76px + " : ""}env(safe-area-inset-bottom) + 12px)` }}>
        <PWANotificationPrompt />
      </div>
      <PlayerPrivacyConsentPrompt />
      {/* PWA bottom navigation bar */}
      {isPwa && <PWABottomNav activeTab={activeTab} onChange={setTab} planTier={planTier} unreadChatCount={unreadChatCount} hideWellness={hideWellness} isBasketball={teamIsBasketball} freeLocked={freeLocked} />}
    </>
  );
}
