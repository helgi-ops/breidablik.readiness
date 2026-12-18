"use client";

/**
 * Coach sidebar — vertical navigation that replaces the previous top-nav.
 *
 * Industry pattern: every athlete-monitoring / sport-science platform that
 * MicroPulse competes against (Smartabase, Kitman Labs, VALD Hub, Catapult
 * OpenField, Statsports Sonra, Hawkin Dynamics, Output Sports, Zone7,
 * Edge10, Teambuildr) renders a left sidebar. Coaches who have used any
 * of those tools at a previous club (likely for most pilot prospects)
 * expect this layout. Top-nav with dropdowns reads as "older / less
 * professional" in this category.
 *
 * Same component renders in two contexts:
 *   - Desktop (>= md): persistent left sidebar inside the layout grid
 *   - Mobile (<  md): inside the drawer wrapper that opens from a
 *                     hamburger button in the minimal header
 *
 * `onNavigate` is invoked whenever a link is clicked so the drawer can
 * auto-close on mobile (no-op on desktop).
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useLang, type Lang } from "@/lib/lang";
import TeamSwitcher, { type CoachTeam } from "@/components/coach/TeamSwitcher";
import { useTeamMode } from "@/lib/useTeamMode";
import { isGpsOnly } from "@/lib/teamMode";
import { usePlan, eliteFeatureForHref, isFreeLockedHref } from "@/lib/micropulse/product";

// ─── Bilingual link helper ──────────────────────────────────────────────────
export type Bi = { EN: string; IS: string };
export const tt = (b: Bi, lang: Lang) => (lang === "IS" ? b.IS : b.EN);

// `badgeKey` lets a link opt into one of the live counts the sidebar already
// fetches (currently just "pending" = pending player approvals). The Section
// component reads the count from a `badges` prop and renders the pill.
export type SidebarLink = { href: string; label: Bi; badgeKey?: "pending" | "goals" };

export const communicationLinks: SidebarLink[] = [
  { href: "/coach/conversations", label: { EN: "Conversations", IS: "Samtöl" } },
  { href: "/coach/messages",      label: { EN: "Messages",      IS: "Skilaboð" } },
  { href: "/team",                label: { EN: "Team Page",     IS: "Liðssíða" } },
];

// NOTE: Players is *roster management* (approve pending, edit profiles), not
// daily monitoring — coaches drilldown to individual players through the
// Watch list / Daily Briefing. So Players lives in Admin, not Monitoring.
// Week setup is the entry-point of the planning workflow → top of Planning.
//
// Monitoring split into three groups (May 2026):
//
//   Load Monitoring — daily training load + biomechanical session profiles.
//     Answers "what did the team train today and how?" Includes the IMU/GPS
//     load surfaces (Decel + IMA Intelligence) because those describe
//     session shape and intensity, not injury verdicts per se.
//
//   Injury Monitoring — explicit injury / RTP tracking and threshold alerts.
//     Answers "who is hurt or flagged, and what do we do about it?"
//
//   Performance Analytics — longer-window analytical views and capacity tests.
//     Answers "how is the squad trending and what is each player capable of
//     right now?" Includes neuromuscular tests (VALD/CMJ, Strength/VBT)
//     which are capacity assessments rather than daily-load decisions.
// All Load Monitoring labels end in "Intelligence" — consistent naming
// pattern signals to coaches that these are analytical surfaces (not raw
// data dumps) and groups them visually in the sidebar.
// Consolidated Aug 2026: the eight "*Intelligence" pages collapse into ONE tabbed hub
// (/coach/load-intelligence-hub — docs/tasks/load-monitoring-intelligence-consolidation-brief.md).
// The hub lazily mounts each existing page body as a tab and applies the SAME tier/sport
// gating these links used (reusing the exported *_HIDDEN_HREFS sets), so per-tab visibility
// matches the old per-link visibility. The eight standalone routes stay live for deep links /
// bookmarks; only the sidebar surface collapsed 8→1. The hub self-filters, so it is not in
// any *_HIDDEN set — it shows the tier-appropriate tabs (always at least Load + Heart Rate).
// KSÍ Report lives under Admin (outbound export, not a monitoring surface) — see adminLinks.
export const loadMonitoringLinks: SidebarLink[] = [
  // Squad Intelligence — the per-player readiness grid (its canonical home is the dashboard at
  // ?tab=squad). A drill-down reached from here + the Today verdict, not a primary Today tab.
  { href: "/coach?tab=squad", label: { EN: "Squad Intelligence", IS: "Liðsgreining" } },
  { href: "/coach/load-intelligence-hub", label: { EN: "Load Intelligence", IS: "Álagsgreining" } },
  // Pre-session report — moved here from Team Planning (Nov 2026, team-planning-prune-brief):
  // it's a pre-training load/readiness report ("what does the squad look like before this
  // session"), a monitoring surface, not a planning tool. Route unchanged (/coach/load-plan).
  { href: "/coach/load-plan",             label: { EN: "Pre-session report", IS: "Æfingaskýrsla (fyrir)" } },
  // Post-training report ("Did we do enough?" + the drills + Session vs plan) — the twin of the pre-session
  // report. Was reachable only via a Today signal chip (which shows only when something stands
  // out), so coaches could not find it on a normal day. Sidebar link added Dec 2026.
  { href: "/coach/post-training",         label: { EN: "Post-training report", IS: "Æfingaskýrsla (eftir)" } },
  // Small-sided games, run by run (Dec 2026): each game of the drill library with the GPS load from every time it
  // was run, the latest run against the one before. Reads the same period rows as the post-training drills.
  { href: "/coach/ssg",                   label: { EN: "Drill intensity, per minute", IS: "Ákefð drilla á mínútu" } },
];

// Match / game analysis — post-match and match-referenced surfaces. Split out of
// Load Monitoring (Aug 2026); split again into Games + Players (Aug 2026) once it grew
// to 10 items — team/match tools vs per-player tools.
export const gamesLinks: SidebarLink[] = [
  { href: "/coach/match-analysis",     label: { EN: "Single Match Analysis",            IS: "Stakur leikur" } },
  { href: "/coach/match-insights",     label: { EN: "Season Match Analysis",            IS: "Heilt tímabil" } },
  { href: "/coach/best-matches",       label: { EN: "Best Match Analysis",              IS: "Bestu leikir" } },
  { href: "/coach/win-factors",        label: { EN: "League Win Factors",               IS: "Hvað vinnur deildina" } },
  { href: "/coach/opponent-scouting",  label: { EN: "Opponent Analysis",                IS: "Andstæðinga-greining" } },
];
export const playersLinks: SidebarLink[] = [
  { href: "/coach/stat-explorer",      label: { EN: "Player Stat Analysis",             IS: "Leikmanna-tölfræði" } },
  { href: "/coach/player-analysis",    label: { EN: "Player Season Analysis",           IS: "Leikmanna-tímabilsgreining" } },
  { href: "/coach/total-player-analysis", label: { EN: "Total Player Analysis",          IS: "Heildar leikmannagreining" } },
  { href: "/coach/transfer-report",    label: { EN: "Player Transfer Report",           IS: "Félagaskipta-skýrsla" } },
  // Form vs State folded into Total Player Analysis (a sub-read of the footballer profile).
  // The old /coach/form-vs-state route now redirects there.
];

// The GPS/IMA physical read — its own section (all four are NO_GPS_HIDDEN, so it hides for no-GPS teams).
export const movementLinks: SidebarLink[] = [
  { href: "/coach/match-movement",     label: { EN: "Player Match Movement",            IS: "Leikmanna-hreyfing" } },
  { href: "/coach/player-game-report", label: { EN: "Player Game Report",               IS: "Leikjaskýrsla leikmanns" } },
  { href: "/coach/position-comparison", label: { EN: "Position Comparison",              IS: "Stöðu-samanburður" } },
  { href: "/coach/train-like-you-play", label: { EN: "Train like you Play",              IS: "Train like you Play" } },
];

// Consolidated (Sep 2026, coach-pages audit): 7 entries → 4 destinations.
//  · Availability Board — today's team state (medical gate + readiness + load): "who can I pick".
//  · Injuries — the injury log + log-new form + retrospective validation (the injury data-entry home).
//  · Injuries / RTP (?tab=rtp) — the clinical rehab progression (advance stages 1–5); the AUTHORITATIVE
//    RTP stage. Return-to-training (the derived load plan) + Clinical reports are one click from HERE /
//    the player card — not their own nav slots.
//  · Notifications — the signals inbox (what changed); cross-cutting, kept here as a shortcut.
// Robustness & Signals (/coach/readiness-signals) is now BACKGROUND — a chip beside the readiness colour
// (Robustness watch #5) with the page as the drill-down "why"; reached from the Availability Board, not
// a prime nav slot. Return-to-training + Clinical reports routes are unchanged, only their nav slots go.
export const injuryMonitoringLinks: SidebarLink[] = [
  // Availability Board backgrounded (Oct 2026): Today already surfaces injured /
  // not-training players + readiness, which is how the coach works day-to-day. The
  // route + the Today "Availability" chip deep-link stay, so the full matchday
  // selection grid is still reachable; it's just dropped from the sidebar to declutter.
  { href: "/coach/injuries",           label: { EN: "Injuries",                         IS: "Meiðsli" } },
  { href: "/coach?tab=rtp",            label: { EN: "Injuries / RTP",                   IS: "Meiðsli / RTP" } },
  { href: "/coach/return-to-training", label: { EN: "Return to Training",               IS: "Endurkoma í æfingar" } },
  // Movement Screen moved to the Assessments hub (Nov 2026) — it's a physical screen
  // (AI/pose read → region assessment → cited correctives), an assessment surface, not
  // an injury-log one. Route /coach/movement-screen unchanged; it's a card there now.
  { href: "/coach/notifications",      label: { EN: "Notifications",                    IS: "Tilkynningar" } },
];

// Rehab protocols — the staged-loading / criteria-based clinical modules.
// Consolidated (Aug 2026) from five sidebar links into ONE hub link with an
// injury-type selector (/coach/rehab-protocols); the five modules remain as
// drill-downs reached from the hub. Keeps the sidebar scannable while the
// bespoke protocol pages are untouched. All Breiðablik-only (see
// TEAM_RESTRICTED_HREFS); the section is hidden for clubs with none.
export const rehabProtocolLinks: SidebarLink[] = [
  { href: "/coach/rehab-protocols",       label: { EN: "Rehab Protocols",           IS: "Endurhæfing" } },
];

// Assessments HUB — dissolves the old 8-item "Performance Monitoring" section
// (coach-pages-audit-background-vs-destination.md, step 1). Half its items were
// Today-dashboard tab deep-links (trend / volatility / vald / strength) that
// stay reachable from Today's own tab bar, so they're dropped from the sidebar.
// The four real assessment PAGES (force-plate rtp, assessment-profile,
// conditioning, post-match-recovery) are gathered into one /coach/assessments
// selector hub (same pattern as the rehab-protocols hub). Old routes untouched.
// Not club/tier-gated (the old links weren't), so no filterForTier entries.
export const performanceAnalyticsLinks: SidebarLink[] = [
  { href: "/coach/assessments",        label: { EN: "Assessments",                      IS: "Mælingar" } },
  { href: "/coach/sprint-testing",     label: { EN: "Sprint testing",                   IS: "Sprettpróf" } },
];

// Planning split into pitch / S&C workflows (May 2026). Coaches were
// struggling to find Strength + Recovery in a flat list dominated by
// pitch-session items. The two workflows have different owners at most
// clubs (head coach vs S&C coach) so separating them mirrors how the
// staff actually splits responsibilities.
export const teamPlanningLinks: SidebarLink[] = [
  // Pruned Nov 2026 (team-planning-prune-brief) to the four surfaces that are genuinely
  // "plan the team's work", in season order (season macro → the match → the week):
  //   · Coaching Library dropped — it's the Dashboard's own "Library" tab (Drills · Videos ·
  //     Meetings), reachable from Today, not a planning destination. Route /coach/library stays.
  //   · Fixtures + Match minutes collapsed into the Match hub (/coach/match-hub) — both are the
  //     same games seen from the planning side (fixtures before, minutes after). Standalone
  //     routes stay live for deep links and the coach_signals "confirm minutes" chip.
  //   · Bridge plan dropped — the off-week/KSÍ maintenance builder already lives inside the
  //     Periodization Hub (its "Brú-plan" card). Route /coach/bridge-plan stays bookmarkable.
  //   · Pre-session report moved to Load Monitoring — it's a live load/readiness report, not a
  //     planning tool (see loadMonitoringLinks).
  // Periodization Hub sits first: it sets the season macro→meso plan the week executes.
  { href: "/coach/periodization-hub",  label: { EN: "Periodization Hub",   IS: "Tímabilsskipulag" } },
  // Match hub = Fixtures + Match minutes. Fixtures is the upstream match-day source Week setup
  // reads, so the hub sits above Week setup in the workflow.
  { href: "/coach/match-hub",          label: { EN: "Match hub",           IS: "Leikir" } },
  { href: "/coach/week-setup",         label: { EN: "Week setup",          IS: "Vikuskipulag" } },
  // Relocated (Aug 2026): Availability Board → Injury Monitoring (a today team-
  // state read). game-plan-fit (analysis) + post-training (report) → Today
  // "background signal" chips via coach_signals; pages kept as the chips'
  // drill-downs. MD Comparison + Session builder stay on Today's own tab bar.
];

// /coach/programme-library is the tabbed HUB that collapses the old
// templates / custom-templates / isometric-protocols / recovery-protocols
// (football) and starter-templates / custom-templates / my-exercises (PT)
// into one page. Its tab set is mode-gated (football vs PT); each tab lazily
// mounts the existing page body, and the old routes still work standalone.
// A strength-coach tool, not a pitch-session tool, so it sits under Strength
// Planning. See docs/tasks/coach-pages-audit-background-vs-destination.md.
// ── Personal-Training mode sidebar ───────────────────────────────────
// PT teams (team_type='personal_trainer') don't use the football-coach
// Monitoring/Planning/Admin layout. Their daily workflow is: client
// overview → assign / adjust programmes → message client. Everything
// else from the football side (Decel Intel, Indoor Load, Match minutes,
// Week setup, etc.) is irrelevant. Keep the surface tiny.
//
// PT side keeps the strength tools that are genuinely PT-shaped:
//   • Custom programmes — build per-client cluster/contrast structures.
//     Helgi's Explosive Power 12w shows up as a pinned card INSIDE this
//     page (admin-only) rather than as its own sidebar entry, because
//     it's just a programme he authored — not a separate sidebar tool.
//   • Load-Velocity Profile — ELITE per-client add-on (Banyard 2017 — a caution: back-squat 1RM not predicted accurately;
//     González-Badillo & Sánchez-Medina 2010 — bench press). LV ramp tests + DSI are core to ANY
//     serious 1-on-1 strength practice.
//
// Programme library / Isometric / Recovery deliberately live on the
// team side only, not here.
const ptStrengthLinks: SidebarLink[] = [
  // Programme library HUB — collapses starter-templates + custom-templates +
  // my-exercises into one tabbed page. In PT mode the hub shows the PT tab
  // set (Starter / Custom / Exercise library). Old routes still work standalone.
  { href: "/coach/programme-library", label: { EN: "Programme library",     IS: "Prógrammasafn" } },
  { href: "/coach/plan-builder",      label: { EN: "Plan builder",          IS: "Kerfasmiður" } },
  // LV Profile renders as a TrainerDashboard tab on PT side, so the
  // sidebar deep-links into the dashboard with `?tab=lvProfile`. Same
  // pattern coach-side uses for dashTab navigation.
  { href: "/coach?tab=lvProfile",     label: { EN: "Load-Velocity Profile", IS: "Kraft-/hraðapróf" } },
  // Manual VBT (velocity) — also a TrainerDashboard tab, `?tab=vbt`.
  { href: "/coach?tab=vbt",           label: { EN: "VBT (velocity)",        IS: "VBT (hraði)" } },
];
const ptAdminLinks: SidebarLink[] = [
  { href: "/coach?tab=invitations",  label: { EN: "Invitations",   IS: "Boð" } },
  { href: "/coach/settings",         label: { EN: "Settings",      IS: "Stillingar" } },
  { href: "/help?for=trainers",      label: { EN: "Help",          IS: "Hjálp" } },
];

// PT Communication links — same as team-side communicationLinks but WITHOUT
// "Team Page" (football-team facing) and WITHOUT "Messages" (/coach/messages
// edits the flag messages shared by every team — a club admin tool, not a
// 1-on-1 conversation). Conversations is the trainer's chat with clients.
const ptCommunicationLinks: SidebarLink[] = [
  { href: "/coach/conversations", label: { EN: "Conversations", IS: "Samtöl" } },
];

// Strength surfaces split into TWO hubs by job (coach decision 2026-10-13):
//   • Strength Training Intelligence = OPERATE — the daily readiness-driven cockpit: today's
//     session + week planner (send tab), the team's live Custom programmes, build rules, LV
//     profiles. Deep-links into /coach/strength-hub.
//   • Programme Library = the SHELF — reusable programme templates + read-only Isometric/Recovery
//     references the coach pulls from / consults. Deep-links into /coach/programme-library.
// The old /coach/strength-hub?tab=library deep-link redirects to the library hub.
export const strengthTrainingLinks: SidebarLink[] = [
  { href: "/coach/strength-hub?tab=send",     label: { EN: "Daily session",             IS: "Æfing dagsins" } },
  { href: "/coach/dsi",                       label: { EN: "Jump vs strength (DSI)",    IS: "Stökk vs styrkur (DSI)" } },
  // The team's own live programme (Standard-mode delivers it) — authored/kept here, in the cockpit.
  { href: "/coach/strength-hub?tab=custom",   label: { EN: "Custom Training Programmes", IS: "Sérsniðin æfingakerfi" } },
  // The training principles the strength coach sets (per block × MD method day).
  { href: "/coach/strength-hub?tab=rules",    label: { EN: "Training principles",        IS: "Þjálfunarprinsipp" } },
  // LV Profile = ELITE add-on; ramp-test 1RM estimate (González-Badillo & Sánchez-Medina 2010, bench press; Banyard 2017 found it inaccurate for the back squat).
  { href: "/coach/strength-hub?tab=profiles", label: { EN: "Load-Velocity Profile", IS: "Kraft-/hraðapróf" } },
  // Players' goal requests (top speed / acceleration / braking / jump): the coach approves the 8-week add-on.
  { href: "/coach/goal-requests",             label: { EN: "Player goal requests",  IS: "Markmiðsbeiðnir leikmanna" }, badgeKey: "goals" },
  // The gym TV by goal: here too, so the icon rail (no TV section) shows it. FREE-locked via freeLock.ts.
  { href: "/coach/display/goals",             label: { EN: "Gym TV by goal",        IS: "Rækt eftir markmiði (skjár)" } },
];

export const programmeLibraryLinks: SidebarLink[] = [
  { href: "/coach/programme-library?tab=programmes", label: { EN: "Programme library",  IS: "Prógrammasafn" } },
];

export const adminLinks: SidebarLink[] = [
  // Players sits at the top — it's the highest-frequency admin task
  // (approving pending players + roster edits) and the badge needs
  // visibility.
  { href: "/coach/players",           label: { EN: "Players",           IS: "Leikmenn" }, badgeKey: "pending" },
  { href: "/coach/settings",          label: { EN: "Settings",          IS: "Stillingar" } },
  { href: "/coach/reporting-center",  label: { EN: "Reporting center",  IS: "Skýrslumiðstöð" } },
  { href: "/coach/ksi-report",        label: { EN: "KSÍ Report",        IS: "KSÍ skýrsla" } },
  { href: "/coach/integrations",      label: { EN: "Integrations",      IS: "Tengingar" } },
  // The team AI connector (roadmap 2027 item 6): read keys for the coach's own AI over MCP.
  { href: "/coach/ai-connector",      label: { EN: "AI connector",      IS: "Gervigreindartenging" } },
  { href: "/coach/catapult-upload",   label: { EN: "Catapult CSV upload", IS: "Catapult CSV upload" } },
  { href: "/coach/integrations/titan", label: { EN: "Titan CSV upload",  IS: "Titan CSV upload" } },
  { href: "/coach/vald-upload",       label: { EN: "VALD CSV upload",   IS: "VALD CSV upload" } },
  { href: "/coach/assessment-upload", label: { EN: "Assessment upload", IS: "Mælingaupphleðsla" } },
];

// Super-admin links — visible ONLY to MicroPulse owner/admin accounts
// (e.g. Helgi). Hidden from all coach/trainer users by the `{isAdmin &&}`
// guard around the section render.
//
// Explosive Power 12w is NOT here — it's mounted under PT Strength training
// (still admin-only) so Helgi can reach it alongside Custom programmes and
// LV Profile rather than via a separate super-admin section.
export const superAdminLinks: SidebarLink[] = [
  { href: "/coach/leads", label: { EN: "Leads (demo/pilot)", IS: "Leads (demo/pilot)" } },
  { href: "/coach/usage-analytics", label: { EN: "Usage analytics", IS: "Notkunar-greining" } },
  { href: "/coach/admin/health", label: { EN: "System health", IS: "Kerfisstaða" } },
];

// ─── Active-link matcher (handles ?tab=… deep links too) ────────────────────
export function isLinkActive(href: string, pathname: string, currentTab: string | null): boolean {
  const [path, query] = href.split("?");
  if (!query) return pathname?.startsWith(path) ?? false;
  if (pathname !== path) return false;
  const params = new URLSearchParams(query);
  const wantedTab = params.get("tab");
  return wantedTab != null && currentTab === wantedTab;
}

// ─── Section component (collapsible header + list of links) ─────────────────
//
// Each section persists its open/closed state in localStorage so coaches'
// preferences survive page refreshes. If any link inside the section matches
// the current route the section is force-opened so the active item stays
// visible (otherwise an active link would be hidden behind a collapsed
// header — disorienting). Default state on first visit is OPEN so coaches
// see the full nav surface immediately and can collapse sections they
// don't use.
function Section({
  label,
  links,
  pathname,
  currentTab,
  lang,
  onNavigate,
  badges,
  lockedHrefs,
}: {
  label: string;
  links: SidebarLink[];
  pathname: string;
  currentTab: string | null;
  lang: Lang;
  onNavigate?: () => void;
  /** Live counts the sidebar fetches; rendered as a pill on links whose
   *  `badgeKey` matches a key here (currently only "pending"). */
  badges?: { pending?: number; goals?: number };
  /** Hrefs the current plan can't open (ELITE-gated). Rendered with a lock
   *  glyph — the link stays visible for discoverability; clicking lands on the
   *  upgrade wall (the "locked preview"). */
  lockedHrefs?: Set<string>;
}) {
  // Versioned key — bump the suffix whenever the default flips so previously
  // stored prefs (which would otherwise force the old default) are ignored.
  // v2: default flipped from collapsed → open (2026-05-01).
  const storageKey = `coach-sidebar-section-v2:${label}`;
  const hasActive = links.some((l) => isLinkActive(l.href, pathname, currentTab));

  // Default to open; rehydrate from localStorage after mount to avoid
  // SSR/hydration mismatches. If the coach explicitly collapsed this
  // section before, the stored "0" wins on rehydrate.
  const [open, setOpen] = useState<boolean>(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (stored === "1") setOpen(true);
      else if (stored === "0") setOpen(false);
    } catch {
      /* localStorage may be blocked — silently fall back to default */
    }
  }, [storageKey]);

  // Force-open whenever the active route is inside this section.
  const effectiveOpen = open || hasActive;

  function toggle() {
    const next = !effectiveOpen;
    setOpen(next);
    try {
      window.localStorage.setItem(storageKey, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="mt-4 first:mt-0">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={effectiveOpen}
        className="mb-1 flex w-full items-center justify-between rounded-md px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground font-[family-name:var(--font-display)] hover:bg-muted/60"
      >
        <span>{label}</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`transition-transform ${effectiveOpen ? "rotate-180" : ""}`}
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {effectiveOpen && (
        <ul className="flex flex-col gap-0.5">
          {links.map((l) => {
            const active = isLinkActive(l.href, pathname, currentTab);
            const badgeCount = l.badgeKey ? badges?.[l.badgeKey] ?? 0 : 0;
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={onNavigate}
                  className={`flex items-center justify-between rounded-md border-l-2 px-3 py-2 text-sm transition-colors ${
                    active
                      ? "border-primary bg-primary/5 font-semibold text-primary"
                      : "border-transparent text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {tt(l.label, lang)}
                    {lockedHrefs?.has(l.href) && (
                      <span
                        className="text-[11px] leading-none text-violet-500"
                        title={lang === "IS" ? "Hærri pakki — smelltu til að sjá" : "Higher plan — click to preview"}
                        aria-label={lang === "IS" ? "Læstur eiginleiki" : "Locked feature"}
                      >
                        🔒
                      </span>
                    )}
                  </span>
                  {badgeCount > 0 && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? "bg-primary/15 text-primary" : "bg-amber-500 text-white"
                    }`}>
                      {badgeCount}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Pages that need full Catapult B2-3 / IMA-band data to render anything
// useful — hidden from teams on Lite tier so coaches don't navigate to
// pages that look broken. Surfaced again automatically once B2-3 efforts
// start arriving in player_external_load_daily.
//
// Note: /coach/quadrant is INTENTIONALLY allowed on Lite — it uses the
// Gabbett 2016 volume-axis variant (total_distance × sRPE) which works
// fine without B2-3. Only Indoor Load (FMP / IMA bands) and Decel
// Intelligence (MicroPulse's B2-3 braking module, built on McBurnie 2022) have no useful Lite fallback.
export const LITE_HIDDEN_HREFS = new Set<string>([
  "/coach/indoor-load",
  "/coach/decel-intelligence",
  "/coach/ima-intelligence",
]);

// Lite-hidden pages a BASKETBALL team keeps anyway. IMA is INERTIAL (accel/decel/CoD
// from the pod) — it works indoors without GPS, so an indoor Catapult basketball team
// genuinely has this data even though it resolves to Lite tier. The page itself shows an
// honest "needs genuine IMA data" empty-state for a box-score-only club, so keeping the
// link never renders a broken page. (Mirrors BASKETBALL_KEEP_HREFS for the no-GPS gate.)
export const BASKETBALL_KEEP_LITE_HREFS = new Set<string>([
  "/coach/ima-intelligence",
]);

// Pages shown ONLY on Lite tier — Lite-specific equivalents of Premium
// features. /coach/hsr-intelligence is the Malone 2017 + Buchheit 2023
// counterpart to Decel Intelligence; on Full plans it's redundant with
// the higher-fidelity Decel page so we hide it.
export const FULL_HIDDEN_HREFS = new Set<string>([
  "/coach/hsr-intelligence",
]);

// GPS-dependent Monitoring pages that are permanently empty for a team with no
// external tracking at all (e.g. an indoor basketball club — no GPS indoors, no
// IMA). Lite tier hides only the IMA-premium pages above and deliberately KEEPS
// the GPS-volume pages (it was designed for a Core football club that has GPS
// but no IMA). A no-hardware team has neither, so we additionally drop these.
// Applied only when CoachShell resolves noGpsTeam (intent + zero GPS in 30d),
// so a GPS-equipped Lite football team is unaffected. Note /coach/quadrant is
// listed here even though it's Lite-allowed: its Gabbett-2016 volume axis needs
// total_distance, which a no-GPS team never has.
export const NO_GPS_HIDDEN_HREFS = new Set<string>([
  "/coach/power-curve-intelligence",
  // Catapult Explosive Efforts is GPS-derived — nothing to show without GPS.
  "/coach/explosive-efforts",
  "/coach/hsr-intelligence",
  // Decel Intelligence is MicroPulse's B2-3 accel/decel module (built on McBurnie 2022) — it needs Catapult
  // accel/decel efforts, which a no-GPS indoor team (e.g. a Titan basketball club) never has.
  // Not in BASKETBALL_KEEP_HREFS, so it hides for basketball too; IMA Intelligence stays (adapted).
  "/coach/decel-intelligence",
  "/coach/quadrant",
  "/coach/match-movement",
  "/coach/match-insights",
  "/coach/player-game-report",
  "/coach/position-comparison",
  "/coach/train-like-you-play",
  // Both axes would be empty for a no-GPS / basketball team (athlete = GPS/VALD,
  // footballer = StatsBomb squad), so the hub hides rather than showing a dead page.
  "/coach/total-player-analysis",
  // The transfer dossier is a GPS/VALD/VBT export — empty for a no-GPS team.
  "/coach/transfer-report",
  // Small-sided games run by run is built on Catapult periods — nothing to show without GPS.
  "/coach/ssg",
]);

// Pages that a BASKETBALL team keeps even though they're in NO_GPS_HIDDEN_HREFS,
// because they have a basketball-native version (box scores, not GPS). Season Match
// Analysis renders the KKÍ / Instat box-score read for basketball.
export const BASKETBALL_KEEP_HREFS = new Set<string>([
  "/coach/match-insights",
  "/coach/win-factors",
  // Basketball has a native Total Player Analysis (production + style, not GPS/VALD).
  "/coach/total-player-analysis",
]);

// Basketball-ONLY pages — hidden for non-basketball (e.g. football) teams, where they
// have no data. League Win Factors reads the basketball FIBA league boxes only.
export const BASKETBALL_ONLY_HREFS = new Set<string>([
  "/coach/win-factors",
]);

// Club-specific resources — visible ONLY to the listed team_id(s). The
// hamstring ramping-isometrics rehab protocol was set up for Breiðablik and
// should not appear (or be reachable) for any other club. A link with no
// entry here is visible to everyone.
export const TEAM_RESTRICTED_HREFS: Record<string, string[]> = {
  "/coach/rehab-protocols": ["94b52a06-0b83-48da-8664-639ec3486a0c"], // Breiðablik only (rehab hub)
  "/coach/hamstring-rehab": ["94b52a06-0b83-48da-8664-639ec3486a0c"], // Breiðablik only
  "/coach/jumpers-knee": ["94b52a06-0b83-48da-8664-639ec3486a0c"], // Breiðablik only
  "/coach/achilles-tendinopathy": ["94b52a06-0b83-48da-8664-639ec3486a0c"], // Breiðablik only
  "/coach/adductor-groin": ["94b52a06-0b83-48da-8664-639ec3486a0c"], // Breiðablik only
  "/coach/ankle-sprain": ["94b52a06-0b83-48da-8664-639ec3486a0c"], // Breiðablik only
};

// ─── Public Sidebar ─────────────────────────────────────────────────────────
export function CoachSidebar({
  isAdmin,
  notesCount,
  pendingCount,
  goalsCount = 0,
  currentTab,
  currentTeamId,
  catapultDataTier,
  noGpsTeam,
  noHrTeam,
  basketballTeam,
  teamType,
  onSwitchTeam,
  onNavigate,
}: {
  isAdmin: boolean;
  notesCount: number;
  pendingCount: number;
  /** Players' goal requests waiting for an answer (badge on "Player goal requests"). */
  goalsCount?: number;
  /** The current `?tab=` URL param. Passed in (rather than read via
   *  useSearchParams) because the parent shell already reads it via a
   *  Suspense-safe window.location helper. */
  currentTab: string | null;
  /** The coach's currently active team_id (from profiles). Passed through
   *  to the TeamSwitcher so coaches with multiple teams can swap from the
   *  sidebar without leaving their current page. */
  currentTeamId: string | null;
  /** Auto-detected Catapult data tier for the active team. 'lite' hides
   *  features that need B2-3 / IMA bands; 'full' shows everything. Default
   *  'lite' (conservative — show fewer items when undetermined). */
  catapultDataTier?: "full" | "lite";
  /** True for an indoor / no-hardware team (e.g. basketball with no Catapult):
   *  additionally hides the GPS-only Monitoring pages that would always be empty
   *  (see NO_GPS_HIDDEN_HREFS). Resolved by the shell from sport + data presence. */
  noGpsTeam?: boolean;
  /** Indoor team with no heart-rate belt data → hides the belt-based Heart Rate page. */
  noHrTeam?: boolean;
  /** True for a basketball team — keeps the pages in BASKETBALL_KEEP_HREFS (which
   *  have a basketball-native version) visible despite the no-GPS gate. */
  basketballTeam?: boolean;
  /** Team type from teams.team_type. 'personal_trainer' switches the
   *  sidebar to the PT-mode layout (Dashboard + Strength training +
   *  Settings). Anything else gets the football-coach layout. */
  teamType?: string | null;
  /** Invoked when the coach picks a different team from the switcher. The
   *  shell handles persistence (writes profiles.team_id) and reload. */
  onSwitchTeam: (team: CoachTeam) => void;
  /** Invoked when any link inside the sidebar is clicked. The mobile drawer
   *  uses this to close itself; desktop passes a no-op. */
  onNavigate?: () => void;
}) {
  const [lang] = useLang();
  const pathname = usePathname() ?? "";

  // ELITE-gated links get a lock glyph (stay visible for discoverability; the
  // click lands on the upgrade wall). Single source of truth = routeGating.ts.
  const { hasFeature, loading: planLoading, freeLocked } = usePlan();
  const lockedHrefs = new Set<string>();
  // FREE clubs: every link the FREE lock walls gets the glyph too (freeLock.ts), including ?tab= links.
  if (freeLocked) {
    for (const l of [...communicationLinks, ...loadMonitoringLinks, ...gamesLinks, ...playersLinks, ...movementLinks, ...injuryMonitoringLinks, ...rehabProtocolLinks, ...performanceAnalyticsLinks, ...teamPlanningLinks, ...strengthTrainingLinks, ...programmeLibraryLinks, ...adminLinks]) {
      if (isFreeLockedHref(l.href)) lockedHrefs.add(l.href);
    }
  }
  if (!planLoading) {
    // Includes team-planning links so Periodization Hub (Elite) and Week setup
    // (Pro) get a lock glyph for teams below their required plan.
    for (const l of [...gamesLinks, ...playersLinks, ...performanceAnalyticsLinks, ...strengthTrainingLinks, ...programmeLibraryLinks, ...teamPlanningLinks]) {
      const feat = eliteFeatureForHref(l.href);
      if (feat && !hasFeature(feat)) lockedHrefs.add(l.href);
    }
  }

  const isOnCoach = pathname === "/coach" && currentTab == null;
  const isPt = String(teamType ?? "").toLowerCase() === "personal_trainer";

  // GPS-only teams hide the Communication section since check-in/RPE
  // workflows are disabled. PT teams use their own gating below.
  const teamMode = useTeamMode(currentTeamId);
  const hideWellness = isGpsOnly(teamMode);

  // ── Personal-Training mode ────────────────────────────────────────
  // PT teams get a 4-section sidebar: Dashboard / Strength training /
  // Admin / (optional MicroPulse super-admin). No football monitoring
  // surfaces, no team-planning sections — clean and minimal.
  if (isPt) {
    return (
      <div className="flex h-full flex-col">
        <div className="px-3 pt-3">
          <TeamSwitcher currentTeamId={currentTeamId} onSwitch={onSwitchTeam} />
        </div>

        <nav className="flex flex-col gap-0.5 px-3 pt-4">
          <Link
            href="/coach"
            onClick={onNavigate}
            className={`flex items-center justify-between rounded-md px-3 py-2 text-sm transition-colors ${
              isOnCoach
                ? "bg-slate-900 text-white font-medium"
                : "text-slate-800 hover:bg-slate-100"
            }`}
          >
            <span>Dashboard</span>
            {notesCount > 0 && (
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                isOnCoach ? "bg-white/20 text-white" : "bg-blue-500 text-white"
              }`}>
                {notesCount}
              </span>
            )}
          </Link>
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          <Section
            label={lang === "IS" ? "Styrktarþjálfun" : "Strength training"}
            links={ptStrengthLinks}
            pathname={pathname}
            currentTab={currentTab}
            lang={lang}
            onNavigate={onNavigate}
          />
          <Section
            label={lang === "IS" ? "Samskipti" : "Communication"}
            links={ptCommunicationLinks}
            pathname={pathname}
            currentTab={currentTab}
            lang={lang}
            onNavigate={onNavigate}
          />
          <Section
            label="Admin"
            links={ptAdminLinks}
            pathname={pathname}
            currentTab={currentTab}
            lang={lang}
            onNavigate={onNavigate}
            badges={{ pending: pendingCount }}
          />
          {isAdmin && (
            <Section
              label="MicroPulse"
              links={superAdminLinks}
              pathname={pathname}
              currentTab={currentTab}
              lang={lang}
              onNavigate={onNavigate}
            />
          )}
        </div>
        {/* Sticky footer with sign-out — same as the football-team sidebar.
            The PT variant was missing it, leaving PT coaches no way to log out. */}
        <div className="shrink-0 border-t border-slate-200 bg-white p-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
          <button
            type="button"
            onClick={async () => { await supabase.auth.signOut(); window.location.href = "/login"; }}
            className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            {lang === "IS" ? "Útskrá" : "Sign out"}
          </button>
        </div>
      </div>
    );
  }

  // Filter Monitoring items by Catapult data tier. Lite teams get the
  // /coach/hsr-intelligence page (Malone 2017) instead of the Premium-
  // only Decel Intelligence + Indoor Load + IMA Intelligence. See
  // migration 20260502170000. Applied per sub-group.
  const isLite = catapultDataTier !== "full";
  // Club-specific pages: drop any link restricted to teams that don't include
  // the currently-active team.
  const allowedForTeam = (href: string) => {
    const teams = TEAM_RESTRICTED_HREFS[href];
    return !teams || (currentTeamId != null && teams.includes(currentTeamId));
  };
  const filterForTier = (links: SidebarLink[]) =>
    (isLite
      // Basketball keeps its indoor-capable IMA page despite the Lite gate (IMA is inertial).
      ? links.filter((l) => !(LITE_HIDDEN_HREFS.has(l.href) && !(basketballTeam && BASKETBALL_KEEP_LITE_HREFS.has(l.href))))
      : links.filter((l) => !FULL_HIDDEN_HREFS.has(l.href))
    )
      // No-hardware indoor teams: also drop the GPS-only pages Lite still keeps —
      // except the ones a basketball team has a native (box-score) version of.
      .filter((l) => !(noGpsTeam && NO_GPS_HIDDEN_HREFS.has(l.href) && !(basketballTeam && BASKETBALL_KEEP_HREFS.has(l.href))))
      // Indoor team with no heart-rate belt data → hide the (belt-based) Heart Rate page.
      .filter((l) => !(noHrTeam && l.href === "/coach/heart-rate-intelligence"))
      // Basketball-only pages never show for non-basketball teams (no data there).
      .filter((l) => !(BASKETBALL_ONLY_HREFS.has(l.href) && !basketballTeam))
      .filter((l) => allowedForTeam(l.href));
  const loadMonitoringForTier = filterForTier(loadMonitoringLinks);
  const gamesForTier = filterForTier(gamesLinks);
  const playersForTier = filterForTier(playersLinks);
  const movementForTier = filterForTier(movementLinks);
  const injuryMonitoringForTier = filterForTier(injuryMonitoringLinks);
  const rehabProtocolForTier = filterForTier(rehabProtocolLinks);
  const performanceAnalyticsForTier = filterForTier(performanceAnalyticsLinks);

  return (
    <div className="flex h-full flex-col">
      {/* Team switcher — renders nothing when the coach only has one team,
          so single-team clubs don't see a redundant chip. */}
      <div className="px-3 pt-3">
        <TeamSwitcher currentTeamId={currentTeamId} onSwitch={onSwitchTeam} />
      </div>

      {/* Dashboard sits alone at the top — it's the daily landing page.
          Players moved into Monitoring, Week setup into Planning. */}
      <nav className="flex flex-col gap-0.5 px-3 pt-4">
        <Link
          href="/coach"
          onClick={onNavigate}
          className={`flex items-center justify-between rounded-md px-3 py-2 text-sm transition-colors ${
            isOnCoach
              ? "bg-slate-900 text-white font-medium"
              : "text-slate-800 hover:bg-slate-100"
          }`}
        >
          <span>Dashboard</span>
          {notesCount > 0 && (
            <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
              isOnCoach ? "bg-white/20 text-white" : "bg-blue-500 text-white"
            }`}>
              {notesCount}
            </span>
          )}
        </Link>
      </nav>

      {/* Categorised sections */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {!hideWellness && (
          <Section
            lockedHrefs={lockedHrefs}
            label={lang === "IS" ? "Samskipti" : "Communication"}
            links={communicationLinks}
            pathname={pathname}
            currentTab={currentTab}
            lang={lang}
            onNavigate={onNavigate}
          />
        )}
        <Section
            lockedHrefs={lockedHrefs}
          label={lang === "IS" ? "Álagseftirlit" : "Load Monitoring"}
          links={loadMonitoringForTier}
          pathname={pathname}
          currentTab={currentTab}
          lang={lang}
          onNavigate={onNavigate}
        />
        <Section
            lockedHrefs={lockedHrefs}
          label={lang === "IS" ? "Liðs-skipulag" : "Team Planning"}
          links={teamPlanningLinks}
          pathname={pathname}
          currentTab={currentTab}
          lang={lang}
          onNavigate={onNavigate}
        />
        {/* Strength Training sits directly under Team Planning — they are the two planning cockpits. */}
        <Section
          label={lang === "IS" ? "Styrktargreind" : "Strength Training Intelligence"}
          links={strengthTrainingLinks}
          pathname={pathname}
          currentTab={currentTab}
          lang={lang}
          onNavigate={onNavigate}
          lockedHrefs={lockedHrefs}
          badges={{ goals: goalsCount }}
        />
        {gamesForTier.length > 0 && (
          <Section
            label={lang === "IS" ? "Leikjagreining" : "Game Analysis"}
            links={gamesForTier}
            pathname={pathname}
            currentTab={currentTab}
            lang={lang}
            onNavigate={onNavigate}
            lockedHrefs={lockedHrefs}
          />
        )}
        {playersForTier.length > 0 && (
          <Section
            label={lang === "IS" ? "Leikmannagreining" : "Player Analysis"}
            links={playersForTier}
            pathname={pathname}
            currentTab={currentTab}
            lang={lang}
            onNavigate={onNavigate}
            lockedHrefs={lockedHrefs}
          />
        )}
        {movementForTier.length > 0 && (
          <Section
            lockedHrefs={lockedHrefs}
            label={lang === "IS" ? "Hreyfigreining" : "Movement Analysis"}
            links={movementForTier}
            pathname={pathname}
            currentTab={currentTab}
            lang={lang}
            onNavigate={onNavigate}
          />
        )}
        <Section
            lockedHrefs={lockedHrefs}
          label={lang === "IS" ? "Meiðslaeftirlit" : "Injury Monitoring"}
          links={injuryMonitoringForTier}
          pathname={pathname}
          currentTab={currentTab}
          lang={lang}
          onNavigate={onNavigate}
        />
        {rehabProtocolForTier.length > 0 && (
          <Section
            lockedHrefs={lockedHrefs}
            label={lang === "IS" ? "Endurhæfing" : "Rehab Protocols"}
            links={rehabProtocolForTier}
            pathname={pathname}
            currentTab={currentTab}
            lang={lang}
            onNavigate={onNavigate}
          />
        )}
        {performanceAnalyticsForTier.length > 0 && (
          <Section
            label={lang === "IS" ? "Mælingar" : "Assessments"}
            links={performanceAnalyticsForTier}
            pathname={pathname}
            currentTab={currentTab}
            lang={lang}
            onNavigate={onNavigate}
            lockedHrefs={lockedHrefs}
          />
        )}
        <Section
          label={lang === "IS" ? "Prógrammasafn" : "Programme Library"}
          links={programmeLibraryLinks}
          pathname={pathname}
          currentTab={currentTab}
          lang={lang}
          onNavigate={onNavigate}
          lockedHrefs={lockedHrefs}
        />
        <Section
            lockedHrefs={lockedHrefs}
          label="Admin"
          // KSÍ Report is a football (KSÍ = Icelandic FOOTBALL federation) GPS/IMA call-up dossier —
          // hide it for a basketball team (adminLinks is otherwise rendered without the tier/sport filter).
          links={basketballTeam ? adminLinks.filter((l) => l.href !== "/coach/ksi-report") : adminLinks}
          pathname={pathname}
          currentTab={currentTab}
          lang={lang}
          onNavigate={onNavigate}
          badges={{ pending: pendingCount }}
        />
        {isAdmin && (
          <Section
            lockedHrefs={lockedHrefs}
            label="MicroPulse"
            links={superAdminLinks}
            pathname={pathname}
            currentTab={currentTab}
            lang={lang}
            onNavigate={onNavigate}
          />
        )}
        <div className="mt-4">
          <div className="mb-1 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground font-[family-name:var(--font-display)]">
            TV
          </div>
          <a
            href="/coach/display?refresh=15"
            target="_blank"
            rel="noreferrer"
            className="block rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
          >
            {lang === "IS" ? "Skjár ↗" : "TV view ↗"}
          </a>
          {/* The gym TV by goal (2026-12-08): goal plans + strength sessions, so not for FREE clubs (freeLock.ts). */}
          {!freeLocked && (
            <a
              href="/coach/display/goals"
              target="_blank"
              rel="noreferrer"
              className="block rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
            >
              {lang === "IS" ? "Rækt eftir markmiði ↗" : "Gym by goal ↗"}
            </a>
          )}
        </div>
      </div>

      {/* Sticky footer with sign-out. Safe-area padding keeps the button above
          the iOS home indicator in the installed PWA. */}
      <div className="shrink-0 border-t border-slate-200 bg-white p-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <button
          type="button"
          onClick={async () => {
            await supabase.auth.signOut();
            window.location.href = "/login";
          }}
          className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
        >
          {lang === "IS" ? "Útskrá" : "Sign out"}
        </button>
      </div>
    </div>
  );
}
