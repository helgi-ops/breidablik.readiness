/**
 * PDF of the Post-Training page — what the coach sees on /coach/post-training, in print, so the page can be sent
 * without going through the dashboard. Same data the page fetched (no second fetch) and the same layered read:
 *  page 1  "Did we do enough?" summary + the drill that carried the most → session vs plan (verdict, confidence,
 *          facts; one "read together" line when the two checks disagree)
 *  page 2  return-to-training → all metrics (team plan vs actual) → per player: actual / planned
 *          (no plan: return-to-training stays on page 1)
 *  then    the "Did we do enough?" page and the drills page (shared with the dashboard report).
 * Rule-computed, no AI; never the readiness colour. The dashboard's fuller report (GPS / RPE / IMA pages) stays.
 */
import { Document } from "@react-pdf/renderer";
import { BrandPage, FactRow, Provenance, Section, Status, Table, Verdict, downloadPdf, fileSafe, type Col, type Tone } from "@/components/pdf/brand";
import { PVA_KPIS, PVA_LABEL, type PlannedVsActual, type PvaKpi, type PvaStatus } from "@/lib/micropulse/loadPlan/plannedVsActual";
import type { SessionEnough } from "@/lib/micropulse/sessionEnough";
import type { DrillReport } from "@/lib/micropulse/drillReport";
import type { ExplosiveSession } from "@/lib/micropulse/explosiveEfforts/session";
import { SessionEnoughPdfPage, SessionEnoughPdfSummary } from "@/components/coach/SessionEnoughPdf";
import { HeartRatePdfSection, SessionDrillsPdfPage } from "@/components/coach/SessionDrillsPdf";
import { INTENSITY_KEYS, INTENSITY_LABEL, INTENSITY_UNIT, PER_MIN_KEYS, PER_MIN_LABEL, fmtIntensity, fmtPerMin, type IntensityKey, type PerMinKey, type SessionIntensityBlock } from "@/lib/micropulse/load/sessionIntensity";

export type PostTrainingPagePdfData = {
  sessionDate: string;
  teamName: string | null;
  plannedVsActual: PlannedVsActual | null;
  rpe: { rpe: number | null; sessionLoad: number | null; durationMin: number | null; n: number } | null;
  playersCaptured?: number;
  enough?: SessionEnough | null;
  drills?: DrillReport | null;
  rtt: Array<{
    playerId: string; name: string; currentlyInjured: boolean; rtpStatus: string | null; rtpStage: number | null; started: boolean;
    thisWeek: { status: "under" | "on" | "over"; loadActual: number; loadTarget: number; deltaPct: number; inProgress: boolean } | null;
  }>;
  /** The page's headline KPIs (capability-aware, max 4) — the per-player table uses the same columns. */
  headKpis: PvaKpi[];
  gpsClub: boolean;
  /** Catapult Explosive Efforts for the session (null = not sent). */
  explosive?: ExplosiveSession | null;
  /** Per-minute intensity + the sharpest acceleration / deceleration per player (shown, not judged). */
  intensity?: SessionIntensityBlock | null;
};

const TONE_OF: Record<PvaStatus, Tone> = { on: "green", over: "amber", under: "amber", well_over: "red", well_under: "red", na: "neutral" };
const WORD: Record<PvaStatus, string> = { on: "on plan", over: "over", under: "under", well_over: "well over", well_under: "well under", na: "-" };
const fmt = (n: number | null | undefined) => (n == null ? "-" : Math.round(n).toLocaleString("en-US"));

