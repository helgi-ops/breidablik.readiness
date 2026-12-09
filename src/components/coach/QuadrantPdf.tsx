/**
 * PDF of the Quadrant page — what the coach sees on /coach/quadrant, in print. Same data the page already fetched (no
 * second fetch) and the same layered read:
 *  page 1  the rule-based verdict (who sits in which zone) → the four zone counts → every player's zone and numbers
 *  page 2  squad load: 7-day · 28-day means and their ratio per metric, sharp jumps first
 *  page 3  per minute: the session intensity readings, 7-day · 28-day means (same reading as post-training / Today)
 * Rules, no AI; shown against each player's own norm, never an injury-risk score and never the readiness colour.
 * The zone split, the squad-load numbers and the per-minute numbers come from the same helpers the page uses
 * (quadrantZones.ts, squadLoad.ts), so print and screen agree.
 */
import { Document } from "@react-pdf/renderer";
import { BrandPage, Bullets, FactRow, Provenance, Section, Status, Table, Verdict, downloadPdf, fileSafe, type Col, type Tone } from "@/components/pdf/brand";
import { ZONE_ORDER, quadrantZones, type QuadrantZone } from "@/lib/micropulse/load/quadrantZones";
import { buildSquadIntensity, buildSquadLoad, type SquadLoadPlayer } from "@/lib/micropulse/load/squadLoad";

export type QuadrantPdfPoint = { playerId: string; name: string; externalLoad: number; internalCost: number; acwr: number | null };

export type QuadrantPdfData = {
  teamName: string;
  /** The day the PDF is about (YYYY-MM-DD). */
  date: string;
  windowDays: number;
  points: QuadrantPdfPoint[];
  verdict: { tone: "good" | "watch" | "concern"; sentence: string; subtitle: string; confidence: string };
  squad: { players: SquadLoadPlayer[]; date: string; sport: string | null; tier: "full" | "lite" } | null;
};

const ZONE_WORD: Record<QuadrantZone, string> = { risk: "Injury-risk zone", decoupled: "Decoupled", peak: "Peak fitness", low: "Under-stimulated" };
const ZONE_TONE: Record<QuadrantZone, Tone> = { risk: "red", decoupled: "amber", peak: "green", low: "neutral" };
const ZONE_SUB: Record<QuadrantZone, string> = {
  risk: "runs a lot and it costs a lot",
  decoupled: "runs little but it costs a lot",
  peak: "runs a lot at a low cost",
  low: "little of either",
};
const VERDICT_TONE: Record<QuadrantPdfData["verdict"]["tone"], Tone> = { good: "green", watch: "amber", concern: "red" };

const int = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "-" : Math.round(v).toLocaleString("en-US"));

