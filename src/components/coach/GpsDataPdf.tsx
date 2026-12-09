/**
 * PDF of the GPS Data tab for one day — what the coach sees on the tab, in print. Same rows the tab already loaded
 * (no second fetch) and the same layered read:
 *  page 1  the rule-based verdict (squad average vs the team's own 28-day norm) → the squad-average tiles + metres per
 *          minute → every player's totals for the day, squad average first
 *  page 2  per minute: each player, every main variable per minute + the sharpest accel / decel (the same page as the
 *          post-training PDFs — SessionIntensityPdf.tsx)
 * Rules, no AI; shown, not judged; never the readiness colour. The verdict wording comes from gpsVerdict.ts (the
 * banner on screen uses it too) and the per-minute numbers from sessionIntensity.ts, so print and screen agree.
 */
import { Document } from "@react-pdf/renderer";
import { BrandPage, FactRow, Provenance, Section, Table, Verdict, downloadPdf, fileSafe, type Col, type Tone } from "@/components/pdf/brand";
import { SessionIntensityPdfPage, perMinuteFact } from "@/components/coach/SessionIntensityPdf";
import type { SessionIntensityBlock } from "@/lib/micropulse/load/sessionIntensity";
import type { GpsVerdict } from "@/lib/micropulse/load/gpsVerdict";

export type GpsDataPdfData = {
  teamName: string;
  date: string;
  /** e.g. "Wed 2026-12-09". */
  dateLabel: string;
  /** "Catapult GPS", "Player Load · Catapult", "Titan (indoor IMU)", … */
  source: string;
  tracked: number;
  rosterCount: number;
  verdict: GpsVerdict;
  /** The squad-average tiles shown at the top of the tab. */
  tiles: { label: string; value: string; unit: string }[];
  /** The day's totals table: column labels, then the squad-average row and one row per player (already formatted). */
  table: { cols: string[]; avg: string[]; rows: { name: string; position: string; cells: string[] }[] };
  /** Per minute per player + squad median (null for sources without minutes). */
  intensity: SessionIntensityBlock | null;
};

const VERDICT_TONE: Record<GpsVerdict["tone"], Tone> = { good: "green", watch: "amber", concern: "red", neutral: "neutral" };

export function GpsDataDocument({ d }: { d: GpsDataPdfData }) {
  const pageProps = {
    doc: "GPS data",
    context: `${d.teamName} · ${d.date}`,
    orientation: "landscape" as const,
    note: "Rule-computed from the GPS / inertial units - no AI. Shown, not judged; never the readiness colour.",
  };
  const pm = perMinuteFact(d.intensity);
  const facts = [...d.tiles.map((t) => ({ value: t.value, label: t.label, sub: t.unit })), ...(pm ? [pm] : [])].slice(0, 5);
  const confidence = `${d.tracked} of ${d.rosterCount} players tracked${d.tracked >= Math.ceil(d.rosterCount * 0.6) ? "" : " - low coverage"}`;
  // Wide tables: the name column narrows as the number of columns grows.
  const size = d.table.cols.length > 12 ? 6.5 : d.table.cols.length > 9 ? 7 : 8;

  return (
    <Document title={`GPS data - ${d.teamName} - ${d.date}`} author="MicroPulse">
      <BrandPage {...pageProps} title="GPS data" kicker={d.dateLabel} subtitle={`${d.source} · ${d.tracked} / ${d.rosterCount} players`}>
        <Verdict
          tone={VERDICT_TONE[d.verdict.tone]}
          label="Rule-based"
          headline={d.verdict.sentence.EN}
          body={[d.verdict.subtitle?.EN, d.verdict.action?.EN].filter(Boolean).join(" ") || undefined}
          confidence={confidence}
        />
        {facts.length > 0 && <FactRow facts={facts} />}
        {d.table.rows.length > 0 && (
          <Section title="Every player - the day's totals" hint="Squad average first, then the most work first.">
            <Table
              cols={[{ label: "Player", flex: 1.8 }, ...d.table.cols.map((c): Col => ({ label: c, flex: 1, align: "right" }))]}
              rows={[["Squad average", ...d.table.avg], ...d.table.rows.map((r) => [r.position ? `${r.name} (${r.position})` : r.name, ...r.cells])]}
              rowTone={(i) => (i === 0 ? "neutral" : null)}
              size={size}
              dense
            />
            <Provenance>High-speed = speed bands 5 + 6 (Lite: Catapult&apos;s high-speed distance). Accel / Decel B2-3 = hard speed-ups and brakes (2 m/s² and up). Explosive = B2-3 as on the OpenField chart. Day verdict = today&apos;s squad average against the team&apos;s own 28-day norm (1.5x and up = heavy, 0.5x and below = light): a workload-change flag, not an injury predictor (Impellizzeri 2020). Players without a valid session are left out, never shown as zero.</Provenance>
          </Section>
        )}
      </BrandPage>
      <SessionIntensityPdfPage intensity={d.intensity} pageProps={pageProps} />
    </Document>
  );
}

export async function downloadGpsDataPdf(d: GpsDataPdfData) {
  await downloadPdf(() => <GpsDataDocument d={d} />, `GPS-data-${fileSafe(d.teamName)}-${d.date}.pdf`);
}
