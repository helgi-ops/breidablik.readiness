"use client";

/**
 * The three strength send modes (2026-11-17), on the coach's strength send page:
 *   Standard (Custom Programme) · Individualised (data + screen) · Individualised + goals.
 *
 * The mode chosen here is used for this send; "Set as team default" saves it as the team's mode
 * (`teams.strength_send_mode`), which is also what auto-send uses and the ONE switch for player choices: on
 * "Individualised + goals" every player can choose a goal and exercises unless the coach takes them out (Goal
 * requests page). Rules: `src/lib/micropulse/strengthProgramming/sendMode.ts`.
 */

import Link from "next/link";
import { SEND_MODES, SEND_MODE_TEXT, type SendMode } from "@/lib/micropulse/strengthProgramming/sendMode";
import StrengthSendStatus from "./StrengthSendStatus";

export default function StrengthSendModePicker({
  lang,
  mode,
  teamMode,
  onMode,
  onSaveDefault,
  saving,
  saved,
}: {
  lang: "IS" | "EN";
  /** The mode chosen for this send. */
  mode: SendMode;
  /** The team's saved mode (null = not loaded yet). */
  teamMode: SendMode | null;
  onMode: (m: SendMode) => void;
  onSaveDefault: () => void;
  saving: boolean;
  saved: boolean;
}) {
  const is = lang === "IS";
  const t = (en: string, isText: string) => (is ? isText : en);
  const L = (b: { en: string; is: string }) => (is ? b.is : b.en);
  const goalsSaved = teamMode === "individualised_goals";

  return (
    <>
      <span className="w-full text-[13px] font-semibold text-[#14181c]">{t("Session mode:", "Æfingahamur:")}</span>
      {/* Phone: one mode per row, full width; wider: pills that wrap. */}
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap" role="group" aria-label={t("Session mode", "Æfingahamur")}>
        {SEND_MODES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onMode(m)}
            aria-pressed={mode === m}
            data-testid={`send-mode-${m}`}
            className={`min-h-10 rounded-full border px-4 py-2 text-left text-[14px] font-medium transition sm:text-center ${mode === m ? "border-[#2740e6] bg-[#e9ecfd] text-[#1b2fb3]" : "border-[#d9d5ca] bg-white text-[#3c4047] hover:border-[#2740e6] hover:text-[#14181c]"}`}
          >
            {L(SEND_MODE_TEXT[m].label)}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onSaveDefault}
        disabled={saving || mode === teamMode}
        className="h-10 rounded-full px-2 text-[13px] font-medium text-[#2740e6] hover:underline disabled:text-[#5d6168] disabled:no-underline"
      >
        {saved ? t("✓ Saved as team default", "✓ Vistað sem sjálfgefið") : mode === teamMode ? t("Team default", "Sjálfgefið fyrir liðið") : t("Set as team default", "Gera að sjálfgefnu")}
      </button>
      {/* What the chosen mode does in one line; every mode's line one tap away so the choice stays clear. */}
      <p className="w-full text-[13px] leading-snug text-[#3c4047]">
        <span className="font-semibold text-[#14181c]">{L(SEND_MODE_TEXT[mode].label)}:</span> {L(SEND_MODE_TEXT[mode].line)}
      </p>
      <details className="group w-full text-[13px]">
        <summary className="flex cursor-pointer select-none list-none items-center gap-1 font-medium text-[#2740e6] [&::-webkit-details-marker]:hidden">
          {t("Compare the modes", "Bera hamina saman")} <span className="group-open:rotate-180">▾</span>
        </summary>
        <div className="mt-2 space-y-1.5 rounded-xl bg-[#f7f5f0] px-3.5 py-3 leading-snug">
          {SEND_MODES.map((m) => (
            <div key={m} className={mode === m ? "text-[#14181c]" : "text-[#5d6168]"}>
              <span className="font-semibold text-[#14181c]">{L(SEND_MODE_TEXT[m].label)}:</span> {L(SEND_MODE_TEXT[m].line)}
            </div>
          ))}
        </div>
      </details>
      {mode === "individualised_goals" ? (
        <div className="flex w-full items-start gap-2.5 rounded-xl bg-[#eef1fe] px-3.5 py-2.5 text-[13px] text-[#1b2fb3]" data-testid="send-mode-goals-status">
          <span className="mt-[5px] h-2 w-2 shrink-0 rounded-full bg-[#2740e6]" />
          <span>
          {goalsSaved
            ? t("On for the team: players choose their goal and exercises in their app. ", "Kveikt fyrir liðið: leikmenn velja markmið og æfingar í appinu sínu. ")
            : t("Players can't choose yet: set this as the team default to open it for them. This send uses the goals players already have. ", "Leikmenn geta ekki valið enn: gerðu þetta að sjálfgefnu til að opna fyrir þá. Þessi sending notar markmiðin sem leikmenn eru þegar með. ")}
          <Link href="/coach/goal-requests" className="font-semibold text-[#2740e6] underline">
            {t("Who takes part", "Hverjir taka þátt")}
          </Link>
          </span>
        </div>
      ) : null}
      {/* What the 09:00 automatic send did today (send log, 2026-11-18). */}
      <StrengthSendStatus lang={lang} />
    </>
  );
}
