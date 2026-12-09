/**
 * loadVerdict — the explainability synthesis over Load Intelligence.
 *
 * PURE + deterministic. The BAND comes from ONE place: the load-spike engine (lib/micropulse/spike — this week vs
 * his own EWMA-28 base AND his own week-to-week swing; Williams 2017, Lolli 2019, Gabbett 2016, Impellizzeri 2020).
 * This file only translates that verdict into the Load Verdict card's words and tiles:
 *   spike → SPIKING · rising → BUILDING · low → UNDER · in line / not enough sessions → SUSTAINABLE.
 * The other signals (braking, HSR, high-intensity %, mechanical load, monotony, metabolic power) are TILES and named
 * context only — they never set the band (the old ≥2 SD / ACWR spike logic is retired; one threshold set, in spike/).
 * Rules decide the band; any AI layer only rephrases the sentence (CLAUDE.md: rules decide, AI explains).
 *
 * Spec: docs/load-intelligence-explainability.md (step 1); docs/tasks/spike-engine-consolidation-brief.md.
 *
 * Integrity guardrail: metabolic power (di Prampero) is weighted LOW and only named at z ≥ 1.5, flagged as
 * directional. Low signal coverage degrades confidence, never the band.
 */

import { spikeMetricLabel, type PlayerSpike, type SpikeBand } from "@/lib/micropulse/spike";

export type LoadVerdictBand = "SUSTAINABLE" | "BUILDING" | "SPIKING" | "UNDER";
type Lang = { EN: string; IS: string };

/** One already-computed signal output: its value and z vs the player's norm. */
export type Signal = { value: number | null; z: number | null };

export type LoadVerdictInput = {
  subject: { name: string };
  /** The load-spike engine's verdict for this player — the ONLY band source. */
  spike?: PlayerSpike | null;
  /** compositeLoad/externalLoad — high-intensity braking (McBurnie decel burden). */
  braking?: Signal | null;
  /** High-speed running. */
  hsr?: Signal | null;
  /** High-intensity distance %. */
  hid?: Signal | null;
  /** Mechanical Load Index (mechanicalLoad.ts). */
  mli?: Signal | null;
  /** Foster monotony / strain. */
  monotony?: { monotony: number | null; strain: number | null; rising: boolean } | null;
  /** di Prampero metabolic power — SECONDARY, low weight, flagged. */
  metabolic?: Signal | null;
};

export type LoadDriver = { signal: string; plain: Lang; z?: number; weight: number };
export type LoadComponent = { key: string; label: Lang; value: number | null; band: "LOW" | "NORMAL" | "ELEVATED" | "HIGH"; tooltip: Lang; /** For the spike tile: which signal is spiking ("braking" | "hsr" | "movement"). */ source?: string };
export type LoadVerdict = {
  band: LoadVerdictBand;
  sentence: Lang;
  drivers: LoadDriver[];
  confidence: { level: "high" | "moderate" | "low"; coverage: number; baselineDays: number };
  components: LoadComponent[];
};

// Tile thresholds (z vs his own recent sessions) — tiles only; the band is the spike engine's.
const HIGH_Z = 2.0;
const DRIVER_Z = 1.0;      // a signal is "elevated enough" to name as context
const METABOLIC_DRIVER_Z = 1.5; // higher bar — contested signal, don't over-name

const PLAIN: Record<string, Lang> = {
  braking: { EN: "high braking load", IS: "mikið hemlunarálag" },
  hsr: { EN: "high-speed running", IS: "háhraðahlaup" },
  hid: { EN: "high-intensity volume", IS: "háákefðar-magn" },
  mli: { EN: "mechanical load", IS: "vélrænt álag" },
  monotony: { EN: "training monotony", IS: "einhæfni álags" },
  metabolic: { EN: "metabolic-power estimate — directional only", IS: "efnaskiptaafl — aðeins vísbending" },
};
const WEIGHT: Record<string, number> = {
  player_load: 0.30, hsr: 0.25, sprint: 0.25, decel: 0.25, explosive: 0.20,
  braking: 0.15, mli: 0.12, monotony: 0.10, hid: 0.10, metabolic: 0.05,
};

const round1 = (n: number) => Math.round(n * 10) / 10;
const zOf = (s: Signal | null | undefined): number => (s && s.z != null && Number.isFinite(s.z) ? s.z : -Infinity);
const present = (s: Signal | null | undefined): boolean => !!s && (s.value != null || s.z != null);
const L = (x: { en: string; is: string }): Lang => ({ EN: x.en, IS: x.is });

const BAND_OF: Record<SpikeBand, LoadVerdictBand> = { spike: "SPIKING", rising: "BUILDING", low: "UNDER", in_line: "SUSTAINABLE", building: "SUSTAINABLE" };

function deriveBand(input: LoadVerdictInput): LoadVerdictBand {
  return input.spike ? BAND_OF[input.spike.band] : "SUSTAINABLE";
}

