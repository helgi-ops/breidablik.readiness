"use client";

import { useEffect, useState, type FC } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { useLang } from "@/lib/lang";
import CoachAssignProtocolButton from "@/components/recovery/CoachAssignProtocolButton";
import { EXERCISE_LIBRARY } from "@/lib/micropulse/strengthProgramming/exerciseLibrary";
import { targetKgForPercent, type WorkingEntry } from "@/lib/micropulse/strengthProgramming/oneRmFromLogs";
import { rpeAutoregulate } from "@/lib/micropulse/strengthProgramming/rpeAutoregulate";
import { playerBlockLean } from "@/lib/micropulse/strengthProgramming/blockEmphasis";
import { formatVbtForCoach, formatVbtForPlayer } from "@/lib/micropulse/vbtMethods";
import { rxForPrescribed } from "@/lib/micropulse/strengthProgramming/todayLiftRx";
import { blockTakesVbt } from "@/lib/micropulse/strengthProgramming/toTodayStructure";
import { LiftRxDetails } from "@/components/trainer/LiftRxTable";
import type { BlockGoalKey } from "@/lib/micropulse/strengthProgramming/seasonPhaseStrength";
import type { SendMode } from "@/lib/micropulse/strengthProgramming/sendMode";
import { canonicalLift } from "@/lib/client/oneRepMax";
import CoachReasonPicker, { EMPTY_REASON, isReasonReady, reasonBody, type ReasonValue } from "@/components/coach/CoachReasonPicker";
import { CiteRefs } from "@/components/coach/CiteRefs";

type LoggedSet = { session_date: string; exercise_name: string; canonical_lift: string | null; rpe: number | null; is_warmup: boolean };
// Latest-session logged RPEs for a lift → coach-approved load suggestion vs the prescribed RPE.
function autoregFor(nameEN: string, prescribedRpe: number | null, sets: LoggedSet[]) {
  const canon = canonicalLift(nameEN);
  if (!canon) return null;
  const mine = sets.filter((s) => !s.is_warmup && s.rpe != null && (s.canonical_lift === canon || canonicalLift(s.exercise_name) === canon));
  if (!mine.length) return null;
  const latestDate = mine.reduce((a, s) => (s.session_date > a ? s.session_date : a), mine[0].session_date);
  const loggedRpe = mine.filter((s) => s.session_date === latestDate).map((s) => s.rpe as number);
  return rpeAutoregulate({ prescribedRpe, loggedRpe, lift: canon });
}
import type {
  StrengthSession,
  MdContext,
  AppliedAdaptation,
  ExerciseCategory,
} from "@/lib/micropulse/strengthProgramming/types";

/**
 * PlayerStrengthSessionCard — Individualized strength session viewer.
 *
 * Renders the prescribed session from /api/coach/player/[id]/strength-session
 * with exercise-level dosing, modification reasons and the audit trail of
 * adaptation rules that fired. Coach can switch MD-context (MD-4 / MD-3 /
 * MD-2) via inline buttons.
 *
 * Self-hides when the player is OFF, on a match day or has an active injury
 * (returns null instead of rendering an empty container).
 */