function PostTrainingPageDocument({ d }: { d: PostTrainingPagePdfData }) {
  const team = d.teamName ?? "Team";
  const pva = d.plannedVsActual;
  const hasPlan = !!pva?.hasPlan;
  const avail = new Set(pva?.availableKpis ?? PVA_KPIS);
  const squad = pva?.players.length ?? d.playersCaptured ?? 0;
  const captured = d.playersCaptured ?? 0;
  const cov = squad > 0 ? captured / squad : 0;
  const rpeLogged = !!(d.rpe && d.rpe.rpe != null);
  // Same confidence rule as the page.
  const level = cov >= 0.8 && rpeLogged ? "high" : cov >= 0.5 ? "moderate" : "low";
  const confidence = `Confidence: ${level} · ${captured}/${squad} ${d.gpsClub ? "GPS captured" : "with data"} · ${rpeLogged ? `effort logged (${d.rpe!.n})` : "no effort logged"}`;
  const pl = pva?.team.find((t) => t.kpi === "playerLoad") ?? null;
  const returning = d.rtt.filter((p) => p.currentlyInjured || p.started);
  const over = returning.filter((p) => p.thisWeek?.status === "over");

  const facts: { value: string; label: string; sub?: string; tone?: Tone }[] = [];
  if (hasPlan && pl) facts.push({ value: pl.pctOfPlan == null ? "-" : `${pl.pctOfPlan}%`, label: "Player Load vs plan", sub: `${fmt(pl.actual)} of ${fmt(pl.planned)} planned · ${WORD[pl.status]}`, tone: TONE_OF[pl.status] });
  facts.push({ value: d.rpe?.rpe != null ? `${d.rpe.rpe}/10` : "-", label: "How hard it felt", sub: d.rpe ? `${d.rpe.n} ${d.rpe.n === 1 ? "response" : "responses"}${d.rpe.sessionLoad != null ? ` · internal load ${fmt(d.rpe.sessionLoad)} AU` : ""}` : "no effort logged" });
  facts.push({ value: `${captured}/${squad}`, label: d.gpsClub ? "Players with GPS" : "Players with data" });
  if (d.explosive?.mean != null) facts.push({ value: String(d.explosive.mean), label: "Explosive efforts per player", sub: [d.explosive.pctOfUsual != null ? `${d.explosive.pctOfUsual}% of a usual training day (${d.explosive.usual})` : `usual day builds from 3 sessions (${d.explosive.usualSessions} so far)`, d.explosive.b2 != null && d.explosive.b3 != null ? `B2 ${d.explosive.b2} · B3 ${d.explosive.b3}` : null].filter(Boolean).join(" · "), tone: "cobalt" });
  if (returning.length) facts.push({ value: String(returning.length), label: "Return-to-training", sub: over.length ? `${over.length} over the ramp (${over.map((p) => p.name).join(", ")})` : "all within the ramp", tone: over.length ? "red" : "rtp" });

  const pageProps = {
    doc: "Post-training report",
    context: `${team} · ${d.sessionDate}`,
    orientation: "landscape" as const,
    note: "Rule-computed from the captured session and the pre-session plan - no AI. Never the readiness colour.",
  };
  // The two checks read different things (movement vs the day's match-based target; GPS vs the coach's plan), so
  // they can disagree. When they do, say how to read them together instead of printing a red and a green box.
  const ev = d.enough?.state === "ok" ? d.enough.verdict : null;
  const plOk = hasPlan && pl && (pl.status === "on" || pl.status === "over" || pl.status === "well_over");
  const plShort = hasPlan && pl && (pl.status === "under" || pl.status === "well_under");
  const day = pva?.mdLabel ?? d.enough?.mdLabel ?? "the day";
  const together = ev && ev !== "yes" && plOk
    ? `Read together: the session landed on the plan, so the plan asked for less movement than ${day} should give.`
    : ev === "yes" && plShort
      ? `Read together: under the plan, but the movement still reached what ${day} should give.`
      : null;
  const kicker = hasPlan && pva?.mdLabel ? `${pva.mdLabel} · ${pva.loadType}` : undefined;

  const rttSection = (mt = 4) => (returning.length ? (
    <Section title="Return-to-training - how the ramp is going" wrap={false} mt={mt}>
      <Table
        cols={[{ label: "Player", flex: 1 }, { label: "RTP stage", width: 170 }, { label: "Week load", width: 90, align: "right" }, { label: "Recommended", width: 90, align: "right" }, { label: "vs ramp", width: 120 }]}
        rows={returning.map((p) => {
          const st = p.thisWeek?.status;
          const vs = !p.thisWeek ? (p.started ? "-" : "not started")
            : st === "over" ? `+${p.thisWeek.deltaPct}% over`
            : st === "under" ? `${p.thisWeek.deltaPct}%${p.thisWeek.inProgress ? " so far" : ""}`
            : "on plan";
          const stage = p.rtpStatus ? `${p.rtpStatus.replace(/_/g, " ")} · ${p.rtpStage ?? 0}/5` : (p.currentlyInjured ? "injured" : "returned");
          return [p.name, stage, p.thisWeek ? fmt(p.thisWeek.loadActual) : "-", p.thisWeek ? fmt(p.thisWeek.loadTarget) : "-",
            st === "over" ? <Status key="v" tone="red" text={vs} size={8} /> : st === "on" ? <Status key="v" tone="green" text={vs} size={8} /> : vs];
        })}
        dense
      />
      <Provenance>Over the ramp = ease off; under is usually fine (a partial week reads &quot;so far&quot;).</Provenance>
    </Section>
  ) : null);

  return (
    <Document title={`Post-Training Report - ${d.sessionDate}`} author="MicroPulse">
      <BrandPage {...pageProps} title="Post-Training Report" kicker={kicker} subtitle={`${team} · ${d.sessionDate}`}>
        <SessionEnoughPdfSummary enough={d.enough} topDrill={d.drills?.state === "ok" ? d.drills.verdict?.en ?? null : null} />

        <Section title="Session vs plan" hint="Did the session land where the pre-session plan asked?">
          <Verdict
            tone={hasPlan && pl ? TONE_OF[pl.status] : "neutral"}
            label={hasPlan && pl ? `Player Load · ${WORD[pl.status]}` : "No plan"}
            headline={pva?.summary ?? "No pre-session plan was available for this date, so there is nothing to compare against."}
            body={[
              together,
              hasPlan && pva && pva.readinessAdjustPct !== 0 ? `Targets are the readiness-adjusted plan (${pva.readinessAdjustPct > 0 ? "+" : ""}${pva.readinessAdjustPct}% applied before the session).` : null,
            ].filter(Boolean).join(" ") || undefined}
            confidence={confidence}
          />
          <FactRow facts={facts} />
        </Section>

        <HeartRatePdfSection drills={d.drills} />

        {/* With a plan, page 1 is the read; return-to-training (also named in the facts above) opens page 2. */}
        {!(hasPlan && pva) ? rttSection() : null}
      </BrandPage>

      {hasPlan && pva ? (
        <BrandPage {...pageProps}>
          {rttSection(0)}
          <Section title="All metrics - team plan vs actual" hint="Per player, the squad mean." wrap={false} mt={returning.length ? 4 : 0}>
            <Table
              cols={[{ label: "Metric (per player)", flex: 1 }, { label: "Planned", width: 100, align: "right" }, { label: "Actual", width: 100, align: "right" }, { label: "% of plan", width: 80, align: "right", strong: true }, { label: "", width: 100 }]}
              rows={PVA_KPIS.filter((k) => avail.has(k)).map((k) => {
                const t = pva.team.find((x) => x.kpi === k);
                const st = t?.status ?? "na";
                return [PVA_LABEL[k], fmt(t?.planned), fmt(t?.actual), t?.pctOfPlan == null ? "-" : `${t.pctOfPlan}%`, st === "na" ? "" : <Status key="s" tone={TONE_OF[st]} text={WORD[st]} size={8} />];
              })}
              dense
            />
            <Provenance>{`On plan = 85-115% of target (green). Over/under = 60-85% or 115-140% (amber). Well over/under = beyond ±40% (red). Planned = the readiness-adjusted pre-session target; actual = the session mean captured by ${d.gpsClub ? "GPS" : "IMA"}. How hard it felt = session-RPE (Foster 2001).`}</Provenance>
          </Section>
          {pva.players.length ? (
            <Section title="Per player - actual / planned" hint="Status reflects Player Load adherence. Sorted by who ran hottest vs their plan.">
              <Table
                cols={[{ label: "Player", flex: 1.5 }, ...d.headKpis.map((k): Col => ({ label: PVA_LABEL[k], flex: 1, align: "right" })), { label: "PL % of plan", width: 70, align: "right" }, { label: "", width: 80 }]}
                rows={pva.players.map((pp) => [
                  pp.name,
                  ...d.headKpis.map((k) => `${fmt(pp.byKpi[k].actual)} / ${fmt(pp.byKpi[k].planned)}`),
                  pp.pctOfPlan != null ? `${pp.pctOfPlan}%` : "-",
                  pp.status === "na" ? "" : <Status key="s" tone={TONE_OF[pp.status]} text={WORD[pp.status]} size={7.5} />,
                ])}
                size={8}
                dense
              />
            </Section>
          ) : null}
        </BrandPage>
      ) : null}

      {d.intensity?.players.length ? (() => {
        const it = d.intensity!;
        // Same columns as the card: minutes, everything per minute, then the session's peaks.
        type Row = SessionIntensityBlock["median"];
        type PCol = { label: string; get: (r: Row) => string | null };
        const si = (k: IntensityKey): PCol => ({ label: INTENSITY_LABEL[k].en, get: (r) => (r[k] == null ? null : `${fmtIntensity(k, r[k] as number)}${INTENSITY_UNIT[k] && k !== "mPerMin" ? ` ${INTENSITY_UNIT[k]}` : ""}`) });
        const pm = (k: PerMinKey): PCol => ({ label: PER_MIN_LABEL[k].en, get: (r) => (r.pm?.[k] == null ? null : fmtPerMin(k, r.pm[k])) });
        const order: PCol[] = [pm("minutes"), si("plPerMin"), si("mPerMin"), ...PER_MIN_KEYS.filter((k) => k !== "minutes").map(pm), ...INTENSITY_KEYS.filter((k) => k === "maxAccel" || k === "maxDecel").map(si)];
        const pcols = order.filter((c) => it.players.some((p) => c.get(p) != null));
        return (
          <BrandPage {...pageProps}>
            <Section title="Per minute - each player, and the sharpest efforts" hint="Shown, not judged. Highest load per minute first.">
              <Table
                cols={[{ label: "Player", flex: 1.5 }, ...pcols.map((c): Col => ({ label: c.label, flex: 1, align: "right" }))]}
                rows={[["Squad median", ...pcols.map((c) => c.get(it.median) ?? "-")], ...it.players.map((p) => [p.name, ...pcols.map((c) => c.get(p) ?? "-")])]}
                size={7.5}
                dense
              />
              <Provenance>Per minute = the session total ÷ his minutes (minutes from Catapult: distance ÷ metres per minute), so a long and a short session compare fairly. Explosive per minute = the B2-3 rate Catapult sends, as on the OpenField chart. Top accel/decel = the sharpest speed-up and braking of the session, m/s². From Catapult (player_load_per_minute, meterage_per_minute, max effort acceleration/deceleration).</Provenance>
            </Section>
          </BrandPage>
        );
      })() : null}

      <SessionEnoughPdfPage enough={d.enough} teamName={team} sessionDate={d.sessionDate} />
      <SessionDrillsPdfPage drills={d.drills} teamName={team} sessionDate={d.sessionDate} />
    </Document>
  );
}

export async function downloadPostTrainingPagePdf(d: PostTrainingPagePdfData) {
  await downloadPdf(() => <PostTrainingPageDocument d={d} />, `Post-Training-${fileSafe(d.teamName ?? "team")}-${d.sessionDate}.pdf`);
}