function buildDrivers(input: LoadVerdictInput): LoadDriver[] {
  const out: LoadDriver[] = [];
  const seen = new Set<string>();
  const add = (signal: string, plain: Lang, z?: number | null) => {
    if (seen.has(signal)) return;
    seen.add(signal);
    out.push({ signal, plain, ...(z != null && Number.isFinite(z) ? { z: round1(z) } : {}), weight: WEIGHT[signal] ?? 0.05 });
  };

  // 1) The spike engine's drivers (or its rising metrics) ARE the explanation of the band.
  const sp = input.spike;
  if (sp) {
    const named = sp.drivers.length ? sp.drivers : sp.band === "rising" ? sp.metrics.filter((m) => m.band === "rising").map((m) => m.metric) : [];
    for (const m of named) add(m, L(spikeMetricLabel(m)), sp.metrics.find((x) => x.metric === m)?.z ?? null);
  }

  // 2) Context: any other elevated signal (z ≥ 1.0; metabolic needs ≥ 1.5 — contested). Never changes the band.
  const elevated: Array<{ key: string; z: number }> = [];
  for (const [key, sig] of [["braking", input.braking], ["hsr", input.hsr], ["hid", input.hid], ["mli", input.mli], ["metabolic", input.metabolic]] as const) {
    const z = zOf(sig);
    const bar = key === "metabolic" ? METABOLIC_DRIVER_Z : DRIVER_Z;
    if (z >= bar && !(key === "hsr" && seen.has("hsr"))) elevated.push({ key, z });
  }
  if (input.monotony?.rising) add("monotony", PLAIN.monotony);
  elevated.sort((a, b) => b.z - a.z).forEach((e) => add(e.key, PLAIN[e.key] ?? { EN: e.key, IS: e.key }, e.z));
  return out;
}

function buildSentence(name: string, input: LoadVerdictInput): Lang {
  const sp = input.spike;
  if (!sp) return { EN: `${name}: no load data to compare with his usual weeks.`, IS: `${name}: engin álagsgögn til að bera saman við venjulegar vikur.` };
  return { EN: `${name} — ${sp.headline.en}`, IS: `${name} — ${sp.headline.is}` };
}

function tileBand(z: number | null): LoadComponent["band"] {
  if (z == null || !Number.isFinite(z)) return "NORMAL";
  if (z >= HIGH_Z) return "HIGH";
  if (z >= DRIVER_Z) return "ELEVATED";
  if (z <= -DRIVER_Z) return "LOW";
  return "NORMAL";
}

function buildComponents(input: LoadVerdictInput): LoadComponent[] {
  const tiles: LoadComponent[] = [];
  if (present(input.braking)) tiles.push({ key: "braking", label: { EN: "Braking load", IS: "Hemlunarálag" }, value: input.braking!.value, band: tileBand(input.braking!.z), tooltip: { EN: "High-intensity deceleration burden (McBurnie 2022) vs the player's own norm.", IS: "Háákefðar-hemlunarálag (McBurnie 2022) m.v. eigin venju leikmannsins." } });
  if (present(input.hid)) tiles.push({ key: "hid", label: { EN: "High-intensity %", IS: "Háákefðar-%" }, value: input.hid!.value, band: tileBand(input.hid!.z), tooltip: { EN: "Share of distance covered at high speed.", IS: "Hlutfall vegalengdar á háum hraða." } });
  if (input.monotony) tiles.push({ key: "monotony", label: { EN: "Monotony", IS: "Einhæfni" }, value: input.monotony.monotony, band: input.monotony.rising ? "ELEVATED" : "NORMAL", tooltip: { EN: "Foster training monotony — day-to-day sameness of load; high monotony raises strain.", IS: "Foster einhæfni — hversu eins álagið er dag frá degi; mikil einhæfni eykur strain." } });
  // The spike tile is the spike engine's lead metric: "Spike · high-speed running 2.1× his usual".
  const sp = input.spike;
  const lead = sp && sp.band !== "building"
    ? sp.metrics.find((m) => m.metric === sp.drivers[0]) ?? [...sp.metrics].filter((m) => m.ratio != null).sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0))[0]
    : undefined;
  const leadLbl = lead ? spikeMetricLabel(lead.metric) : null;
  const isSpike = sp?.band === "spike";
  tiles.push({
    key: "spike",
    label: isSpike && leadLbl ? { EN: `Spike · ${leadLbl.en}`, IS: `Stökk · ${leadLbl.is}` } : { EN: "Spike", IS: "Stökk" },
    value: lead?.ratio ?? null,
    band: isSpike ? "HIGH" : sp?.band === "rising" ? "ELEVATED" : sp?.band === "low" ? "LOW" : "NORMAL",
    source: lead?.metric,
    tooltip: {
      EN: "This week vs his own usual (EWMA-28) — a spike only when the jump is ≥ 1.5× AND beyond his own week-to-week swing (Gabbett 2016; Williams 2017; Impellizzeri 2020).",
      IS: "Þessi vika vs hans venjulega (EWMA-28) — stökk aðeins þegar hækkunin er ≥ 1,5× OG umfram hans eigin vikusveiflu (Gabbett 2016; Williams 2017; Impellizzeri 2020).",
    },
  });
  return tiles;
}

function computeConfidence(input: LoadVerdictInput): LoadVerdict["confidence"] {
  // Coverage over the six tile signals (lower Catapult tiers expose fewer); level = the spike engine's own
  // (session days in 28, weeks of history, share of estimated days).
  const componentSignals = [input.braking, input.hsr, input.hid, input.mli, input.metabolic];
  let n = componentSignals.filter(present).length;
  if (input.monotony && (input.monotony.monotony != null || input.monotony.strain != null)) n += 1;
  const coverage = Math.round((n / 6) * 100) / 100;
  const sp = input.spike;
  const level: "high" | "moderate" | "low" = !sp || sp.band === "building" ? "low" : sp.confidence === "medium" ? "moderate" : sp.confidence;
  return { level, coverage, baselineDays: sp?.sessionDays28 ?? 0 };
}

/** Synthesize one load verdict (player or team) from already-computed signals. */
export function computeLoadVerdict(input: LoadVerdictInput): LoadVerdict {
  const band = deriveBand(input);
  const drivers = buildDrivers(input);
  return {
    band,
    sentence: buildSentence(input.subject.name, input),
    drivers,
    confidence: computeConfidence(input),
    components: buildComponents(input),
  };
}
