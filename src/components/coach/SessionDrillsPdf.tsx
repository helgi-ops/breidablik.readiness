/**
 * "The drills" page for the Post-Training PDF — the print twin of SessionDrillsCard. Same engine output (drillReport),
 * same layered read: <Verdict> (the drill that carried the most, rule-computed) → plain facts → per-drill / per-set
 * table → plan vs run → players → method. Shown, not judged; no AI. Renders nothing without periods.
 */
import { BrandPage, Bullets, Provenance, Section, Status, Table, Verdict, type Col, type Tone } from "@/components/pdf/brand";
import type { PvaStatus } from "@/lib/micropulse/loadPlan/plannedVsActual";
import { METRIC_LABEL, type DrillReport, type MetricKey } from "@/lib/micropulse/drillReport";

const COLS: MetricKey[] = ["min", "pl", "dist", "hsr", "sprint", "accel", "decel", "cod"];
const PLAN_TONE: Record<PvaStatus, Tone> = { on: "green", over: "amber", well_over: "red", under: "amber", well_under: "red", na: "neutral" };
const PLAN_WORD: Record<PvaStatus, string> = { on: "on plan", over: "over", well_over: "well over", under: "under", well_under: "well under", na: "-" };

const fmt = (n: number | null | undefined, k?: MetricKey) => (n == null ? "-" : k === "min" ? (Math.round(n * 10) / 10).toFixed(1) : Math.round(n).toLocaleString("en-US"));

export function SessionDrillsPdfPage({ drills, teamName, sessionDate }: { drills: DrillReport | null | undefined; teamName: string; sessionDate: string }) {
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

      <Section title="Each drill and set" hint="Per player: a set is the mean of the players in it; a drill adds its sets up. Share = of the squad's total over every period that day.">
        <Table cols={cols} rows={rows} size={7.75} dense rowTone={(i) => (isSet[i] ? null : "neutral")} />
      </Section>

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

      <Provenance>{`How it's calculated: ${drills.method.en}`}</Provenance>
    </BrandPage>
  );
}
