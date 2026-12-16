/**
 * "The drills" page for the Post-Training PDF — the print twin of SessionDrillsCard. Same engine output (drillReport),
 * same layered read: <Verdict> (the drill that carried the most, rule-computed) → plain facts → per-drill / per-set
 * table → plan vs run → players → method. Shown, not judged; no AI. Renders nothing without periods.
 */
import { Body, BrandPage, Bullets, C, Card, FactRow, Label, Provenance, Section, Status, Table, Verdict, type Col, type Tone } from "@/components/pdf/brand";
import type { PvaStatus } from "@/lib/micropulse/loadPlan/plannedVsActual";
import { METRIC_LABEL, PER_MIN_DIGITS, PER_MIN_METRICS, type DrillReport, type MetricKey, type PerMinMetric } from "@/lib/micropulse/drillReport";
import type { HrRead } from "@/lib/micropulse/drillReport/hr";
import { STIMULUS_LABEL, STIMULUS_METHOD, type StimulusRead } from "@/lib/micropulse/drillIntensity/stimulus";
import { WHY_METHOD } from "@/lib/micropulse/drillIntensity/why";

/** Type · hard movements (IMA) % · HSR % of the players' match level ("-" = no reading). */
const typeCells = (s: StimulusRead | null | undefined): string[] => [
  s?.type ? `${STIMULUS_LABEL[s.type].en}${s.short ? " (short)" : ""}` : "-",
  s?.imaPct != null ? `${s.imaPct}%` : "-",
  s?.hsrPct != null ? `${s.hsrPct}%` : "-",
];

const COLS: MetricKey[] = ["min", "pl", "dist", "hsr", "sprint", "accel", "decel", "cod", "expl"];
const PLAN_TONE: Record<PvaStatus, Tone> = { on: "green", over: "amber", well_over: "red", under: "amber", well_under: "red", na: "neutral" };
const PLAN_WORD: Record<PvaStatus, string> = { on: "on plan", over: "over", well_over: "well over", under: "under", well_under: "well under", na: "-" };

const fmt = (n: number | null | undefined, k?: MetricKey) => (n == null ? "-" : k === "min" ? (Math.round(n * 10) / 10).toFixed(1) : Math.round(n).toLocaleString("en-US"));

/** Belts · average · % of max · peak · minutes high (per player). "-" = no belts. */
const hrCells = (h: HrRead | null): string[] => [
  h ? `${h.belts} of ${h.of}` : "-",
  h?.avg != null ? `${h.avg}` : "-",
  h?.pctAvg != null ? `${h.pctAvg}%${h.atMatchIntensity ? " · match" : ""}` : "-",
  h?.peak != null ? `${h.peak}` : "-",
  h?.tiers ? (Math.round(h.tiers.high * 10) / 10).toFixed(1) : "-",
];

/** "Heart rate" for page 1: the session as a whole in four plain facts + the hottest drill. Nothing without belts. */
export function HeartRatePdfSection({ drills }: { drills: DrillReport | null | undefined }) {
  const h = drills?.state === "ok" ? drills.hr.session : null;
  if (!drills || !h) return null;
  const hi = h.tiers ? (Math.round(h.tiers.high * 10) / 10).toFixed(1) : "-";
  const perDrill = drills.units.some((u) => u.hr);
  return (
    <Section title="Heart rate" hint="Chest belts, whole session. Shown, not judged." wrap={false}>
      <FactRow facts={[
        { value: h.avg != null ? `${h.avg} bpm` : "-", label: "Average heart rate", sub: h.pctAvg != null ? `${h.pctAvg}% of max${h.atMatchIntensity ? " · match intensity" : ""}${h.pctEstimated ? ` · max from age for ${h.pctEstimated} of ${h.pctPlayers}` : ""}` : "% of max: no max heart rate for anyone" },
        { value: h.peak != null ? `${h.peak} bpm` : "-", label: "Highest heart rate" },
        { value: `${hi} min`, label: "High heart rate", sub: h.tiers ? `per player · low ${h.tiers.low.toFixed(1)} / moderate ${h.tiers.mod.toFixed(1)} min` : undefined },
        { value: `${h.belts} of ${h.of}`, label: "Wore a belt" },
      ]} />
      {drills.hr.fact || !perDrill ? <Bullets items={[...(drills.hr.fact ? [drills.hr.fact.en] : []), ...(!perDrill ? ["Heart rate per drill and per set is recorded from 1 Dec 2026."] : [])]} /> : null}
    </Section>
  );
}