export function QuadrantDocument({ d }: { d: QuadrantPdfData }) {
  const { xMed, yMed, zoneOf, counts } = quadrantZones(d.points);
  const pageProps = {
    doc: "Quadrant view",
    context: `${d.teamName} · ${d.date}`,
    orientation: "landscape" as const,
    note: "Rule-computed from GPS and session RPE - no AI. Against each player's own norm; never the readiness colour.",
  };

  const players = [...d.points].sort((a, b) =>
    ZONE_ORDER.indexOf(zoneOf.get(a.playerId) ?? "low") - ZONE_ORDER.indexOf(zoneOf.get(b.playerId) ?? "low") || b.externalLoad - a.externalLoad);

  const load = d.squad ? buildSquadLoad(d.squad.players, d.squad.date, d.squad.sport, d.squad.tier) : null;
  const intensity = d.squad ? buildSquadIntensity(d.squad.players, d.squad.date) : null;
  const jumpPlayers = load ? new Set(load.spikes.map((s) => s.ri)).size : 0;

  return (
    <Document title={`Quadrant view - ${d.teamName} - ${d.date}`} author="MicroPulse">
      <BrandPage {...pageProps} title="Quadrant view" subtitle={`External load x internal cost · last ${d.windowDays} days`}>
        <Verdict tone={VERDICT_TONE[d.verdict.tone]} label="Rule-based" headline={d.verdict.sentence} body={d.verdict.subtitle} confidence={d.verdict.confidence} />
        <FactRow facts={ZONE_ORDER.map((z) => ({ value: String(counts[z]), label: ZONE_WORD[z], sub: ZONE_SUB[z], tone: counts[z] > 0 && z !== "low" ? ZONE_TONE[z] : undefined }))} />
        <Section title="Every player" hint={`Lines at the squad median: ${int(xMed)} m a day and ${int(yMed)} AU a day. On or above a median counts as high.`}>
          <Table
            cols={[
              { label: "Player", flex: 2 },
              { label: "Zone", flex: 1.6 },
              { label: `Avg distance (m / day, ${d.windowDays} d)`, flex: 1.4, align: "right" },
              { label: `Avg sRPE (AU / day, ${d.windowDays} d)`, flex: 1.4, align: "right" },
              { label: `sRPE ${d.windowDays} d vs 28 d`, flex: 1.1, align: "right" },
            ]}
            rows={players.map((p) => {
              const z = zoneOf.get(p.playerId) ?? "low";
              return [p.name, <Status key="z" tone={ZONE_TONE[z]} text={ZONE_WORD[z]} size={7.5} />, int(p.externalLoad), int(p.internalCost), p.acwr == null ? "-" : `${p.acwr.toFixed(2)}x`];
            })}
            size={8}
            dense
          />
          <Provenance>Zones: external load (GPS distance) against internal cost (session RPE x minutes), split at the squad median (Vanrenterghem 2017; the quadrant monitoring approach is Buchheit 2025). The 7-28 day ratio (Gabbett 2016) shows the size of a jump against his own norm - not an injury predictor (Impellizzeri 2020).</Provenance>
        </Section>
      </BrandPage>

      {load && load.rows.length ? (
        <BrandPage {...pageProps}>
          <Section title="Squad load - last 7 days · 28 days · ratio" hint="Per metric: the 7-day mean / the 28-day mean · their ratio. Above 1.3 = more than he is used to; above 1.5 = a sharp jump." mt={0}>
            <Bullets items={load.spikes.length
              ? [
                  `${jumpPlayers} ${jumpPlayers === 1 ? "player has" : "players have"} a load jump above 1.3x this week (${load.spikes.filter((s) => s.acwr > 1.5).length} above 1.5x).`,
                  // Biggest four by name; the rest are in the table.
                  load.spikes.slice(0, 4).map((s) => `${s.name} (${s.metric} ${s.acwr.toFixed(2)}x)`).join(" · ") + (load.spikes.length > 4 ? ` · +${load.spikes.length - 4} more in the table` : ""),
                ]
              : ["No sharp jumps this week - every player's load is within his own usual range."]} />
            <Table
              cols={[{ label: "Player", flex: 1.6 }, ...load.metrics.map((m): Col => ({ label: m.shortLabel, flex: 1, align: "right" }))]}
              rows={load.rows.map((r) => [r.name, ...r.snapshots.map((s) => `${s.a7} / ${s.c28} · ${s.acwr == null ? "-" : `${s.acwr.toFixed(2)}x`}`)])}
              size={7}
              dense
            />
            <Provenance>From the GPS rows of the last 28 days (Catapult). Ratio = 7-day mean ÷ 28-day mean (Gabbett 2016) - the size of a jump against his own norm, not a risk score (Impellizzeri 2020).</Provenance>
          </Section>
        </BrandPage>
      ) : null}

      {intensity && intensity.rows.length && intensity.cols.length ? (
        <BrandPage {...pageProps}>
          <Section title="Per minute - last 7 days · 28 days" hint="The mean of his sessions: 7 days · 28 days. Shown, not judged - no ratio here: a per-minute figure or a peak is not a load that builds up." mt={0}>
            <Table
              cols={[{ label: "Player", flex: 1.6 }, ...intensity.cols.map((c): Col => ({ label: c.label.en, flex: 1, align: "right" }))]}
              rows={intensity.rows.map((r) => [r.name, ...intensity.cols.map((c) => {
                const x = r.v.find((y) => y.id === c.id);
                return `${c.fmt(x?.a7 ?? null, false)} · ${c.fmt(x?.c28 ?? null, false)}`;
              })])}
              size={7}
              dense
            />
            <Provenance>Per minute = the session total ÷ his minutes (minutes from Catapult: distance ÷ metres per minute), so long and short sessions compare fairly. High-speed = speed bands 5 + 6, sprint = band 6, accels / braking / turns = inertial counts, explosive = B2-3 as on the OpenField chart. Top accel / decel = the sharpest of the session, m/s². Same reading as the post-training report and the Today drawer.</Provenance>
          </Section>
        </BrandPage>
      ) : null}
    </Document>
  );
}

export async function downloadQuadrantPdf(d: QuadrantPdfData) {
  await downloadPdf(() => <QuadrantDocument d={d} />, `Quadrant-${fileSafe(d.teamName || "team")}-${d.date}.pdf`);
}