export const PlayerStrengthSessionCard: FC<{ playerId: string; paletteIds?: string[]; blockGoalKey?: string | null; blockPhase?: string | null; playerEmphasis?: string | null; mode?: SendMode }> = ({ playerId, paletteIds, blockGoalKey, blockPhase, playerEmphasis, mode }) => {
  const [lang] = useLang();
  const [session, setSession] = useState<StrengthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [md, setMd] = useState<MdContext | "AUTO">("AUTO");
  const [showAdaptations, setShowAdaptations] = useState(false);
  const [sendStatus, setSendStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  // The day is OFF in the week plan; the send went out because the coach chose it (2026-11-23).
  const [sentOnOffDay, setSentOnOffDay] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [coachNote, setCoachNote] = useState("");
  const [showNoteBox, setShowNoteBox] = useState(false);
  const [swapTarget, setSwapTarget] = useState<
    { blockId: string; position: number; originalId: string; category: ExerciseCategory } | null
  >(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Working 1RM per lift from the player's logged sets — turns %1RM prescriptions into kg (non-VBT).
  const [working, setWorking] = useState<Record<string, WorkingEntry>>({});
  const [logSets, setLogSets] = useState<LoggedSet[]>([]);
  // VBT teams get objective load from bar velocity (shown as the "VBT auto-regulated" line), so the
  // logged-kg + RPE-autoregulation reads hide for them — the non-VBT loop only.
  const [hasVbt, setHasVbt] = useState(false);

  // AI refinement state
  type AiSuggestion = {
    blockId: string;
    position: number;
    currentExerciseId: string;
    suggestedExerciseId: string;
    reason: string;
    citedSignals: string[];
    confidence: "low" | "moderate" | "high";
  };
  type AiResult = {
    suggestedOverrides: AiSuggestion[];
    narrative: string;
    suggestedPlayerNote?: string;
    generatedAt: string;
  };
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AiResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [applyingIdx, setApplyingIdx] = useState<number | null>(null);
  // The coach's one-tap reason for a swap / for taking it back (contradiction 18, 2026-11-23).
  const [swapReason, setSwapReason] = useState<ReasonValue>(EMPTY_REASON);
  const [clearReason, setClearReason] = useState<ReasonValue>(EMPTY_REASON);
  const [clearMode, setClearMode] = useState(false);
  const [swapError, setSwapError] = useState<string | null>(null);
  const closeSwap = () => {
    setSwapTarget(null);
    setSwapReason(EMPTY_REASON);
    setClearReason(EMPTY_REASON);
    setClearMode(false);
    setSwapError(null);
  };

  // Trigger a refetch of the session (used after swap apply / clear)
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const sb = getSupabaseClient();
        const { data: sess } = await sb.auth.getSession();
        const token = sess?.session?.access_token;
        if (!token) {
          if (alive) setLoading(false);
          return;
        }
        const p = new URLSearchParams();
        if (md !== "AUTO") p.set("md", md.replace("MD-", ""));
        if (blockGoalKey) { p.set("block", blockGoalKey); if (blockPhase) p.set("phase", blockPhase); }
        // Standard mode previews the GENERIC built-in template (no team palette) — what players
        // get when no Custom Programme covers. Individualised (default) previews the palette build.
        // Individualised + goals (2026-11-17) previews with the player's own goal / picks when they take part.
        if (mode) p.set("mode", mode);
        const qs = p.toString() ? `?${p}` : "";
        const res = await fetch(`/api/coach/player/${playerId}/strength-session${qs}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          if (alive) setLoading(false);
          return;
        }
        const json = await res.json();
        if (!alive) return;
        setSession(json.session ?? null);
      } catch {
        /* silent — card just won't render */
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [playerId, md, reloadKey, blockGoalKey, blockPhase, mode]);

  // Working 1RM from the player's logged sets → kg targets for %1RM prescriptions (non-VBT loop).
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const token = (await getSupabaseClient().auth.getSession()).data.session?.access_token;
        if (!token) return;
        const res = await fetch(`/api/coach/player/${playerId}/strength-log`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const j = await res.json().catch(() => null);
        if (alive && j?.ok) { setWorking((j.working ?? {}) as Record<string, WorkingEntry>); setLogSets((j.sets ?? []) as LoggedSet[]); setHasVbt(!!j.hasVbt); }
      } catch { /* non-fatal — card still shows %1RM / RPE */ }
    })();
    return () => { alive = false; };
  }, [playerId, reloadKey]);

  if (loading) {
    return (
      <div className="rounded-2xl bg-white p-5 shadow-card">
        <div className="h-3 w-32 animate-pulse rounded bg-[#ebe8e0]" />
        <div className="mt-2 h-2 w-48 animate-pulse rounded bg-[#ebe8e0]" />
      </div>
    );
  }
  if (!session) return null;

  const t = (en: string, is: string) => (lang === "IS" ? is : en);
  const totalExercises = session.blocks.reduce((s, b) => s + b.exercises.length, 0);
  const noStrength = totalExercises === 0;

  return (
    <div className="rounded-2xl bg-white p-4 text-[#14181c] shadow-card sm:p-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex flex-col gap-1">
          <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#5d6168]">
            {t("Strength session", "Styrktaræfing")}
          </h3>
          <p className="text-[14px] text-[#3c4047]">
            {t(
              "Individualized program based on today's signals",
              "Sérstillt prógramm út frá daglegum gögnum",
            )}
          </p>
        </div>
        <div className="inline-flex items-center gap-1 rounded-full bg-[#2740e6] px-3 py-1.5 text-[13px] font-semibold text-white">
          <span className="font-display font-bold">{session.mdContext}</span>
          <span className="ml-1 opacity-85">· ~{session.durationMin} min</span>
        </div>
      </div>

      {/* MD-context picker */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5 text-[13px]">
        <span className="mr-1 text-[#5d6168]">{t("Context:", "Samhengi:")}</span>
        {(["AUTO", "MD-4", "MD-3", "MD-2", "MD-1", "MD+1"] as const).map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => setMd(opt)}
            aria-pressed={md === opt}
            className={`h-8 rounded-full border px-3 transition ${
              md === opt
                ? "border-[#2740e6] bg-[#2740e6] font-semibold text-white"
                : "border-[#d9d5ca] bg-white text-[#3c4047] hover:border-[#2740e6]"
            }`}
          >
            {opt === "AUTO" ? t("Auto", "Sjálfvalið") : opt}
          </button>
        ))}
      </div>

      {/* MESO block emphasis — (a) how this session was tilted for its block + (b) this player's lean */}
      {session.blockEmphasis && (() => {
        const be = session.blockEmphasis!;
        const lean = playerBlockLean((blockGoalKey ?? null) as BlockGoalKey | null, playerEmphasis ?? null);
        return (
          <div className="mt-4 rounded-xl bg-[#f1edf9] px-3.5 py-3 text-[13px] text-[#3d2f66]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#5a4b85]">{t("Block", "Blokk")}</span>
              <span className="font-semibold text-[#14181c]">{lang === "IS" ? be.blockLabel.is : be.blockLabel.en}</span>
              <span className="text-slate-300">→</span>
              <span className="font-semibold text-[#7a5cc4]">{lang === "IS" ? be.quality.is : be.quality.en}</span>
            </div>
            <p className="mt-1 text-[#3c4047]">{lang === "IS" ? be.applied.is : be.applied.en}</p>
            {be.vbt && (
              <p className="mt-1 text-[#3c4047]">
                <span className="font-semibold">{t("Bar speed (main lifts)", "Stangarhraði (aðallyftur)")}:</span> {formatVbtForCoach(be.vbt, lang === "IS" ? "IS" : "EN")}
              </p>
            )}
            {lean && (
              <p className="mt-1.5 flex items-start gap-2 text-[#3c4047]">
                <span className="mt-0.5 shrink-0 rounded-full bg-[#fdf3e2] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#8a5a12]">{t("His lean", "Hans halli")}</span>
                <span>{lang === "IS" ? lean.is : lean.en}</span>
              </p>
            )}
            <p className="mt-1.5 text-[11px] text-[#5d6168]"><CiteRefs text={be.cite} is={lang === "IS"} /> ·{t("Descriptive — applied on top of MD + readiness tuning; adjust as needed.", "Lýsandi — sett ofan á MD + viðbragðs-stillingu; aðlagaðu eftir þörf.")}</p>
          </div>
        );
      })()}

      {/* Summary */}
      <p className="mt-4 text-[15px] font-medium leading-snug text-[#14181c]">
        {lang === "IS" ? session.summaryIS : session.summaryEN}
      </p>

      {noStrength ? (
        // Stripped session — verdict is RECOVERY/HOLD, player on rehab, or
        // adaptation engine cleared all blocks. Surface rehab assignment
        // path when injury is the reason so coach can pick a protocol
        // straight from this card.
        (() => {
          const injuryBlocked = session.appliedAdaptations.some(
            (a) => a.ruleId === "INJURY_BLOCK",
          );
          return (
            <div className="mt-3 space-y-2">
              <div className="rounded-xl bg-[#fdf3e2] px-3.5 py-3 text-[13px] text-[#8a5a12]">
                {injuryBlocked
                  ? t(
                      "Player is on rehab — no team strength session today. Assign a rehab protocol below.",
                      "Leikmaður er á rehab — engin styrktaræfing í dag. Úthlutaðu rehab protocol fyrir neðan.",
                    )
                  : t(
                      "No team strength session today. See decision summary for details.",
                      "Engin styrktaræfing í dag. Sjá decision summary fyrir frekari upplýsingar.",
                    )}
              </div>
              {injuryBlocked && (
                <div className="rounded-xl border border-[#ece9e1] bg-white p-3.5">
                  <p className="mb-2 text-[14px] font-semibold text-[#14181c]">
                    {t("Assign a rehab / recovery protocol", "Úthluta rehab / recovery protocol")}
                  </p>
                  <p className="mb-3 text-[13px] leading-relaxed text-[#3c4047]">
                    {t(
                      "Pulls from the recovery_protocols library (tendinopathy stages, ankle sprain 5-stage, post-match restore, etc.). The protocol shows up in the player's app exactly like a sent strength session.",
                      "Sækir úr recovery_protocols safninu (sin-rehab fasar, ökla rehab 5-stiga, post-match restore, o.fl.). Protocol-inn birtist í app leikmannsins eins og send styrktaræfing.",
                    )}
                  </p>
                  <CoachAssignProtocolButton playerId={playerId} />
                </div>
              )}
            </div>
          );
        })()
      ) : (
        <>
          {/* Blocks */}
          <div className="mt-4 space-y-4">
            {session.blocks.map((block) => (
              <div
                key={block.id}
                className="rounded-xl border border-[#ece9e1] bg-white"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-t-xl bg-[#f7f5f0] px-3.5 py-2.5">
                  <h4 className="font-display text-[15px] font-bold text-[#14181c]">
                    {lang === "IS" ? block.titleIS : block.titleEN}
                  </h4>
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#5d6168]">
                    {block.type.replace(/_/g, " ").toLowerCase()}
                  </span>
                </div>
                {(block.noteEN || block.noteIS) && (
                  <p className="px-3.5 pt-2.5 text-[13px] italic leading-snug text-[#3c4047]">
                    {lang === "IS" ? (block.noteIS ?? block.noteEN) : (block.noteEN ?? block.noteIS)}
                  </p>
                )}
                <ul className="divide-y divide-[#ece9e1]">
                  {block.exercises.map((ex, i) => (
                    <li
                      key={`${ex.exerciseId}-${i}`}
                      className={`px-3.5 py-3 text-[13px] ${
                        ex.modificationReason
                          ? "bg-[#fdf8ee]"
                          : ex.isAdaptiveAddition
                            ? "bg-[#f1f8f3]"
                            : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[14px] font-semibold text-[#14181c]">
                          {lang === "IS" ? ex.nameIS : ex.nameEN}
                        </span>
                        <span className="ml-auto text-[13px] tabular-nums text-[#3c4047]">
                          {ex.dose.sets} × {ex.dose.reps} · {ex.dose.intensity} · rest {ex.dose.rest}
                          {ex.dose.intraRepRestSec ? ` · cluster ${ex.dose.intraRepRestSec}s` : ""}
                          {ex.dose.velocityLossCap ? ` · stop @ −${ex.dose.velocityLossCap}%v` : ""}
                          {!hasVbt && (() => {
                            // Resolve %1RM → kg from the player's working 1RM (logged/tested). Descriptive.
                            const m = String(ex.dose.intensity ?? "").match(/(\d+(?:\.\d+)?)\s*%/);
                            const pct = m ? Number(m[1]) : null;
                            if (pct == null) return null;
                            const kg = targetKgForPercent(ex.nameEN, pct, working);
                            if (kg == null) return null;
                            const canon = canonicalLift(ex.nameEN);
                            const entry = canon ? working[canon] : null;
                            return (
                              <>
                                {" "}<b className="text-[#14181c]">→ {kg} kg</b>
                                {entry ? <span className="ml-1 text-[10px] uppercase tracking-wide text-[#8b8f96]">{entry.source}{entry.needs_retest ? " · retest" : ""}</span> : null}
                              </>
                            );
                          })()}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSwapTarget({
                            blockId: block.id,
                            position: i,
                            originalId: ex.exerciseId,
                            category: ex.category,
                          })}
                          className="h-8 rounded-full border border-[#d9d5ca] bg-white px-3 text-[12px] font-medium text-[#14181c] hover:border-[#2740e6] hover:text-[#2740e6]"
                          title={t("Swap this exercise", "Skipta um æfingu")}
                        >
                          ↻ {t("swap", "skipta")}
                        </button>
                      </div>
                      {ex.dose.cue && (
                        <p className="mt-1 text-[12px] italic text-[#3c4047]">→ {ex.dose.cue}</p>
                      )}
                      {!hasVbt && (() => {
                        // RPE autoregulation suggestion from his last logged session (coach approves).
                        const rm = String(ex.dose.intensity ?? "").match(/rpe\s*(\d+(?:\.\d+)?)/i);
                        const ar = autoregFor(ex.nameEN, rm ? Number(rm[1]) : null, logSets);
                        if (!ar || ar.suggestion === "hold") return null;
                        const tone = ar.suggestion === "add_load" ? "text-[#1c7a4a]" : "text-[#8a5a12]";
                        const word = ar.suggestion === "add_load" ? (lang === "IS" ? "↑ bæta álagi" : "↑ add load") : (lang === "IS" ? "↓ minnka álag" : "↓ reduce load");
                        return (
                          <p className={`mt-1 text-[12px] font-medium ${tone}`} title={lang === "IS" ? ar.note.is : ar.note.en}>
                            {word} · {lang === "IS" ? "skráð RPE" : "logged RPE"} {ar.loggedRpeMean} {lang === "IS" ? "vs" : "vs"} {ar.prescribedRpe} — {lang === "IS" ? "þjálfari samþykkir" : "coach approves"}
                          </p>
                        );
                      })()}
                      {ex.modificationReason && (
                        <p className="mt-1 text-[12px] font-medium text-[#8a5a12]">
                          ⚙ {ex.modificationReason}
                        </p>
                      )}
                      {ex.isAdaptiveAddition && !ex.modificationReason && (
                        <p className="mt-1 text-[12px] font-medium text-[#145a37]">
                          ＋ {t("Added by adaptation engine", "Bætt við af adaptation engine")}
                        </p>
                      )}
                      {ex.rationale && (
                        <p className="mt-1 text-[12px] leading-snug text-[#5d6168]">
                          {ex.rationale}
                        </p>
                      )}
                      {(() => {
                        // The same "All the details" table the player sees on Today, with where each line comes from.
                        const L = lang === "IS" ? "IS" : "EN";
                        const vbt = session.blockEmphasis?.vbt && blockTakesVbt(block) ? formatVbtForPlayer(session.blockEmphasis.vbt, L) : null;
                        const rx = rxForPrescribed(ex, vbt);
                        return rx ? <LiftRxDetails rx={[rx]} lang={L} bare /> : null;
                      })()}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Adaptations audit trail */}
          {session.appliedAdaptations.length > 0 && (
            <div className="mt-4">
              <button
                type="button"
                onClick={() => setShowAdaptations((v) => !v)}
                aria-expanded={showAdaptations}
                className="min-h-9 text-[13px] font-semibold text-[#2740e6] hover:underline"
              >
                {showAdaptations ? "▾" : "▸"}{" "}
                {t(
                  `Why these changes? (${session.appliedAdaptations.length} adaptation${session.appliedAdaptations.length === 1 ? "" : "s"})`,
                  `Af hverju þessar breytingar? (${session.appliedAdaptations.length} sérstilling${session.appliedAdaptations.length === 1 ? "" : "ar"})`,
                )}
              </button>
              {showAdaptations && (
                <ul className="mt-2 space-y-1.5">
                  {session.appliedAdaptations.map((a: AppliedAdaptation) => (
                    <li
                      key={a.ruleId}
                      className="rounded-xl bg-[#f7f5f0] px-3.5 py-2.5 text-[13px]"
                    >
                      <p className="font-semibold text-[#14181c]">
                        {lang === "IS" ? a.triggerIS : a.triggerEN}
                      </p>
                      <p className="mt-0.5 text-[#3c4047]">
                        → {lang === "IS" ? a.actionIS : a.actionEN}
                      </p>
                      <p className="mt-1 text-[11px] italic text-[#5d6168]"><CiteRefs text={a.evidence} is={lang === "IS"} /></p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}

      {/* AI Refinement block — ELITE-gated; reads player history + wellness
          notes + signals and suggests coach overrides on top of the
          deterministic engine. Coach reviews and one-click applies. */}
      {!noStrength && (
        <div className="mt-5 border-t border-[#ece9e1] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[14px] font-semibold text-[#14181c]">
                <span className="rounded-full bg-[#e9ecfd] px-2 py-0.5 text-[11px] font-bold text-[#1b2fb3]">AI</span>
                {t("AI refinement", "AI sérstilling")}
                <span className="rounded-full border border-[#d9d5ca] bg-white px-2 py-px text-[10px] uppercase tracking-wide text-[#5d6168]">
                  ELITE
                </span>
              </p>
              <p className="mt-0.5 text-[12px] text-[#5d6168]">
                {t(
                  "Reads history + wellness notes, suggests coach swaps with cited signals.",
                  "Les sögu + wellness notes, leggur til breytingar með rökstuðningi.",
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                setAiLoading(true);
                setAiError(null);
                setAiResult(null);
                try {
                  const sb = getSupabaseClient();
                  const { data: sess } = await sb.auth.getSession();
                  const token = sess?.session?.access_token;
                  if (!token) {
                    setAiError(t("Not signed in", "Ekki innskráð(ur)"));
                    return;
                  }
                  const mdParam = md === "AUTO" ? undefined :
                    md === "MD+1" ? "+1" : md.replace("MD-", "");
                  const res = await fetch(`/api/coach/player/${playerId}/ai-strength-refinement`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                    body: JSON.stringify({ md: mdParam }),
                  });
                  const json = await res.json().catch(() => ({}));
                  if (res.status === 402) {
                    setAiError(t(
                      "AI refinement is an ELITE feature.",
                      "AI sérstilling er ELITE-eiginleiki.",
                    ));
                    return;
                  }
                  if (!res.ok) {
                    setAiError(typeof json?.error === "string" ? json.error : "AI failed");
                    return;
                  }
                  setAiResult(json.result as AiResult);
                } catch (e) {
                  setAiError(e instanceof Error ? e.message : "Network error");
                } finally {
                  setAiLoading(false);
                }
              }}
              disabled={aiLoading}
              className={`inline-flex h-11 shrink-0 items-center rounded-[10px] border px-4 text-[14px] font-medium transition ${
                aiLoading
                  ? "cursor-wait border-[#d9d5ca] bg-[#f7f5f0] text-[#5d6168]"
                  : "border-[#2740e6] bg-white text-[#2740e6] hover:bg-[#f3f5ff]"
              }`}
              title={t(
                "Asks Claude (AI) to read this player's history + wellness notes and suggest 0-3 swaps.",
                "Spyr Claude (AI) að lesa sögu + wellness notes leikmannsins og leggja til 0-3 breytingar.",
              )}
            >
              {aiLoading
                ? t("Analysing…", "Greini…")
                : aiResult
                  ? t("Re-run", "Endurkeyra")
                  : t("Run AI refinement", "Keyra AI sérstillingu")}
            </button>
          </div>
          {aiError && (
            <p className="mt-2 text-[13px] text-[#a83e28]">{aiError}</p>
          )}
          {aiResult && (
            <div className="mt-3 rounded-xl border border-[#c9d0fb] bg-[#f3f5ff] p-3.5">
              <p className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#1b2fb3]">{t("Written by AI · rules decide", "Skrifað af gervigreind · reglur ráða")}</p>
              {aiResult.narrative && (
                <p className="text-[13px] leading-relaxed text-[#14181c]">{aiResult.narrative}</p>
              )}
              {aiResult.suggestedOverrides.length === 0 ? (
                <p className="mt-2 text-[13px] italic text-[#3c4047]">
                  {t(
                    "No refinements suggested — the engine's prescription already fits this player today.",
                    "Engar sérstillingar — kerfið hefur þegar lagað æfinguna að þessum leikmanni í dag.",
                  )}
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {aiResult.suggestedOverrides.map((s, idx) => (
                    <li
                      key={`${s.blockId}-${s.position}-${idx}`}
                      className="rounded-xl border border-[#ece9e1] bg-white p-3 text-[13px]"
                    >
                      <div className="flex items-baseline justify-between gap-2 flex-wrap">
                        <span className="font-semibold text-[#14181c]">
                          {s.currentExerciseId.replace(/^ex_/, "").replace(/_/g, " ")}
                          {" → "}
                          {s.suggestedExerciseId.replace(/^ex_/, "").replace(/_/g, " ")}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          s.confidence === "high" ? "bg-[#e8f3ec] text-[#145a37]"
                            : s.confidence === "moderate" ? "bg-[#fdf3e2] text-[#8a5a12]"
                              : "bg-[#f7f5f0] text-[#5d6168]"
                        }`}>
                          {s.confidence}
                        </span>
                      </div>
                      <p className="mt-1 text-[#3c4047]">{s.reason}</p>
                      {s.citedSignals.length > 0 && (
                        <p className="mt-1 text-[12px] italic text-[#5d6168]">
                          {t("Signals cited: ", "Vitnaðar vísbendingar: ")}
                          {s.citedSignals.join(" · ")}
                        </p>
                      )}
                      <button
                        type="button"
                        disabled={applyingIdx === idx}
                        onClick={async () => {
                          setApplyingIdx(idx);
                          try {
                            const sb = getSupabaseClient();
                            const { data: sess } = await sb.auth.getSession();
                            const token = sess?.session?.access_token;
                            if (!token) return;
                            await fetch(`/api/coach/player/${playerId}/strength-override`, {
                              method: "POST",
                              headers: {
                                Authorization: `Bearer ${token}`,
                                "Content-Type": "application/json",
                              },
                              body: JSON.stringify({
                                blockId: s.blockId,
                                position: s.position,
                                exerciseId: s.suggestedExerciseId,
                                originalExerciseId: s.currentExerciseId,
                                reasonCode: "ai",
                                reasonNote: s.reason.slice(0, 200),
                              }),
                            });
                            reload();
                          } catch {
                            // silent
                          } finally {
                            setApplyingIdx(null);
                          }
                        }}
                        className="mt-2 inline-flex h-9 items-center rounded-[10px] bg-[#2740e6] px-3.5 text-[13px] font-semibold text-white hover:bg-[#1f33c0] disabled:bg-[#d9d5ca] disabled:text-[#5d6168]"
                      >
                        {applyingIdx === idx
                          ? t("Applying…", "Beiti…")
                          : t("Apply this swap", "Beita þessari breytingu")}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {aiResult.suggestedPlayerNote && (
                <p className="mt-3 rounded-xl bg-white p-3 text-[13px] italic text-[#3c4047]">
                  <span className="font-semibold not-italic text-[#14181c]">
                    {t("Suggested player note: ", "Tillaga að player-skilaboðum: ")}
                  </span>
                  {aiResult.suggestedPlayerNote}
                </p>
              )}
              <p className="mt-2 text-[11px] text-[#5d6168]">
                {t("Generated ", "Búið til ")}
                {new Date(aiResult.generatedAt).toLocaleTimeString()}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Send-to-player block (only when there's a real session) */}
      {!noStrength && (
        <div className="mt-5 border-t border-[#ece9e1] pt-4">
          {!showNoteBox ? (
            <button
              type="button"
              onClick={() => setShowNoteBox(true)}
              disabled={sendStatus === "sending" || sendStatus === "sent"}
              className={`inline-flex h-11 w-full items-center justify-center rounded-[10px] px-4 text-[14px] font-semibold transition ${
                sendStatus === "sent"
                  ? "cursor-default bg-[#e8f3ec] text-[#145a37]"
                  : sendStatus === "sending"
                    ? "cursor-wait bg-[#d9d5ca] text-[#5d6168]"
                    : "bg-[#2740e6] text-white hover:bg-[#1f33c0]"
              }`}
              title={t(
                "Sends this session as a message to the player's app with a push notification.",
                "Sendir þessa æfingu sem skilaboð í app leikmannsins með push tilkynningu.",
              )}
            >
              {sendStatus === "sent"
                ? t("✓ Sent to player's app", "✓ Sent í app leikmannsins")
                : sendStatus === "sending"
                  ? t("Sending…", "Sendi…")
                  : t("Send to player's app", "Senda í app leikmannsins")}
            </button>
          ) : null}
          {!showNoteBox && sendStatus === "sent" && sentOnOffDay ? (
            <p className="mt-2 text-[13px] text-[#8a5a12]">
              {t("Today is a day off in the week plan. Sent because you chose to; the session says so.",
                "Dagurinn er frídagur í vikuplaninu. Sent af því þú valdir það; æfingin segir frá því.")}
            </p>
          ) : null}
          {!showNoteBox ? null : (
            <div className="space-y-2.5 rounded-xl border border-[#c9d0fb] bg-[#f3f5ff] p-3.5">
              <label htmlFor={`coach-note-${playerId}`} className="block text-[13px] font-semibold text-[#14181c]">
                {t("Optional note for the player:", "Valfrjáls athugasemd til leikmanns:")}
              </label>
              {md === "AUTO" ? (
                <div className="rounded-[10px] bg-white px-3 py-2 text-[13px] text-[#3c4047]">
                  {t(`Sending ${session.mdContext} — this week's scheduled day.`, `Sendi ${session.mdContext} — áætlaðan dag vikunnar.`)}
                </div>
              ) : (
                <div className="rounded-[10px] bg-[#fdf3e2] px-3 py-2 text-[13px] text-[#8a5a12]">
                  {t(`Sending a manual ${md} override — not the scheduled day. Set the day dropdown to Auto to send this week's plan.`, `Sendi handvirka ${md} yfirskrift — ekki áætlaðan dag. Settu dag-valið á Sjálfvalið til að senda vikuplanið.`)}
                </div>
              )}
              <textarea
                id={`coach-note-${playerId}`}
                value={coachNote}
                onChange={(e) => setCoachNote(e.target.value.slice(0, 280))}
                rows={2}
                placeholder={t(
                  "e.g. 'Pair this with your warm-up before tomorrow's session.'",
                  "t.d. 'Tengdu þetta við upphitun fyrir æfinguna á morgun.'",
                )}
                className="w-full rounded-[10px] border border-[#d9d5ca] bg-white px-3 py-2.5 text-[14px] placeholder:text-[#8b8f96] focus:outline-none focus:ring-2 focus:ring-[#2740e6]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setSendStatus("sending");
                    setSendError(null);
                    try {
                      const sb = getSupabaseClient();
                      const { data: sess } = await sb.auth.getSession();
                      const token = sess?.session?.access_token;
                      if (!token) {
                        setSendError(t("Not signed in", "Ekki innskráð(ur)"));
                        setSendStatus("error");
                        return;
                      }
                      const res = await fetch(`/api/coach/player/${playerId}/send-strength-session`, {
                        method: "POST",
                        headers: {
                          Authorization: `Bearer ${token}`,
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                          md: md === "AUTO" ? undefined : md.replace("MD-", "").replace("MD+", "+"),
                          note: coachNote.trim() || undefined,
                          lang,
                          // The mode the card previews is the mode sent (2026-11-17); absent → the team's mode.
                          ...(mode ? { mode } : {}),
                        }),
                      });
                      const json = await res.json().catch(() => ({}));
                      if (!res.ok) {
                        setSendError(typeof json?.error === "string" ? json.error : "Send failed");
                        setSendStatus("error");
                        return;
                      }
                      setSendStatus("sent");
                      setSentOnOffDay(json?.offDay === true);
                      setShowNoteBox(false);
                      setCoachNote("");
                    } catch (e) {
                      setSendError(e instanceof Error ? e.message : "Network error");
                      setSendStatus("error");
                    }
                  }}
                  disabled={sendStatus === "sending"}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-[10px] bg-[#2740e6] px-4 text-[14px] font-semibold text-white hover:bg-[#1f33c0] disabled:bg-[#d9d5ca] disabled:text-[#5d6168]"
                >
                  {sendStatus === "sending"
                    ? t("Sending…", "Sendi…")
                    : t("Send", "Senda")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNoteBox(false);
                    setCoachNote("");
                    setSendStatus("idle");
                  }}
                  className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#d9d5ca] bg-white px-4 text-[14px] font-medium text-[#14181c] hover:bg-[#f7f5f0]"
                >
                  {t("Cancel", "Hætta við")}
                </button>
              </div>
              {sendError && (
                <p className="text-[13px] text-[#a83e28]">{sendError}</p>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5d6168]">
        <span>
          {t("Duration ~", "Lengd ~")}
          {session.durationMin} min
          {session.vbtAutoRegulated && <span className="ml-2">· VBT auto-regulated</span>}
        </span>
        <span>
          {t("Confidence", "Vissustig")}: {Math.round(session.confidence * 100)}%
        </span>
      </div>

      {/* Coach exercise swap modal — opens when coach clicks "↻ swap" next
          to any prescribed exercise. Shows all exercises in the same
          category from the library so the substitution is mechanically
          sensible (e.g. swap one compound for another, not for a mobility
          drill). */}
      {swapTarget && (() => {
        // Safe swaps first: the original exercise's curated `alternatives` (mechanically
        // equivalent picks), then the rest of the same category. Alternatives can point
        // outside the category (e.g. a max-velocity → iso safe swap), so resolve them
        // from the library and de-dup.
        const original = EXERCISE_LIBRARY.find((e) => e.id === swapTarget.originalId);
        const safeIds = new Set(original?.alternatives ?? []);
        const inCategory = EXERCISE_LIBRARY.filter((e) => e.category === swapTarget.category);
        const safeOutside = [...safeIds]
          .map((id) => EXERCISE_LIBRARY.find((e) => e.id === id))
          .filter((e): e is (typeof EXERCISE_LIBRARY)[number] => !!e && e.category !== swapTarget.category);
        const full = [
          ...inCategory.filter((e) => safeIds.has(e.id)),
          ...safeOutside,
          ...inCategory.filter((e) => !safeIds.has(e.id) && e.id !== swapTarget.originalId),
        ];
        // STRICT palette binding: when the coach has set a pool, only chosen
        // exercises are offered — never fall back to the full library, or the
        // coach could pick an exercise they didn't approve for the team. Empty
        // intersection → an empty list with a clear message. No pool (Lite /
        // unconfigured) → the full curated list (unchanged).
        const pool = new Set(paletteIds ?? []);
        const paletteBound = pool.size > 0;
        const candidates = paletteBound ? full.filter((e) => pool.has(e.id)) : full;
        return (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={() => closeSwap()}
          >
            <div
              className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 text-[#14181c] shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-display text-[18px] font-bold text-[#14181c]">
                  {t("Swap exercise", "Skipta um æfingu")}
                </h3>
                <button
                  type="button"
                  onClick={() => closeSwap()}
                  className="grid h-10 w-10 place-items-center rounded-full text-[#5d6168] hover:bg-[#f7f5f0] hover:text-[#14181c]"
                  aria-label={t("Close", "Loka")}
                >
                  ✕
                </button>
              </div>
              <p className="mb-3 text-[13px] text-[#3c4047]">
                {paletteBound
                  ? t(
                      "From your team palette (safe swaps marked and listed first). Saved for today only.",
                      "Úr palette liðsins (öruggir staðgenglar merktir og efst). Vistað bara fyrir daginn í dag.",
                    )
                  : safeIds.size > 0
                  ? t(
                      "Safe swaps (mechanically equivalent) are marked and listed first. Others from the same category follow. Saved for today only.",
                      "Öruggir staðgenglar (jafngildir vélrænt) eru merktir og efst. Aðrir úr sama flokki fylgja. Vistað bara fyrir daginn í dag.",
                    )
                  : t(
                      `Choose a replacement from the ${swapTarget.category.replace(/_/g, " ").toLowerCase()} library. Saved for today only.`,
                      `Veldu staðgengil úr ${swapTarget.category.replace(/_/g, " ").toLowerCase()} safninu. Vistað bara fyrir daginn í dag.`,
                    )}
              </p>
              <div className="mb-3 rounded-xl bg-[#f7f5f0] p-3">
                <CoachReasonPicker
                  kind="swap"
                  lang={lang === "IS" ? "IS" : "EN"}
                  value={swapReason}
                  onChange={setSwapReason}
                  label={t("Why the swap? (one tap, then pick the exercise)", "Af hverju skipt? (einn smellur, svo velja æfingu)")}
                />
              </div>
              {swapError && <p className="mb-2 text-[13px] text-[#a83e28]">{swapError}</p>}
              <ul className="space-y-1.5">
                {candidates.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      disabled={c.id === swapTarget.originalId || !isReasonReady(swapReason)}
                      onClick={async () => {
                        try {
                          const sb = getSupabaseClient();
                          const { data: sess } = await sb.auth.getSession();
                          const token = sess?.session?.access_token;
                          if (!token) return;
                          const res = await fetch(`/api/coach/player/${playerId}/strength-override`, {
                            method: "POST",
                            headers: {
                              Authorization: `Bearer ${token}`,
                              "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                              blockId: swapTarget.blockId,
                              position: swapTarget.position,
                              exerciseId: c.id,
                              originalExerciseId: swapTarget.originalId,
                              ...reasonBody(swapReason),
                            }),
                          });
                          if (!res.ok) {
                            setSwapError((await res.json().catch(() => ({}))).error ?? t("Could not save the swap.", "Ekki tókst að vista skiptin."));
                            return;
                          }
                          closeSwap();
                          reload();
                        } catch {
                          setSwapError(t("Could not save the swap.", "Ekki tókst að vista skiptin."));
                        }
                      }}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left text-[13px] transition disabled:cursor-not-allowed ${
                        c.id === swapTarget.originalId
                          ? "cursor-default border-[#2740e6] bg-[#f3f5ff]"
                          : "border-[#ece9e1] bg-white hover:border-[#2740e6] disabled:opacity-60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#14181c]">
                          {lang === "IS" ? c.nameIS : c.nameEN}
                          {safeIds.has(c.id) && (
                            <span className="ml-1.5 rounded-full bg-[#e8f3ec] px-2 py-0.5 align-middle text-[10px] font-semibold text-[#145a37]">
                              {t("safe swap", "öruggur")}
                            </span>
                          )}
                        </span>
                        {c.id === swapTarget.originalId && (
                          <span className="text-[12px] text-[#2740e6]">
                            {t("(current)", "(núverandi)")}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12px] leading-snug text-[#5d6168]">
                        {c.evidence}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
              {candidates.length === 0 && (
                <p className="rounded-xl bg-[#fdf3e2] px-3.5 py-2.5 text-[13px] text-[#8a5a12]">
                  {t(
                    "Your team palette has no approved swap for this exercise. Add one in the strength palette, or revert to the engine's choice below.",
                    "Palette liðsins er ekki með samþykktan staðgengil fyrir þessa æfingu. Bættu einum við í styrktar-palette, eða settu aftur á tillögu kerfisins hér að neðan.",
                  )}
                </p>
              )}
              {!clearMode ? (
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setClearMode(true)}
                    className="min-h-9 text-[13px] text-[#a83e28] underline"
                  >
                    {t("Revert to engine choice", "Setja aftur á tillögu kerfis")}
                  </button>
                </div>
              ) : (
                <div className="mt-3 space-y-2.5 rounded-xl bg-[#f7e9e5] p-3">
                  <CoachReasonPicker
                    kind="swap_clear"
                    lang={lang === "IS" ? "IS" : "EN"}
                    value={clearReason}
                    onChange={setClearReason}
                    label={t("Why back to the engine's choice? (one tap)", "Af hverju aftur á tillögu kerfis? (einn smellur)")}
                  />
                  <div className="flex justify-end gap-3">
                    <button type="button" onClick={() => setClearMode(false)} className="min-h-9 text-[13px] text-[#3c4047] underline">
                      {t("Cancel", "Hætta við")}
                    </button>
                    <button
                      type="button"
                      disabled={!isReasonReady(clearReason)}
                      onClick={async () => {
                        try {
                          const sb = getSupabaseClient();
                          const { data: sess } = await sb.auth.getSession();
                          const token = sess?.session?.access_token;
                          if (!token) return;
                          const res = await fetch(`/api/coach/player/${playerId}/strength-override`, {
                            method: "DELETE",
                            headers: {
                              Authorization: `Bearer ${token}`,
                              "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                              blockId: swapTarget.blockId,
                              position: swapTarget.position,
                              ...reasonBody(clearReason),
                            }),
                          });
                          if (!res.ok) {
                            setSwapError((await res.json().catch(() => ({}))).error ?? t("Could not revert.", "Ekki tókst að setja aftur."));
                            return;
                          }
                          closeSwap();
                          reload();
                        } catch {
                          setSwapError(t("Could not revert.", "Ekki tókst að setja aftur."));
                        }
                      }}
                      className="inline-flex h-10 items-center rounded-[10px] bg-[#a83e28] px-4 text-[13px] font-semibold text-white disabled:opacity-40"
                    >
                      {t("Revert", "Setja aftur")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default PlayerStrengthSessionCard;