export function SessionDrillsPdfPage({ drills, teamName, sessionDate, usual, matchPeak }: {
  drills: DrillReport | null | undefined; teamName: string; sessionDate: string;
  /** Each tied drill against its own usual, by unit key (Post-Training only). */
  usual?: Record<string, { en: string; is: string }>;
  /** Each tied drill against the players' own match peak, by unit key (Post-Training only). */
  matchPeak?: Record<string, { en: string; is: string }>;
}) {
  if (!drills || drills.state !== "ok" || !drills.units.length) return null;
  const c = drills.confidence;

  const cols: Col[] = [
    { label: "Drill / set", flex: 2.2 },
    { label: "Players", width: 40, align: "right" },
    ...COLS.map((k): Col => ({ label: METRIC_LABEL[k].en, flex: 1, align: "right" })),
    { label: "PL/min", width: 42, align: "right" },
    { label: "Share of PL", width: 52, align: "right" },
  ];
  const rows: React.ReactNode[][] = [];
  const isSet: boolean[] = [];
  // Mark untied periods only when some are tied — when none are, the confidence line already says so.
  const someTied = drills.units.some((u) => u.tied);
  for (const u of drills.units) {
    rows.push([
      `${u.label}${u.tied || !someTied ? "" : " (not tied to a drill)"}`,
      String(u.players),
      ...COLS.map((k) => fmt(u.m[k], k)),
      u.plPerMin == null ? "-" : u.plPerMin.toFixed(1),
      u.share.pl == null ? "-" : `${Math.round(u.share.pl)}%`,
    ]);
    isSet.push(false);
    if (u.sets.length > 1) {
      u.sets.forEach((s, i) => {
        rows.push([`    Set ${s.boutNo ?? i + 1}`, String(s.players), ...COLS.map((k) => fmt(s.m[k], k)), s.plPerMin == null ? "-" : s.plPerMin.toFixed(1), ""]);
        isSet.push(true);
      });
    }
  }

  // The same drills and sets per minute (2026-12-09): each total ÷ the drill's (or set's) minutes, per player.
  const pmCols: Col[] = [
    { label: "Drill / set", flex: 2.2 },
    { label: "Minutes", width: 44, align: "right" },
    ...PER_MIN_METRICS.map((k): Col => ({ label: `${METRIC_LABEL[k].en.replace(/ \(m\)$/, "")} / min`, flex: 1, align: "right" })),
  ];
  const pmCell = (pm: Record<PerMinMetric, number | null> | undefined, k: PerMinMetric) => (pm?.[k] == null ? "-" : (pm[k] as number).toFixed(PER_MIN_DIGITS[k]));
  const pmRows: string[][] = [];
  const pmIsSet: boolean[] = [];
  for (const u of drills.units) {
    pmRows.push([u.label, fmt(u.m.min, "min"), ...PER_MIN_METRICS.map((k) => pmCell(u.pm, k))]);
    pmIsSet.push(false);
    if (u.sets.length > 1) u.sets.forEach((s, i) => { pmRows.push([`    Set ${s.boutNo ?? i + 1}`, fmt(s.m.min, "min"), ...PER_MIN_METRICS.map((k) => pmCell(s.pm, k))]); pmIsSet.push(true); });
  }
  const showPm = drills.units.some((u) => PER_MIN_METRICS.some((k) => u.pm?.[k] != null));

  // Heart rate per drill and set — only on days with belts in the periods (recorded from 1 Dec 2026).
  const showHr = drills.units.some((u) => u.hr);
  const hrRows: string[][] = [];
  const hrIsSet: boolean[] = [];
  if (showHr) {
    hrRows.push(["Whole session", ...hrCells(drills.hr.session)]);
    hrIsSet.push(false);
    for (const u of drills.units) {
      hrRows.push([u.label, ...hrCells(u.hr)]);
      hrIsSet.push(false);
      if (u.sets.length > 1) u.sets.forEach((s, i) => { hrRows.push([`    Set ${s.boutNo ?? i + 1}`, ...hrCells(s.hr)]); hrIsSet.push(true); });
    }
  }

  // Drill type per drill and set (2026-12-14) — only when it could be read.
  const showType = drills.units.some((u) => u.stimulus);
  const typeRows: string[][] = [];
  const typeIsSet: boolean[] = [];
  if (showType) {
    for (const u of drills.units) {
      if (!u.stimulus) continue;
      const plan = u.planned ? (u.asPlanned ? "as planned" : `planned ${STIMULUS_LABEL[u.planned.type].en.toLowerCase()}`) : "-";
      const [t, a, h] = typeCells(u.stimulus);
      typeRows.push([u.label, t, plan, a, h, String(u.stimulus.players)]);
      typeIsSet.push(false);
      if (u.sets.length > 1) u.sets.forEach((s, i) => { const [st, sa, sh] = typeCells(s.stimulus); typeRows.push([`    Set ${s.boutNo ?? i + 1}`, st, "", sa, sh, s.stimulus ? String(s.stimulus.players) : "-"]); typeIsSet.push(true); });
    }
  }

  // Why each one played as it did, in the order it was run (2026-12-15).
  const explained = drills.units.filter((u) => u.why);

  const planned = drills.units.filter((u) => u.plan);
  const players = [
    ...drills.units.flatMap((u) => u.stoodOut.map((s) => `${s.name} - ${u.label}: ${Math.round(Math.abs(s.ratio - 1) * 100)}% ${s.direction === "under" ? "below" : "above"} the squad's intensity`)),
    ...drills.units.flatMap((u) => u.missedSets.map((m) => `${m.name} - ${u.label}: ${m.ran} of ${m.of} sets`)),
  ];

  return (
    <BrandPage
      doc="Post-training report"
      context={`${teamName} · ${sessionDate}`}
      orientation="landscape"
      note="Rule-computed from the Catapult periods - no AI. Shown, not judged. Never the readiness colour."
    >
      <Section title="The drills" hint="Where the session's load came from - each drill and each set" mt={0}>
        {drills.verdict ? (
          <Verdict tone="cobalt" label="Shown, not judged" headline={drills.verdict.en} confidence={c.note.en} />
        ) : null}
        {drills.facts.length ? <Bullets items={drills.facts.map((f) => f.en)} /> : null}
      </Section>

      {usual && drills.units.some((u) => usual[u.key]) ? (
        <Section title="Against each drill's usual" hint="The mean of the drill's GPS runs before this day, per player per minute of the sets. 10% or more = more / less intense. Shown, not judged." wrap={false}>
          <Bullets items={drills.units.filter((u) => usual[u.key]).map((u) => `${u.label} - ${usual[u.key].en}`)} />
        </Section>
      ) : null}

      {matchPeak && drills.units.some((u) => matchPeak[u.key]) ? (
        <Section title="Against the players' own match peak" hint="Each set's load and distance per minute, per player, as a % of his own hardest minutes of about the same length in a match (median of his 45+ min matches in the year before). 100% = as hard as his match peak. Shown, not judged." wrap={false}>
          <Bullets items={drills.units.filter((u) => matchPeak[u.key]).map((u) => `${u.label} - ${matchPeak[u.key].en}`)} />
        </Section>
      ) : null}

      {showType ? (
        <Section title="Type of each drill" hint="Against each player's own match level per minute: hard movements (IMA: accelerations, braking, changes of direction, medium and high) and high-speed running, weighed the same, as a % of his matches. Locomotive / mixed / mechanical / light. Shown, not judged." wrap={false}>
          <Bullets size={8} items={drills.units.filter((u) => u.stimulusText).map((u) => `${u.label} - ${u.stimulusText!.en}${u.pitchFix ? ` Pitch: ${u.pitchFix.en}` : ""}`)} />
        </Section>
      ) : null}
      {explained.length ? (
        <Section title="Why each drill played as it did" hint="What the type was read from, then what stands out beside it. GPS does not see the rules, the touches or the coaching: a difference from another drill or run is not a proven cause. Rules, not AI.">
          {explained.map((u) => (
            <Card key={u.key} style={{ marginBottom: 6 }} pad={9}>
              <Label>{`${u.label} - ${STIMULUS_LABEL[u.why!.type].en}${u.planned ? (u.asPlanned ? " (as planned)" : ` (planned ${STIMULUS_LABEL[u.planned.type].en.toLowerCase()})`) : ""}`}</Label>
              <Body size={9}>{u.why!.headline.en}</Body>
              {u.why!.points.map((p) => <Body key={p.key} size={8.25} mt={1.5}>{`${p.label.en}: ${p.text.en}`}</Body>)}
              <Body size={7.5} color={C.mute} mt={1.5}>{`Confidence: ${u.why!.confidence.en}`}</Body>
            </Card>
          ))}
        </Section>
      ) : null}

      <Section title="Each drill and set" hint="Per player: a set is the mean of the players in it; a drill adds its sets up. Share = of the squad's total over every period that day.">
        <Table cols={cols} rows={rows} size={7.75} dense rowTone={(i) => (isSet[i] ? null : "neutral")} />
      </Section>

      {showPm ? (
        <Section title="Each drill and set - per minute" hint="Each total ÷ the drill's (or set's) minutes, per player - so a short and a long drill compare fairly. Shown, not judged." wrap={false}>
          <Table cols={pmCols} rows={pmRows} size={7.75} dense rowTone={(i) => (pmIsSet[i] ? null : "neutral")} />
        </Section>
      ) : null}

      {showType ? (
        <Section title="Type per set" hint="Hard movements (IMA) and high-speed running as a % of the players' own match level per minute. Short = under 3 min: a few metres move it a lot." wrap={false}>
          <Table
            cols={[{ label: "Drill / set", flex: 2.2 }, { label: "Type", flex: 1.3 }, { label: "Planned", flex: 1.2 }, { label: "Hard movements (IMA)", flex: 1, align: "right" }, { label: "High-speed running", flex: 1, align: "right" }, { label: "Players read", width: 56, align: "right" }]}
            rows={typeRows}
            size={7.75}
            dense
            rowTone={(i) => (typeIsSet[i] ? null : "neutral")}
          />
        </Section>
      ) : null}

      {showHr ? (
        <Section title="Heart rate" hint="Chest belts. A set = the mean of the players with a belt; a drill weights each player's sets by minutes; high = heart-rate bands 6-8, minutes per player. Shown, not judged." wrap={false}>
          {drills.hr.fact ? <Bullets items={[drills.hr.fact.en]} /> : null}
          <Table
            cols={[{ label: "Drill / set", flex: 2.2 }, { label: "Belts", width: 50, align: "right" }, { label: "Avg HR (bpm)", flex: 1, align: "right" }, { label: "% of max", flex: 1, align: "right" }, { label: "Peak HR", flex: 1, align: "right" }, { label: "High HR (min)", flex: 1, align: "right" }]}
            rows={hrRows}
            size={7.75}
            dense
            rowTone={(i) => (hrIsSet[i] ? null : "neutral")}
          />
        </Section>
      ) : null}

      {planned.length || drills.notRun.length ? (
        <Section title="Planned vs run" hint="Planned = the drill's load in the library × planned sets. Same bands as the plan check: on plan 85-115%." wrap={false}>
          <Table
            cols={[{ label: "Drill", flex: 2 }, { label: "Player Load run / planned", flex: 1.3, align: "right" }, { label: "", width: 90 }, { label: "Sets", flex: 1.2 }, { label: "Ran differently", flex: 2.2 }]}
            rows={[
              ...planned.map((u) => {
                const p = u.plan!;
                return [
                  u.label,
                  `${fmt(u.m.pl)} / ${fmt(p.plannedPl)}`,
                  <Status key="s" tone={PLAN_TONE[p.status]} text={`${p.pctOfPlan != null ? `${p.pctOfPlan}% · ` : ""}${PLAN_WORD[p.status]}`} size={7.5} />,
                  p.sets ? `${p.sets.sets} of ${p.plannedSets}${p.sets.setMinutes != null ? ` × ${fmt(p.sets.setMinutes, "min")} min` : ""}` : `${p.plannedSets} planned`,
                  p.ranDifferently?.en ?? "-",
                ];
              }),
              ...drills.notRun.map((n) => [n.label, "-", <Status key="n" tone="neutral" text="not run" size={7.5} />, `${n.sets} planned`, "-"]),
            ]}
            size={8}
            dense
          />
        </Section>
      ) : null}

      {players.length ? (
        <Section title="Players" hint="Intensity = Player Load per minute in the drill, against the squad's median. Goalkeepers are never named." wrap={false}>
          <Bullets items={players} split size={8.25} />
        </Section>
      ) : null}

      <Provenance>{`How it's calculated: ${drills.method.en}${showHr ? ` ${drills.hr.method.en}` : ""}${showType ? ` ${STIMULUS_METHOD.en}` : ""}${explained.length ? ` ${WHY_METHOD.en}` : ""}`}</Provenance>
    </BrandPage>
  );
}
