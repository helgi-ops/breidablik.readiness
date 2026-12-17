"use client";

import { useState } from "react";
import CoachDrillLibrary from "./CoachDrillLibrary";
import DrillVideoRead from "./DrillVideoRead";
import DrillAnalytics from "./DrillAnalytics";
import SessionBuilder from "./SessionBuilder";
import SessionLibrary from "./SessionLibrary";
import UnmatchedPeriods from "./UnmatchedPeriods";
import QuickDrillForm from "./QuickDrillForm";
import { useLang } from "@/lib/lang";

const DRILLS_TAB_COPY = {
  IS: {
    selectTeam: "Veldu lið til að skoða drillur.",
    buildSession: "Búa til æfingu",
    savedSessions: "Æfingar",
    myLibrary: "Mitt Library",
    generalLibrary: "General Library",
    researchLibrary: "Research Library",
    archived: "Geymt",
    analytics: "Yfirlit",
    unmatched: "Ótengdir kaflar",
    quick: "+ Ný æfing með númeri",
    quickHint: "Gerð, leikmenn, völlur og sett: kerfið gefur númerið (S15, M26, P12 …).",
  },
  EN: {
    selectTeam: "Select a team to view drills.",
    buildSession: "Build session",
    savedSessions: "Sessions",
    myLibrary: "My Library",
    generalLibrary: "General Library",
    researchLibrary: "Research Library",
    archived: "Archived",
    analytics: "Analytics",
    unmatched: "Unmatched periods",
    quick: "+ New drill with a code",
    quickHint: "Kind, players, pitch and sets: the system gives the code (S15, M26, P12 …).",
  },
} as const;

type SubTab = "general" | "mine" | "archived" | "session" | "saved" | "analytics" | "unmatched";

export default function CoachDrillsTab({ teamId, teamSport = null }: { teamId: string; teamSport?: string | null }) {
  const [lang] = useLang();
  const t = DRILLS_TAB_COPY[lang];
  const [subTab, setSubTab] = useState<SubTab>("session");
  const [refreshKey, setRefreshKey] = useState(0);
  const [quick, setQuick] = useState(false);
  // Catapult periods → drills is a football flow (drill codes, area per player).
  const isBasketball = teamSport === "basketball";

  if (!teamId) {
    return (
      <div className="rounded border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        {t.selectTeam}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        <SubTabBtn active={subTab === "session"} onClick={() => setSubTab("session")}>
          {t.buildSession}
        </SubTabBtn>
        <SubTabBtn active={subTab === "saved"} onClick={() => setSubTab("saved")}>
          {t.savedSessions}
        </SubTabBtn>
        <SubTabBtn active={subTab === "mine"} onClick={() => setSubTab("mine")}>
          {t.myLibrary}
        </SubTabBtn>
        <SubTabBtn active={subTab === "general"} onClick={() => setSubTab("general")}>
          {t.generalLibrary}
        </SubTabBtn>
        <SubTabBtn active={subTab === "archived"} onClick={() => setSubTab("archived")}>
          🗄 {t.archived}
        </SubTabBtn>
        <SubTabBtn active={subTab === "analytics"} onClick={() => setSubTab("analytics")}>
          {t.analytics}
        </SubTabBtn>
        {!isBasketball && (
          <SubTabBtn active={subTab === "unmatched"} onClick={() => setSubTab("unmatched")}>
            {t.unmatched}
          </SubTabBtn>
        )}
      </div>

      {!isBasketball && (subTab === "session" || subTab === "general" || subTab === "unmatched") && (
        quick
          ? <QuickDrillForm teamId={teamId} onClose={() => { setQuick(false); if (subTab !== "session") setRefreshKey((k) => k + 1); }} />
          : (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <button type="button" onClick={() => setQuick(true)} className="rounded-lg bg-[#2740e6] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#2740e6]/90">{t.quick}</button>
              <span className="text-xs text-slate-500">{t.quickHint}</span>
            </div>
          )
      )}

      {subTab === "general" && (
        <CoachDrillLibrary key={`general-${refreshKey}`} teamId={teamId} teamSport={teamSport} />
      )}
      {subTab === "mine" && (
        <div className="space-y-4">
          <DrillVideoRead teamId={teamId} sport={teamSport} onSaved={() => setRefreshKey((k) => k + 1)} />
          <CoachDrillLibrary key={`mine-${refreshKey}`} teamId={teamId} mineOnly teamSport={teamSport} />
        </div>
      )}
      {subTab === "archived" && (
        <CoachDrillLibrary key={`archived-${refreshKey}`} teamId={teamId} teamSport={teamSport} archivedView />
      )}
      {subTab === "session" && <SessionBuilder teamId={teamId} teamSport={teamSport} />}
      {subTab === "saved" && <SessionLibrary key={`saved-${refreshKey}`} teamId={teamId} onBuildSession={() => setSubTab("session")} />}
      {subTab === "analytics" && <DrillAnalytics teamId={teamId} />}
      {subTab === "unmatched" && !isBasketball && <UnmatchedPeriods key={`unmatched-${refreshKey}`} teamId={teamId} />}
    </div>
  );
}

function SubTabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
        active
          ? "border-slate-900 text-slate-900"
          : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
      }`}
    >
      {children}
    </button>
  );
}
