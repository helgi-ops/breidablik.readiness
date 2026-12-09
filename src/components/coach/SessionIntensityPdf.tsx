/**
 * "Per minute" for the post-training PDFs — the per-player intensity page and the page-1 fact, shared by the
 * Post-Training page PDF and the dashboard's post-training report so both print the same numbers as the card.
 * Columns: minutes, every main variable per minute, then the session's sharpest accel / decel. Shown, not judged.
 */
import { BrandPage, Provenance, Section, Table, type BrandPageProps, type Col } from "@/components/pdf/brand";
import type { LatestVsUsual } from "@/lib/micropulse/load/sessionIntensity";
import {
  INTENSITY_KEYS, INTENSITY_LABEL, INTENSITY_UNIT, PER_MIN_KEYS, PER_MIN_LABEL, fmtIntensity, fmtPerMin,
  type IntensityKey, type PerMinKey, type SessionIntensityBlock,
} from "@/lib/micropulse/load/sessionIntensity";

type Row = SessionIntensityBlock["median"];
type PCol = { label: string; get: (r: Row) => string | null };
const si = (k: IntensityKey): PCol => ({ label: INTENSITY_LABEL[k].en, get: (r) => (r[k] == null ? null : `${fmtIntensity(k, r[k] as number)}${INTENSITY_UNIT[k] && k !== "mPerMin" ? ` ${INTENSITY_UNIT[k]}` : ""}`) });
const pm = (k: PerMinKey): PCol => ({ label: PER_MIN_LABEL[k].en, get: (r) => (r.pm?.[k] == null ? null : fmtPerMin(k, r.pm[k])) });
const ORDER: PCol[] = [pm("minutes"), si("plPerMin"), si("mPerMin"), ...PER_MIN_KEYS.filter((k) => k !== "minutes").map(pm), ...INTENSITY_KEYS.filter((k) => k === "maxAccel" || k === "maxDecel").map(si)];

/** The page-1 fact: metres per minute (squad median) with load, high-speed and explosive per minute underneath. */
export function perMinuteFact(it: SessionIntensityBlock | null | undefined): { value: string; label: string; sub?: string; tone?: "cobalt" } | null {
  const md = it?.median;
  if (!md || md.mPerMin == null) return null;
  return {
    value: `${fmtIntensity("mPerMin", md.mPerMin)} m/min`,
    label: "Per minute (squad median)",
    sub: [
      md.plPerMin != null ? `load ${fmtIntensity("plPerMin", md.plPerMin)} / min` : null,
      md.pm?.hsr != null ? `high-speed ${fmtPerMin("hsr", md.pm.hsr)} m / min` : null,
      md.pm?.expl != null ? `explosive ${fmtPerMin("expl", md.pm.expl)} / min` : null,
      md.pm?.minutes != null ? `${md.pm.minutes} min session` : null,
    ].filter(Boolean).join(" · "),
  };
}

/** The per-player page; renders nothing without readings. */
export function SessionIntensityPdfPage({ intensity, pageProps }: { intensity: SessionIntensityBlock | null | undefined; pageProps: Omit<BrandPageProps, "children"> }) {
  if (!intensity?.players.length) return null;
  const cols = ORDER.filter((c) => intensity.players.some((p) => c.get(p) != null));
  return (
    <BrandPage {...pageProps}>
      <Section title="Per minute - each player, and the sharpest efforts" hint="Shown, not judged. Highest load per minute first." mt={0}>
        <Table
          cols={[{ label: "Player", flex: 1.5 }, ...cols.map((c): Col => ({ label: c.label, flex: 1, align: "right" }))]}
          rows={[["Squad median", ...cols.map((c) => c.get(intensity.median) ?? "-")], ...intensity.players.map((p) => [p.name, ...cols.map((c) => c.get(p) ?? "-")])]}
          size={7.5}
          dense
          rowTone={(i) => (i === 0 ? "neutral" : null)}
        />
        <Provenance>Per minute = the session total ÷ his minutes (minutes from Catapult: distance ÷ metres per minute), so a long and a short session compare fairly. High-speed = speed bands 5 + 6, sprint = band 6, accels / braking / turns = inertial counts, explosive = B2-3 as on the OpenField chart. Top accel/decel = the sharpest speed-up and braking of the session, m/s². Same reading as the post-training page, the Today drawer and Quadrant.</Provenance>
      </Section>
    </BrandPage>
  );
}

/** A player's last session per minute beside his usual (median of the 28 days before it) — the Today drawer's
 *  reading, in print. Two rows; columns without a reading drop out. */
export function PerMinuteVsUsual({ lu, size = 7 }: { lu: LatestVsUsual; size?: number }) {
  const rows: Array<{ label: string; r: Row }> = [{ label: `Last · ${lu.latest.date.slice(5)}`, r: lu.latest }];
  if (lu.usual) rows.push({ label: `Usual · ${lu.usualSessions} sess.`, r: lu.usual });
  const cols = ORDER.filter((c) => rows.some((x) => c.get(x.r) != null));
  return (
    <Table
      dense
      size={size}
      cols={[{ label: "", flex: 1.3 }, ...cols.map((c): Col => ({ label: c.label, flex: 1, align: "right" }))]}
      rows={rows.map((x) => [x.label, ...cols.map((c) => c.get(x.r) ?? "-")])}
    />
  );
}
