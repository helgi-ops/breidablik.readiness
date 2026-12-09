import { AsyncLocalStorage } from "node:async_hooks";
import "server-only";

import type { CatapultActivity, CatapultAthlete } from "./types";

// These are the exact display-name strings that Catapult Stats API v6 recognises.
// DO NOT add snake_case or gen2_ variants — those cause "The given data was invalid" errors.

// Metabolic power display-name parameters for Catapult Stats API v6.
// These must be added to Reporting_Parameters in OpenField for the org.
// Using display names (not snake_case) — same pattern as IMA parameters.
export const CATAPULT_METABOLIC_PARAMETERS = [
  // Exact display names confirmed in OpenField Timeline (27 Mar 2026)
  "Peak Meta Power",              // peak metabolic power (W/kg)
  "Peak Metabolic Power",
  "Max Metabolic Power",
  "High Metabolic Load Dist (m)", // HMLD — exact UI name including unit suffix
  "High Metabolic Load Distance (m)",
  "Meta Energy (KJ/kg)",          // metabolic energy — KJ/kg (confirmed from Reporting_Parameters)
  "Meta Energy (Cal/kg)",
  // Fallback variants without unit suffixes (API may strip them)
  "High Metabolic Load Dist",
  "High Metabolic Load Distance",
  "Meta Energy",
  "Metabolic Energy",
  "Energy Expenditure",
  // Other possible names depending on Catapult version
  "Metabolic Power Avg",
  "Avg Metabolic Power",
  "Average Metabolic Power",
  "Metabolic Power Max",
  "Time In High Metabolic Zone",
  "Time In HML Zone",
  "High Metabolic Load Duration",
  "Time Above HML Threshold",
];

export const CATAPULT_IMA_PARAMETERS = [
  "IMA Accel High",
  "IMA Accel Medium",
  "IMA Accel Low",
  "IMA Decel High",
  "IMA Decel Medium",
  "IMA Decel Low",
  "IMA CoD Left High",
  "IMA CoD Left Medium",
  "IMA CoD Left Low",
  "IMA CoD Right High",
  "IMA CoD Right Medium",
  "IMA CoD Right Low",
  "IMA Impacts Band 1 Count",
  "IMA Impacts Band 2 Count",
  "IMA Impacts Band 3 Count",
  "IMA Impacts Band 4 Count",
  "IMA Impacts Band 5 Count",
  "IMA Impacts Band 6 Count",
  "IMA Impacts Band 7 Count",
  "IMA Impacts Band 8 Count",
];

// IMA O'Clock directional grid — 12 clock directions × 3 intensities (36 params).
// Display names exactly as shown in OpenField (settings/parameters), e.g.
// "IMA 1 O'Clock High". Requested in a SEPARATE fire-and-forget batch so an
// unrecognised name can't poison the core IMA request. Powers the directional
// movement-signature (Unfamiliar Load).
export const CATAPULT_IMA_CLOCK_PARAMETERS: string[] = Array.from({ length: 12 }, (_, i) => i + 1).flatMap(
  (n) => [`IMA ${n} O'Clock High`, `IMA ${n} O'Clock Medium`, `IMA ${n} O'Clock Low`],
);

const CATAPULT_BASE_PARAMETERS = [
  "total_distance",
  "velocity_band5_total_distance",
  "velocity_band6_total_distance",
  "hir_dist",
  "max_vel",
  "gen2_acceleration_band7plus_total_effort_count",
  "gen2_acceleration_band6plus_average_effort_count",
  "gen2_acceleration_band2plus_total_effort_count",
  "gen2_acceleration_band3plus_average_effort_count",
  "total_player_load",
  "player_load_per_minute",
];

// RAW IMA parameters (snake_case) for the PER-PERIOD query. The display-name IMA
// params ("IMA Accel High" …) return 0 for this org and, critically, the org's
// default Reporting_Parameters group is NOT expanded per-period (requested_only
// only widens at the athlete/session level). So to get real IMA on each drill we
// must request the raw IMU band-count fields BY NAME — the same fields the daily
// normalizer reads (ima_band{1-3}_{accel,decel,left,right}_count, jumps). These
// are accepted as snake_case parameters exactly like the gen2_* base params, and
// they DO compute per-period. Pro / Vector Pro only — 0/absent on Core.
export const CATAPULT_PERIOD_IMA_RAW_PARAMETERS = [
  "ima_band1_accel_count", "ima_band2_accel_count", "ima_band3_accel_count",
  "ima_band1_decel_count", "ima_band2_decel_count", "ima_band3_decel_count",
  "ima_band1_left_count", "ima_band2_left_count", "ima_band3_left_count",
  "ima_band1_right_count", "ima_band2_right_count", "ima_band3_right_count",
  "ima_band1_jump_count", "ima_band2_jump_count", "ima_band3_jump_count",
  "ima_band4_jump_count", "ima_band5_jump_count", "ima_band6_jump_count",
  "ima_band7_jump_count", "ima_band8_jump_count",
];

// RAW IMA Free Running counts per band for the PER-PERIOD query: the run count and the strides in each
// band (V2 keys, the ones the daily path reads). Verified live on HK, Nov 2026: both come back per period,
// indoors too; per-band distance and time read 0 per period (session level only), so they aren't asked.
// Long runs per drill = the bands at or above 18 s under the athlete's own edges (drillActuals.applyLongRuns).
export const CATAPULT_PERIOD_FR_RAW_PARAMETERS = Array.from({ length: 8 }, (_, i) => i + 1).flatMap((b) => [
  `ima_v2_free_run_band${b}_event_count`,
  `ima_v2_free_run_band${b}_total_strides`,
]);

// Heart rate per PERIOD (drill / set). Like the IMA raw counts, the default group isn't expanded per period,
// so these are requested by name. Verified live 2026-12-02 on a Breiðablik session: avg/max/% per athlete per
// period, and the 8 band durations sum to the period length. Only belted athletes carry a value.
export const CATAPULT_PERIOD_HR_RAW_PARAMETERS = [
  "mean_heart_rate", "max_heart_rate", "percentage_avg_heart_rate", "percentage_max_heart_rate",
  ...Array.from({ length: 8 }, (_, i) => `heart_rate_band${i + 1}_total_duration`),
];

// Catapult "Explosive Efforts" (a count) for the per-period query — asked by name like the raw IMA counts.
export const CATAPULT_PERIOD_EXPLOSIVE_PARAMETERS = ["explosive_efforts"];

// The daily Explosive Efforts split (checked on Breiðablik 9 Dec 2026, matches OpenField's chart to the effort):
// `explosive_efforts` alone is band 3 only (= explosive_efforts_(b3)); B2, B2+B3 and B2-B3 per minute are separate
// parameters. Asked in one batch; an org without them simply gets nothing back.
export const CATAPULT_EXPLOSIVE_BAND_PARAMETERS = [
  "explosive_efforts_(b2)",
  "explosive_efforts_(b2-b3)",
  "explosive_efforts_(b2-b3_per_minute)",
];

// RAW metabolic (FMP) distance for the per-period query — the display-name
// metabolic params also return 0 here, but the raw fmp_* HMLD field computes
// per-period. Kept short: only the high-metabolic-load-distance the drill card shows.
export const CATAPULT_PERIOD_METABOLIC_RAW_PARAMETERS = [
  "fmp_dynamic_high_total_distance",
];

// Football Movement Profile per PERIOD (2026-12-08): the six movement-type durations, raw snake_case like the IMA
// counts (the display-name FMP params are not expanded per period). fmp_dynamic_high_duration is confirmed in the
// athlete-level response; the others follow the same pattern. If Catapult rejects any name, the request falls
// through to the confirmed-only set, then to exactly the earlier sets (no FMP), so nothing else is lost.
export const CATAPULT_PERIOD_FMP_RAW_PARAMETERS = [
  "fmp_very_low_duration", "fmp_low_duration", "fmp_running_medium_duration",
  "fmp_running_high_duration", "fmp_dynamic_medium_duration", "fmp_dynamic_high_duration",
];
export const CATAPULT_PERIOD_FMP_CONFIRMED_PARAMETERS = ["fmp_dynamic_high_duration"];

// Sprint Count parameters — exact display names from Breiðablik OpenField
// Reporting_Parameters (confirmed 25 Apr 2026 from settings/parameters page).
// Used for MicroPulse's Decel:Sprint coupling (built on McBurnie 2022).
export const CATAPULT_SPRINT_COUNT_PARAMETERS = [
  // PRIMARY — exact display names from OpenField Reporting_Parameters
  "Sprint Efforts",            // → velocity_band6_total_efforts_gen2 (sprint count)
  "HS Efforts",                // → velocity_band5_total_efforts_gen2 (high-speed count)
  "Sprint Dist Per Min",       // optional — sprint distance per minute
  "HS Distance",               // optional — high-speed distance
  "HS Dist Per Min",           // optional — high-speed distance per minute
  // Legacy display-name guesses (kept as fallback for orgs with different naming)
  "Velocity B6+ Total # Efforts (Gen 2)",
  "Velocity B5+ Total # Efforts (Gen 2)",
];

// McBurnie 2022 high-intensity decel parameter — must be enabled in OpenField
// Reporting_Parameters before data populates. Once present, McBurnie SQL
// functions prefer this over the combined b2-3 metric because b2 (moderate
// 2-3 m/s²) is biomechanical noise — only band 3 events (>3 m/s²) match the
// eccentric loading demand of sprint braking.
//
// PRIMARY display name "Deceleration B3 Efforts (Gen 2)" confirmed in
// Breiðablik's OpenField Reporting_Parameters page (28 Apr 2026).
// Note Catapult uses "B3" (not "B3+") because there is no higher decel band —
// band 3 IS the highest-intensity bucket (>3 m/s²) in their 3-band scheme.
//
// Coach instructions:
//   OpenField → Settings → Reporting Parameters →
//   add "Deceleration B3 Efforts (Gen 2)" → Update Parameter Group →
//   wait for next sync (or trigger /api/integrations/catapult/daily-sync).
export const CATAPULT_DECEL_B3_PLUS_PARAMETERS = [
  // PRIMARY — exact display name from OpenField (28 Apr 2026)
  "Deceleration B3 Efforts (Gen 2)",
  // Alternate phrasings other orgs may have set up
  "Decel B3 Efforts (Gen 2)",
  "Decel B3 Total # Efforts (Gen 2)",
  "Deceleration B3 Total # Efforts (Gen 2)",
  // Legacy "+" variants kept as last-ditch fallback for orgs using the
  // band3plus convention that mirrors accel naming
  "Decel B3+ Total # Efforts (Gen 2)",
  "Deceleration B3+ Total # Efforts (Gen 2)",
];

// IMA Free Running parameters — 8 bands, IMU-only (works indoor).
//
// WHAT THE BANDS ARE (confirmed by the fr=1 probe, 24 Oct 2026, 15 athletes): the bands
// are BOUT-DURATION bands — how many seconds a continuous free-running bout lasted —
// NOT speed or cadence bands. Breidablik's OpenField thresholds 0–8–12–15–18–21–24–27–100
// are seconds. Evidence: total duration ÷ event count per band = 3.8, 10.1, 13.5, 16.6,
// 19.6, 22.1, 25.9, 30.0 s — each inside its band's bounds — while mean speed (~12–13
// km/h) and stride rate (~87–93 /min) are flat from band 4 to 8, and band 8 distance
// (567 m) dwarfs GPS sprint distance (50 m) for the same athlete. So band 5–8 = "long
// continuous runs (≥18 s)", not sprints. See freeRunningBands.ts.
//
// Catapult serves these from the V2 algorithm (ima_v2_free_run_* and imafreerunning_*);
// every ima_v1_free_run_* key is 0 for our org. "Average Stride Rate 1.0" (V1) is NOT a
// valid parameter name for this org (all 8 rejected by the probe) and was removed.
export const CATAPULT_FREE_RUNNING_PARAMETERS = [
  "IMA Free Running Band 1 Stride Count",
  "IMA Free Running Band 1 Average Stride Rate",
  "IMA Free Running Band 1 Total Player Load",
  "IMA Free Running Band 2 Stride Count",
  "IMA Free Running Band 2 Average Stride Rate",
  "IMA Free Running Band 2 Total Player Load",
  "IMA Free Running Band 3 Stride Count",
  "IMA Free Running Band 3 Average Stride Rate",
  "IMA Free Running Band 3 Total Player Load",
  "IMA Free Running Band 4 Stride Count",
  "IMA Free Running Band 4 Average Stride Rate",
  "IMA Free Running Band 4 Total Player Load",
  "IMA Free Running Band 5 Stride Count",
  "IMA Free Running Band 5 Average Stride Rate",
  "IMA Free Running Band 5 Total Player Load",
  "IMA Free Running Band 6 Stride Count",
  "IMA Free Running Band 6 Average Stride Rate",
  "IMA Free Running Band 6 Total Player Load",
  "IMA Free Running Band 7 Stride Count",
  "IMA Free Running Band 7 Average Stride Rate",
  "IMA Free Running Band 7 Total Player Load",
  "IMA Free Running Band 8 Stride Count",
  "IMA Free Running Band 8 Average Stride Rate",
  "IMA Free Running Band 8 Total Player Load",

  // Per-band DISTANCE (metres run in efforts of that duration band) — bands 5–8 only,
  // the high-cadence / sprint-stride end, which is all the schema stores
  // (ima_fr_band5..8_total_distance + the 5–8 rollup).
  //
  // These were NEVER requested. Six features read ima_fr_band58_total_distance —
  // loadPlan, estimatePod, playerGameReport, progressiveOverload, strideIntelligence
  // and the IMA Free Running Distance card — and the sync never wrote it. The only
  // data that ever existed came from a one-off CSV import for one team in May, which
  // is why that card has read "No data for this day" for every team since 29 May.
  //
  // Name confirmed against OpenField Settings → Parameters (12 Jul 2026). Safe to
  // add: the fetch tries the batch first and falls back to per-parameter probing, so
  // a team whose org lacks these simply skips them — it cannot break the other bands.
  "IMA Free Running Band 5 Total Distance",
  "IMA Free Running Band 6 Total Distance",
  "IMA Free Running Band 7 Total Distance",
  "IMA Free Running Band 8 Total Distance",

  // Per-band TIME, EVENT COUNT and bands 1–4 DISTANCE (added Nov 2026).
  // Purpose: verify what the bands actually are. Total Distance ÷ Total Duration gives
  // the real mean speed in each band, so we can confirm whether the OpenField band
  // thresholds (0–8–12–15–18–21–24–27 for Breidablik) are km/h speed bands (they are
  // not — Catapult confirmed Nov 2026: effort-duration bands in seconds). All are in the org's
  // Reporting_Parameters; the batch falls back to
  // per-parameter probing, so an org without them simply skips them.
  "IMA Free Running Band 1 Total Duration",
  "IMA Free Running Band 2 Total Duration",
  "IMA Free Running Band 3 Total Duration",
  "IMA Free Running Band 4 Total Duration",
  "IMA Free Running Band 5 Total Duration",
  "IMA Free Running Band 6 Total Duration",
  "IMA Free Running Band 7 Total Duration",
  "IMA Free Running Band 8 Total Duration",
  "IMA Free Running Band 1 Event Count",
  "IMA Free Running Band 2 Event Count",
  "IMA Free Running Band 3 Event Count",
  "IMA Free Running Band 4 Event Count",
  "IMA Free Running Band 5 Event Count",
  "IMA Free Running Band 6 Event Count",
  "IMA Free Running Band 7 Event Count",
  "IMA Free Running Band 8 Event Count",
  "IMA Free Running Band 1 Total Distance",
  "IMA Free Running Band 2 Total Distance",
  "IMA Free Running Band 3 Total Distance",
  "IMA Free Running Band 4 Total Distance",
];

// Football Movement Profile (FMP) — inertial sensor based, works indoors.
// Catapult's 6 movement categories:
//   Very Low, Low, Running Medium, Running High, Dynamic Medium, Dynamic High
// Exact display names confirmed from OpenField Settings > Parameters (8 Apr 2026).
export const CATAPULT_FMP_PARAMETERS = [
  // Duration parameters (seconds) — exact names from OpenField
  "FMP Very Low Duration",
  "FMP Low Duration",
  "FMP Running Medium Duration",
  "FMP Running High Duration",
  "FMP Dynamic Medium Duration",
  "FMP Dynamic High Duration",
  "FMP Total Dynamic Duration",
  "FMP Total Running Duration",
  // Percentage variants (exact from OpenField)
  "FMP Very Low Duration %",
  "FMP Low Duration %",
  "FMP Running Medium Duration %",
  "FMP Running High Duration %",
  "FMP Dynamic Medium Duration %",
  "FMP Dynamic High Duration %",
  "FMP Total Dynamic Duration %",
  "FMP Total Running Duration %",
  // Session averages (may be returned by some orgs)
  "FMP Very Low Duration Average (Session)",
  "FMP Low Duration Average (Session)",
  "FMP Running Medium Duration Average (Session)",
  "FMP Running High Duration Average (Session)",
  "FMP Dynamic Medium Duration Average (Session)",
  "FMP Dynamic High Duration Average (Session)",
  "FMP Total Dynamic Duration Average (Session)",
  "FMP Total Running Duration Average (Session)",
];

// Mechanical / repeated-effort parameters added to the org's Reporting_Parameters
// on 24 Aug 2026 (RHIE + Running Symmetry family + Footstrikes). These are the
// robustness (#5) mechanical-stress inputs and the movement-signature repetition
// axis (peakMovementSignature). normalize.ts already maps these display names to
// columns (rhie_*, running_*, footstrikes) — but nothing REQUESTED them from the
// stats API, so they never arrived. Requested per-param with requested_only:true
// exactly like the sprint/decel groups: an unknown/absent name silently no-ops,
// so listing generous name variants is safe. Confirm which return non-zero for
// the org via the debug-fields probe route before trusting them.
export const CATAPULT_RUNNING_MECHANICAL_PARAMETERS = [
  // RHIE — Repeated High-Intensity Efforts
  "RHIE Total Bouts",
  "RHIE Efforts Per Bout (Mean)",
  "RHIE Efforts Per Bout (Max)",
  "RHIE Efforts Per Bout (Min)",
  "RHIE Effort Duration (Mean)",
  "RHIE Effort Recovery (Mean)",
  "RHIE Bout Recovery (Mean)",
  // Running Symmetry family (left/right mechanical stress) + volume
  "Running Symmetry",
  "Running Deviation",
  "Running Imbalance",
  "Running Series Count",
  "Footstrikes",
];

export type CatapultConfig = {
  baseUrl: string;
  apiKey: string;
  orgId: string;
  teamId?: string; // MicroPulse team_id (for logging/context)
};

type JsonObject = Record<string, unknown>;

const DEFAULT_BASE_URL = "https://backend-eu.openfield.catapultsports.com";

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing env: ${name}`);
  return value;
}

/**
 * Legacy: read Catapult credentials from environment variables.
 * `teamId` (CATAPULT_TEAM_ID) is REQUIRED for the env path to auto-match
 * athletes — without it the sync can only record athletes as unmatched, because
 * matching against every club's roster is what caused a cross-team mismatch.
 * Set CATAPULT_TEAM_ID to the team that owns this Catapult org (Breiðablik).
 */
export function getConfigFromEnv(): CatapultConfig {
  return {
    baseUrl: (process.env.CATAPULT_API_BASE?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, ""),
    apiKey: requiredEnv("CATAPULT_API_KEY"),
    orgId: requiredEnv("CATAPULT_ORG_ID"),
    teamId: process.env.CATAPULT_TEAM_ID?.trim() || undefined,
  };
}

/**
 * Read Catapult credentials for a specific team from team_settings.
 * Falls back to env vars if no DB credentials found.
 */
export async function getConfigForTeam(teamId: string): Promise<CatapultConfig | null> {
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const sb = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } }
    );
    const { data } = await sb
      .from("team_settings")
      .select("catapult_api_key, catapult_org_id, catapult_api_base")
      .eq("team_id", teamId)
      .maybeSingle();
    const row = data as { catapult_api_key?: string | null; catapult_org_id?: string | null; catapult_api_base?: string | null } | null;
    if (row?.catapult_api_key && row?.catapult_org_id) {
      return {
        baseUrl: (row.catapult_api_base?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, ""),
        apiKey: row.catapult_api_key.trim(),
        orgId: row.catapult_org_id.trim(),
        teamId,
      };
    }
  } catch {
    // DB unavailable — fall through
  }
  return null;
}

/**
 * Fetch all teams that have Catapult credentials configured in team_settings.
 */
export async function getTeamsWithCatapultCredentials(): Promise<CatapultConfig[]> {
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const sb = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } }
    );
    const { data } = await sb
      .from("team_settings")
      .select("team_id, catapult_api_key, catapult_org_id, catapult_api_base")
      .not("catapult_api_key", "is", null)
      .not("catapult_org_id", "is", null);
    if (!data) return [];
    return (data as Array<{ team_id: string; catapult_api_key: string; catapult_org_id: string; catapult_api_base?: string | null }>)
      .filter(r => r.catapult_api_key && r.catapult_org_id)
      .map(r => ({
        baseUrl: (r.catapult_api_base?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, ""),
        apiKey: r.catapult_api_key.trim(),
        orgId: r.catapult_org_id.trim(),
        teamId: r.team_id,
      }));
  } catch {
    return [];
  }
}

// ── Module-level config override for multi-team sync ──────────────
// Set before calling fetch functions to route requests to the right org.
// Kept per request, not in a module variable: overlapping requests must never use another team's Catapult key.
const activeConfig = new AsyncLocalStorage<CatapultConfig | null>();

/** Set the active Catapult config for subsequent API calls. Pass null to reset to env vars. */
export function setActiveCatapultConfig(config: CatapultConfig | null): void {
  activeConfig.enterWith(config);
}

function getConfig(): CatapultConfig {
  return activeConfig.getStore() ?? getConfigFromEnv();
}

function asRecord(value: unknown): JsonObject | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonObject) : null;
}

function asArray<T = unknown>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toDateKey(value: unknown): string | null {
  const direct = asString(value);
  if (direct) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(direct)) return direct;
    const fromIso = new Date(direct);
    if (!Number.isNaN(fromIso.getTime())) return fromIso.toISOString().slice(0, 10);
  }

  const epochSeconds = asNumber(value);
  if (epochSeconds != null) {
    const millis = epochSeconds > 1e12 ? epochSeconds : epochSeconds * 1000;
    const fromEpoch = new Date(millis);
    if (!Number.isNaN(fromEpoch.getTime())) return fromEpoch.toISOString().slice(0, 10);
  }

  return null;
}

function resolveList(payload: unknown, keys: string[]): unknown[] {
  if (Array.isArray(payload)) return payload;
  const record = asRecord(payload);
  if (!record) return [];
  for (const key of keys) {
    const candidate = record[key];
    if (Array.isArray(candidate)) return candidate;
  }
  return [];
}

function resolveNextPage(payload: unknown): string | null {
  const record = asRecord(payload);
  if (!record) return null;
  const direct = asString(record.next);
  if (direct) return direct;
  const pagination = asRecord(record.pagination);
  if (pagination) {
    return asString(pagination.next) ?? asString(pagination.next_cursor) ?? null;
  }
  const meta = asRecord(record.meta);
  if (meta) return asString(meta.next) ?? asString(meta.next_cursor) ?? null;
  const links = asRecord(record.links);
  if (links) return asString(links.next) ?? null;
  return null;
}

async function catapultFetch(path: string, query?: Record<string, string | number | null | undefined>): Promise<unknown> {
  const config = getConfig();
  const url = new URL(path.startsWith("http") ? path : `${config.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
  url.searchParams.set("org_id", config.orgId);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value == null) continue;
    url.searchParams.set(key, String(value));
  }

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${config.apiKey}`,
        "x-api-key": config.apiKey,
        "x-org-id": config.orgId,
      },
      cache: "no-store",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown fetch failure";
    throw new Error(`Catapult network request failed for ${url.origin}: ${message}`);
  }

  if (response.status === 429) {
    const retryAfter = response.headers.get("retry-after");
    throw new Error(`Catapult rate limit reached${retryAfter ? ` (retry after ${retryAfter}s)` : ""}`);
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      asString(asRecord(payload)?.message) ??
      asString(asRecord(payload)?.error) ??
      `Catapult API request failed (${response.status})`;
    throw new Error(message);
  }

  return payload;
}

async function catapultPost(path: string, body: Record<string, unknown>): Promise<unknown> {
  const config = getConfig();
  const url = new URL(path.startsWith("http") ? path : `${config.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
  url.searchParams.set("org_id", config.orgId);

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
        "x-api-key": config.apiKey,
        "x-org-id": config.orgId,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown fetch failure";
    throw new Error(`Catapult network request failed for ${url.origin}: ${message}`);
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      asString(asRecord(payload)?.message) ??
      asString(asRecord(payload)?.error) ??
      asString(asRecord(asRecord(payload)?.errors)?.message) ??
      `Catapult API request failed (${response.status})`;
    throw new Error(message);
  }

  return payload;
}

function isPlainJsonObject(value: unknown): value is JsonObject {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

function mergeStatsRow(base: JsonObject, extra: JsonObject): JsonObject {
  const merged: JsonObject = { ...base };

  for (const [key, extraValue] of Object.entries(extra)) {
    const baseValue = merged[key];

    if (Array.isArray(baseValue) && Array.isArray(extraValue)) {
      merged[key] = extraValue.length ? extraValue : baseValue;
      continue;
    }

    if (isPlainJsonObject(baseValue) && isPlainJsonObject(extraValue)) {
      merged[key] = mergeStatsRow(baseValue, extraValue);
      continue;
    }

    merged[key] = extraValue ?? baseValue;
  }

  return merged;
}

function normalizedToken(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  return normalized || null;
}

function extractStatsRows(payload: unknown): JsonObject[] {
  if (Array.isArray(payload)) {
    // If items look like direct athlete rows (have athlete_id / athleteId / player_id at the
    // top level), return them directly instead of recursing into sub-paths.
    const records = payload.map((item) => asRecord(item)).filter((r): r is JsonObject => r != null);
    if (
      records.length > 0 &&
      records.some((r) => asString(r.athlete_id) || asString(r.athleteId) || asString(r.player_id))
    ) {
      return records;
    }
    return payload.flatMap((item) => extractStatsRows(item));
  }

  const record = asRecord(payload);
  if (!record) return [];

  if (Array.isArray(record.stats)) {
    return record.stats.map((row) => asRecord(row)).filter((row): row is JsonObject => row != null);
  }

  const statsRecord = asRecord(record.stats);
  if (statsRecord?.athletes && Array.isArray(statsRecord.athletes)) {
    return statsRecord.athletes
      .map((row) => asRecord(row))
      .filter((row): row is JsonObject => row != null);
  }

  const athletesRecord = asRecord(statsRecord?.athletes);
  if (athletesRecord?.data && Array.isArray(athletesRecord.data)) {
    return athletesRecord.data
      .map((row) => asRecord(row))
      .filter((row): row is JsonObject => row != null);
  }

  if (Array.isArray(record.data)) {
    return record.data.map((row) => asRecord(row)).filter((row): row is JsonObject => row != null);
  }

  const dataRecord = asRecord(record.data);
  if (dataRecord?.results && Array.isArray(dataRecord.results)) {
    return dataRecord.results
      .map((row) => asRecord(row))
      .filter((row): row is JsonObject => row != null);
  }

  const resultsRecord = asRecord(dataRecord?.results);
  if (resultsRecord?.items && Array.isArray(resultsRecord.items)) {
    return resultsRecord.items
      .map((row) => asRecord(row))
      .filter((row): row is JsonObject => row != null);
  }

  if (Array.isArray(record.results)) {
    return record.results
      .map((row) => asRecord(row))
      .filter((row): row is JsonObject => row != null);
  }

  const topResultsRecord = asRecord(record.results);
  if (topResultsRecord?.items && Array.isArray(topResultsRecord.items)) {
    return topResultsRecord.items
      .map((row) => asRecord(row))
      .filter((row): row is JsonObject => row != null);
  }

  return [];
}

function athleteNameKeyForStatsRow(row: JsonObject): string | null {
  const athlete = asRecord(row.athlete);
  const first =
    asString(row.first_name) ??
    asString(row.firstName) ??
    asString(athlete?.first_name) ??
    asString(athlete?.firstName);
  const last =
    asString(row.last_name) ??
    asString(row.lastName) ??
    asString(athlete?.last_name) ??
    asString(athlete?.lastName);
  const full =
    asString(row.full_name) ??
    asString(row.fullName) ??
    asString(row.athlete_name) ??
    asString(row.athleteName) ??
    asString(athlete?.full_name) ??
    asString(athlete?.fullName) ??
    asString(athlete?.name);
  const email = asString(row.email) ?? asString(athlete?.email);

  const fullKey = normalizedToken(full);
  if (fullKey) return `name:${fullKey}`;

  const combined = normalizedToken([first, last].filter(Boolean).join(" "));
  if (combined) return `name:${combined}`;

  const emailKey = normalizedToken(email);
  return emailKey ? `email:${emailKey}` : null;
}

function athleteKeyForStatsRow(row: JsonObject): string | null {
  return (
    asString(row.athlete_id) ??
    asString(row.athleteId) ??
    asString(row.player_id) ??
    asString(row.playerId) ??
    asString(row.id) ??
    asString(asRecord(row.athlete)?.id) ??
    athleteNameKeyForStatsRow(row)
  );
}

function replaceStatsRowsAtKnownPath(payload: unknown, rows: JsonObject[]): unknown {
  const record = asRecord(payload);
  if (!record) return rows;

  if (Array.isArray(record.stats)) {
    return { ...record, stats: rows };
  }

  const statsRecord = asRecord(record.stats);
  if (statsRecord && Array.isArray(statsRecord.athletes)) {
    return { ...record, stats: { ...statsRecord, athletes: rows } };
  }

  if (statsRecord) {
    const athletesRecord = asRecord(statsRecord.athletes);
    if (athletesRecord && Array.isArray(athletesRecord.data)) {
      return {
        ...record,
        stats: { ...statsRecord, athletes: { ...athletesRecord, data: rows } },
      };
    }
  }

  if (Array.isArray(record.athletes)) {
    return { ...record, athletes: rows };
  }

  if (Array.isArray(record.data)) {
    return { ...record, data: rows };
  }

  const dataRecord = asRecord(record.data);
  if (dataRecord && Array.isArray(dataRecord.results)) {
    return { ...record, data: { ...dataRecord, results: rows } };
  }

  if (dataRecord) {
    const resultsRecord = asRecord(dataRecord.results);
    if (resultsRecord && Array.isArray(resultsRecord.items)) {
      return {
        ...record,
        data: { ...dataRecord, results: { ...resultsRecord, items: rows } },
      };
    }
  }

  if (Array.isArray(record.results)) {
    return { ...record, results: rows };
  }

  const resultsRecord = asRecord(record.results);
  if (resultsRecord && Array.isArray(resultsRecord.items)) {
    return { ...record, results: { ...resultsRecord, items: rows } };
  }

  if (Array.isArray(record.items)) {
    return { ...record, items: rows };
  }

  return { ...record, data: rows };
}

function mergeStatsPayloads(basePayload: unknown, extraPayload: unknown): unknown {
  const baseRows = extractStatsRows(basePayload);
  const extraRows = extractStatsRows(extraPayload);
  if (!baseRows.length || !extraRows.length) {
    return basePayload;
  }

  const mergedRows = baseRows.map((row) => ({ ...row }));
  const keyedBaseIndexes = new Map<string, number>();

  for (const [index, row] of mergedRows.entries()) {
    const key = athleteKeyForStatsRow(row);
    if (!key) continue;
    keyedBaseIndexes.set(key, index);
  }

  for (const [index, row] of extraRows.entries()) {
    const key = athleteKeyForStatsRow(row);
    const targetIndex =
      (key ? keyedBaseIndexes.get(key) : undefined) ??
      (index < mergedRows.length ? index : undefined);

    if (targetIndex == null) continue;
    mergedRows[targetIndex] = mergeStatsRow(mergedRows[targetIndex], row);
  }

  return replaceStatsRowsAtKnownPath(basePayload, mergedRows);
}

async function fetchPaginated(path: string, listKeys: string[], query?: Record<string, string | number | null | undefined>): Promise<unknown[]> {
  const items: unknown[] = [];
  let nextPath: string | null = path;
  let nextQuery = query ?? {};

  while (nextPath) {
    const payload = await catapultFetch(nextPath, nextQuery);
    items.push(...resolveList(payload, listKeys));
    const next = resolveNextPage(payload);
    if (!next) break;
    nextPath = next;
    nextQuery = {};
  }

  return items;
}

export async function fetchCatapultAthletes(): Promise<CatapultAthlete[]> {
  const rows = await fetchPaginated("/api/v6/athletes", ["athletes", "data", "results", "items"]);
  const athletes: CatapultAthlete[] = [];
  for (const row of rows) {
    const record = asRecord(row);
    if (!record) continue;
    const id = asString(record.id) ?? asString(record.athlete_id);
    if (!id) continue;
    athletes.push({
      id,
      firstName: asString(record.first_name) ?? asString(record.firstName) ?? "",
      lastName: asString(record.last_name) ?? asString(record.lastName) ?? "",
      email: asString(record.email) ?? null,
    });
  }
  return athletes;
}

/**
 * Parse a single activity record into a CatapultActivity, or null if invalid.
 * The Catapult activities endpoint ignores server-side date filters, so all
 * date filtering is done client-side here.
 */
function parseActivityRecord(row: unknown): (CatapultActivity & { date: string }) | null {
  const record = asRecord(row);
  if (!record) return null;
  // The /api/v6/activities endpoint returns period objects that have both `id`
  // (the period UUID) and `activity_id` (the parent session UUID). The stats API
  // expects the SESSION id, so prefer activity_id over id.
  const id = asString(record.activity_id) ?? asString(record.id);
  const activityDate =
    toDateKey(record.date) ??
    toDateKey(record.activity_date) ??
    toDateKey(record.start_date) ??
    toDateKey(record.start_time) ??
    toDateKey(record.end_time);
  if (!id || !activityDate) return null;
  return {
    id,
    date: activityDate,
    name: asString(record.name) ?? asString(record.title) ?? null,
  };
}

export async function fetchActivitiesForDate(date: string): Promise<CatapultActivity[]> {
  // NOTE: The Catapult /api/v6/activities endpoint ignores start_time/end_time
  // query params regardless of format (ISO or epoch). We fetch all activities
  // and filter client-side by date.
  const rows = await fetchPaginated("/api/v6/activities", ["activities", "data", "results", "items"]);
  return rows
    .map(parseActivityRecord)
    .filter((a): a is CatapultActivity & { date: string } => a !== null && a.date === date);
}

/**
 * Fetch all Catapult activities within a date range in one paginated scan.
 * Returns a map of date → activity IDs, useful for batch backfill operations.
 */
export async function fetchActivitiesForDateRange(
  dateFrom: string,
  dateTo: string,
): Promise<Map<string, CatapultActivity[]>> {
  const rows = await fetchPaginated("/api/v6/activities", ["activities", "data", "results", "items"]);
  const byDate = new Map<string, CatapultActivity[]>();
  // Deduplicate by activity id — the same session may appear as multiple period rows
  const seenIds = new Set<string>();
  for (const row of rows) {
    const activity = parseActivityRecord(row);
    if (!activity) continue;
    if (activity.date < dateFrom || activity.date > dateTo) continue;
    if (seenIds.has(activity.id)) continue;
    seenIds.add(activity.id);
    const existing = byDate.get(activity.date) ?? [];
    existing.push(activity);
    byDate.set(activity.date, existing);
  }
  return byDate;
}

export async function fetchActivityStats(activityId: string): Promise<unknown> {
  const basePayload = await catapultPost("/api/v6/stats", {
    group_by: ["athlete"],
    filters: [
      {
        name: "activity_id",
        comparison: "=",
        values: [activityId],
      },
    ],
    parameters: [...CATAPULT_BASE_PARAMETERS, ...CATAPULT_IMA_PARAMETERS],
    requested_only: false,
  });

  // Fetch IMA and metabolic display-name parameters with requested_only:true so they
  // are returned even when not in the org's default Reporting_Parameters group.
  // Both are fire-and-forget — a failure falls back to the base payload.
  let mergedPayload = basePayload;

  try {
    const imaOnlyPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
      parameters: CATAPULT_IMA_PARAMETERS,
      requested_only: true,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, imaOnlyPayload);
  } catch {
    // IMA fetch failed — continue with base payload
  }

  // IMA O'Clock directional grid — isolated so an unknown name can't break IMA.
  try {
    const clockPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
      parameters: CATAPULT_IMA_CLOCK_PARAMETERS,
      requested_only: true,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, clockPayload);
  } catch {
    // clock fetch failed — continue without directional data
  }

  try {
    const metabolicOnlyPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
      parameters: CATAPULT_METABOLIC_PARAMETERS,
      requested_only: false,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, metabolicOnlyPayload);
  } catch {
    // Metabolic fetch failed — continue without metabolic data
  }

  // FMP (Football Movement Profile) — inertial sensor based, works indoors
  try {
    const fmpPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
      parameters: CATAPULT_FMP_PARAMETERS,
      requested_only: true,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, fmpPayload);
  } catch {
    // FMP fetch failed — continue without FMP data
  }

  // Sprint count parameters — Velocity B6+ Total # Efforts (Gen 2) etc.
  // Try each display-name variant individually so a single bad name doesn't
  // poison the whole batch (Catapult rejects the entire request on unknown name).
  for (const paramName of CATAPULT_SPRINT_COUNT_PARAMETERS) {
    try {
      const sprintPayload = await catapultPost("/api/v6/stats", {
        group_by: ["athlete"],
        filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
        parameters: [paramName],
        requested_only: true,
      });
      mergedPayload = mergeStatsPayloads(mergedPayload, sprintPayload);
    } catch {
      // This particular variant failed — try the next one
    }
  }

  // McBurnie 2022 Decel B3+ — high-intensity-only decel count.
  // Same per-param strategy as sprint counts above. Will silently no-op until
  // the parameter is enabled in the org's OpenField Reporting_Parameters.
  for (const paramName of CATAPULT_DECEL_B3_PLUS_PARAMETERS) {
    try {
      const decelPayload = await catapultPost("/api/v6/stats", {
        group_by: ["athlete"],
        filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
        parameters: [paramName],
        requested_only: true,
      });
      mergedPayload = mergeStatsPayloads(mergedPayload, decelPayload);
    } catch {
      // This particular variant failed — try the next one
    }
  }

  // IMA Free Running 8-band — try as ONE batch first, fall back to per-param probe
  // (Catapult sometimes rejects batch with unknown name; per-param probe is more robust)
  try {
    const freeRunningPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
      parameters: CATAPULT_FREE_RUNNING_PARAMETERS,
      requested_only: true,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, freeRunningPayload);
  } catch {
    // Batch failed — try each parameter individually
    for (const paramName of CATAPULT_FREE_RUNNING_PARAMETERS) {
      try {
        const singlePayload = await catapultPost("/api/v6/stats", {
          group_by: ["athlete"],
          filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
          parameters: [paramName],
          requested_only: true,
        });
        mergedPayload = mergeStatsPayloads(mergedPayload, singlePayload);
      } catch {
        // This particular variant failed — try the next one
      }
    }
  }

  // RHIE + Running Symmetry/Footstrikes (added 24 Aug 2026) — robustness (#5) +
  // movement-signature repetition axis. Per-param like sprint/decel so an unknown
  // name silently no-ops until enabled/confirmed for the org.
  for (const paramName of CATAPULT_RUNNING_MECHANICAL_PARAMETERS) {
    try {
      const mechPayload = await catapultPost("/api/v6/stats", {
        group_by: ["athlete"],
        filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
        parameters: [paramName],
        requested_only: true,
      });
      mergedPayload = mergeStatsPayloads(mergedPayload, mechPayload);
    } catch {
      // This particular variant failed — try the next one
    }
  }

  // Explosive Efforts B2 / B2-B3 / B2-B3 per minute (2026-12-09). requested_only:false is the shape that returned
  // values in the live check; best-effort like the rest.
  try {
    const explosivePayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
      parameters: CATAPULT_EXPLOSIVE_BAND_PARAMETERS,
      requested_only: false,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, explosivePayload);
  } catch {
    // Not available for this org — the B2 columns stay empty.
  }

  return mergedPayload;
}

/**
 * Per-PERIOD athlete stats for one session (activity): the same base + IMA
 * parameters, but grouped by athlete AND period so each period (drill) comes
 * back as its own row carrying the OpenField period name. Used to populate
 * per-drill ACTUAL load. Best-effort: whether an org's stats support the
 * "period" group and return the period name must be confirmed against the live
 * API — the caller treats a throw / empty result as "no actuals".
 */
export async function fetchActivityPeriodStats(activityId: string): Promise<unknown> {
  const body = (parameters: string[]) => ({
    group_by: ["athlete", "period"],
    filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
    parameters,
    requested_only: false,
  });
  // A period-grouped request can't be merged after the fact (mergeStatsPayloads
  // keys by athlete only, and each athlete has many periods) — every parameter
  // must ride in the SAME call. Catapult rejects the whole request on a single
  // unknown parameter name, so we cascade from richest → leanest and take the
  // first that succeeds. The RICH set requests the RAW IMA band counts by name
  // (the display-name IMA/metabolic params return 0 for this org and the default
  // group isn't expanded per-period — see CATAPULT_PERIOD_IMA_RAW_PARAMETERS).
  const richest = [...CATAPULT_BASE_PARAMETERS, ...CATAPULT_PERIOD_IMA_RAW_PARAMETERS, ...CATAPULT_PERIOD_FR_RAW_PARAMETERS, ...CATAPULT_PERIOD_METABOLIC_RAW_PARAMETERS, ...CATAPULT_IMA_PARAMETERS, ...CATAPULT_METABOLIC_PARAMETERS, ...CATAPULT_PERIOD_HR_RAW_PARAMETERS, ...CATAPULT_PERIOD_EXPLOSIVE_PARAMETERS];
  const attempts: string[][] = [
    // + Explosive Efforts (B2) per period (2026-12-09) — `explosive_efforts` alone is band 3 only. An org that
    // rejects the name falls through to exactly the sets below.
    [...richest, ...CATAPULT_PERIOD_FMP_RAW_PARAMETERS, "explosive_efforts_(b2)"],
    // + the six FMP durations per period (2026-12-08), then + only the confirmed FMP name; an org that rejects
    // them falls through to exactly the sets below.
    [...richest, ...CATAPULT_PERIOD_FMP_RAW_PARAMETERS],
    [...richest, ...CATAPULT_PERIOD_FMP_CONFIRMED_PARAMETERS],
    // + Catapult "Explosive Efforts" per period (the default group isn't expanded per period, so it is asked by
    // name; it arrives in the athlete-level stats for Breiðablik). An org that rejects the name falls through to
    // exactly the sets below.
    [...CATAPULT_BASE_PARAMETERS, ...CATAPULT_PERIOD_IMA_RAW_PARAMETERS, ...CATAPULT_PERIOD_FR_RAW_PARAMETERS, ...CATAPULT_PERIOD_METABOLIC_RAW_PARAMETERS, ...CATAPULT_IMA_PARAMETERS, ...CATAPULT_METABOLIC_PARAMETERS, ...CATAPULT_PERIOD_HR_RAW_PARAMETERS, ...CATAPULT_PERIOD_EXPLOSIVE_PARAMETERS],
    // Richest of all: + heart rate per period. An org without HR (or that rejects a name) falls through to
    // exactly the earlier sets below.
    [...CATAPULT_BASE_PARAMETERS, ...CATAPULT_PERIOD_IMA_RAW_PARAMETERS, ...CATAPULT_PERIOD_FR_RAW_PARAMETERS, ...CATAPULT_PERIOD_METABOLIC_RAW_PARAMETERS, ...CATAPULT_IMA_PARAMETERS, ...CATAPULT_METABOLIC_PARAMETERS, ...CATAPULT_PERIOD_HR_RAW_PARAMETERS],
    // Next: + the Free Running band counts (long runs per drill). An org that rejects them
    // falls through to the sets below, which are exactly the earlier behaviour.
    [...CATAPULT_BASE_PARAMETERS, ...CATAPULT_PERIOD_IMA_RAW_PARAMETERS, ...CATAPULT_PERIOD_FR_RAW_PARAMETERS, ...CATAPULT_PERIOD_METABOLIC_RAW_PARAMETERS, ...CATAPULT_IMA_PARAMETERS, ...CATAPULT_METABOLIC_PARAMETERS],
    [...CATAPULT_BASE_PARAMETERS, ...CATAPULT_PERIOD_IMA_RAW_PARAMETERS, ...CATAPULT_PERIOD_FR_RAW_PARAMETERS, ...CATAPULT_PERIOD_METABOLIC_RAW_PARAMETERS],
    [...CATAPULT_BASE_PARAMETERS, ...CATAPULT_PERIOD_IMA_RAW_PARAMETERS, ...CATAPULT_PERIOD_METABOLIC_RAW_PARAMETERS, ...CATAPULT_IMA_PARAMETERS, ...CATAPULT_METABOLIC_PARAMETERS],
    [...CATAPULT_BASE_PARAMETERS, ...CATAPULT_PERIOD_IMA_RAW_PARAMETERS, ...CATAPULT_PERIOD_METABOLIC_RAW_PARAMETERS],
    [...CATAPULT_BASE_PARAMETERS, ...CATAPULT_IMA_PARAMETERS, ...CATAPULT_METABOLIC_PARAMETERS],
    [...CATAPULT_BASE_PARAMETERS, ...CATAPULT_IMA_PARAMETERS],
    [...CATAPULT_BASE_PARAMETERS],
  ];
  let lastErr: unknown = null;
  for (const params of attempts) {
    try {
      return await catapultPost("/api/v6/stats", body(params));
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr ?? new Error("fetchActivityPeriodStats: all parameter sets failed");
}

// ── Diagnostic-only: explicit IMA jump-count probe ────────────────────────────
// Jumps are NOT in any explicitly-requested parameter list (see CATAPULT_IMA_
// PARAMETERS — accel/decel/CoD/impacts only). They only arrive via the base
// call's `requested_only:false`, i.e. the org's DEFAULT Reporting_Parameters
// group. This probe explicitly requests the jump parameters so we can tell
// whether a team's OpenField actually COMPUTES jumps (present here, but missing
// from its default group) vs never captures them at all. Used ONLY by the debug
// route — it does not feed ingestion / normalize / storage.
export const CATAPULT_JUMP_PARAMETERS = [
  "IMA Jump Count Low Band",
  "IMA Jump Count Med Band",
  "IMA Jump Count Medium Band",
  "IMA Jump Count High Band",
  "Total Jumps",
];

export type JumpProbeResult = {
  parameter: string;
  success: boolean;
  error: string | null;
  returnedKeys: string[];
  nonZeroAthletes: number;
  maxValue: number;
  sampleValues: Record<string, unknown>;
};

export async function probeJumpParameters(activityId: string): Promise<JumpProbeResult[]> {
  const results: JumpProbeResult[] = [];
  for (const paramName of CATAPULT_JUMP_PARAMETERS) {
    try {
      const payload = await catapultPost("/api/v6/stats", {
        group_by: ["athlete"],
        filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
        parameters: [paramName],
        requested_only: true,
      });
      const rows = extractStatsRows(payload);
      const keySet = new Set<string>();
      for (const row of rows.slice(0, 3)) for (const k of Object.keys(row)) keySet.add(k);
      const jumpKeys = Array.from(keySet).filter((k) => /jump/i.test(k)).sort();
      let nonZeroAthletes = 0;
      let maxValue = 0;
      for (const row of rows) {
        let best = 0;
        for (const k of jumpKeys) {
          const raw = row[k];
          const v = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : null;
          if (v != null && Number.isFinite(v) && v > best) best = v;
        }
        if (best > 0) {
          nonZeroAthletes += 1;
          if (best > maxValue) maxValue = best;
        }
      }
      const firstRow = rows[0] ?? {};
      const sampleValues: Record<string, unknown> = {};
      for (const k of jumpKeys) sampleValues[k] = firstRow[k];
      results.push({ parameter: paramName, success: true, error: null, returnedKeys: jumpKeys, nonZeroAthletes, maxValue, sampleValues });
    } catch (error) {
      results.push({
        parameter: paramName,
        success: false,
        error: error instanceof Error ? error.message : "Unknown jump-probe error",
        returnedKeys: [],
        nonZeroAthletes: 0,
        maxValue: 0,
        sampleValues: {},
      });
    }
  }
  return results;
}

// Candidate display-name parameters for a ROLLING PEAK-PERIOD read (worst 1/3/5-min
// window per metric — the ADI "peak demands" power curve). Catapult's /api/v6/stats
// endpoint has NO time axis in group_by (only athlete / period), so it cannot compute
// an arbitrary rolling window on demand — it can only return a peak-window value if the
// org has the matching "Peak/Max N-min" parameter enabled in its OpenField
// Reporting_Parameters. This probe tells us, from the org's own data, whether the daily
// sync could pull the power curve automatically or whether the OpenField "Peak Period"
// export stays the only source. Names are variants because OpenField labels differ per
// org/version; the raw-key scan in the route catches whatever the org actually names them.
export const CATAPULT_PEAK_PERIOD_PROBE_PARAMETERS = [
  // REAL names confirmed in the org's parameter catalog (1614 params) — the peak-period
  // -style metrics OpenField actually exposes: a single "Peak Player Load" and the
  // "MII" (Most Intense Interval) family with Start/End times so the window length is
  // derivable. These are the auto-sync candidates.
  "Peak Player Load", "Peak Meta Power",
  "MII Player Load Interval 1", "MII Player Load Interval 2", "MII Player Load Interval 3",
  "MII Distance Interval 1", "MII Distance Interval 2", "MII Distance Interval 3",
  "MII Player Load Interval 1 Start Time", "MII Player Load Interval 1 End Time",
  "MII Distance Interval 1 Start Time", "MII Distance Interval 1 End Time",
  // Player load rolling windows (guessed names — kept to prove they are NOT the real ones)
  "Peak Player Load (1:00)", "Peak Player Load (2:00)", "Peak Player Load (3:00)",
  "Peak Player Load (5:00)", "Peak Player Load (10:00)",
  "Player Load Max 1 Min", "Player Load Max 3 Min", "Player Load Max 5 Min",
  "Max 1 Min Player Load", "Max 3 Min Player Load", "Max 5 Min Player Load",
  "Peak Player Load Per Minute", "Max Player Load Per Minute", "Player Load Peak Per Minute",
  // Distance rolling windows
  "Peak Distance (1:00)", "Peak Distance (3:00)", "Peak Distance (5:00)",
  "Max 1 Min Distance", "Max 3 Min Distance", "Max 5 Min Distance", "Peak Distance Per Minute",
  // High-speed running rolling windows
  "Peak High Speed Distance (1:00)", "Max 1 Min High Speed Distance", "Peak HSR Per Minute",
  // Metabolic power rolling windows
  "Peak Metabolic Power (1:00)", "Max 1 Min Metabolic Power",
];

/**
 * Fetch the org's full parameter CATALOG from OpenField v6 (`/api/v6/parameters`).
 * This is the authoritative list of every parameter name the org has — the decisive
 * way to tell whether a rolling peak-period metric even EXISTS by name (the /stats
 * probe can't, because Catapult silently swallows unknown parameter names). Returns
 * the flat list of {name, slug} strings; tolerant of the wrapper shape. Empty on error.
 */
export async function fetchParameterCatalog(): Promise<Array<{ name: string; slug: string }>> {
  let payload: unknown;
  try {
    payload = await catapultFetch("/api/v6/parameters");
  } catch {
    return [];
  }
  const arr: unknown[] = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as JsonObject)?.parameters)
      ? ((payload as JsonObject).parameters as unknown[])
      : Array.isArray((payload as JsonObject)?.data)
        ? ((payload as JsonObject).data as unknown[])
        : Array.isArray((payload as JsonObject)?.results)
          ? ((payload as JsonObject).results as unknown[])
          : [];
  const out: Array<{ name: string; slug: string }> = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const rec = item as JsonObject;
    const name = typeof rec.name === "string" ? rec.name : typeof rec.display_name === "string" ? rec.display_name : "";
    const slug = typeof rec.slug === "string" ? rec.slug : typeof rec.parameter === "string" ? rec.parameter : typeof rec.id === "string" ? rec.id : "";
    if (name || slug) out.push({ name, slug });
  }
  return out;
}

/**
 * Probe whether the org's Catapult stats API returns any ROLLING PEAK-PERIOD parameter.
 * Mirrors probeJumpParameters: one requested_only request per candidate so a single
 * unknown name can't poison the batch. A result with success:true + nonZeroAthletes>0
 * means that peak-window metric IS available to auto-sync; success:true + 0 means the
 * name was accepted but the org records nothing; success:false means the name is unknown.
 */
export async function probePeakPeriodParameters(activityId: string): Promise<JumpProbeResult[]> {
  const results: JumpProbeResult[] = [];
  const isIdentityKey = (k: string) =>
    /^(athlete|athlete_id|athleteId|id|name|first_?name|last_?name|position|jersey|number|date|activity|activity_id|period|team|gender|dob)/i.test(k);
  for (const paramName of CATAPULT_PEAK_PERIOD_PROBE_PARAMETERS) {
    try {
      const payload = await catapultPost("/api/v6/stats", {
        group_by: ["athlete"],
        filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
        parameters: [paramName],
        requested_only: true,
      });
      const rows = extractStatsRows(payload);
      const keySet = new Set<string>();
      for (const row of rows.slice(0, 3)) for (const k of Object.keys(row)) keySet.add(k);
      // With requested_only + a single parameter, any non-identity key is that metric.
      const valueKeys = Array.from(keySet).filter((k) => !isIdentityKey(k)).sort();
      let nonZeroAthletes = 0;
      let maxValue = 0;
      for (const row of rows) {
        let best = 0;
        for (const k of valueKeys) {
          const raw = row[k];
          const v = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : null;
          if (v != null && Number.isFinite(v) && v > best) best = v;
        }
        if (best > 0) {
          nonZeroAthletes += 1;
          if (best > maxValue) maxValue = best;
        }
      }
      const firstRow = rows[0] ?? {};
      const sampleValues: Record<string, unknown> = {};
      for (const k of valueKeys) sampleValues[k] = firstRow[k];
      results.push({ parameter: paramName, success: true, error: null, returnedKeys: valueKeys, nonZeroAthletes, maxValue, sampleValues });
    } catch (error) {
      results.push({
        parameter: paramName,
        success: false,
        error: error instanceof Error ? error.message : "Unknown peak-period-probe error",
        returnedKeys: [],
        nonZeroAthletes: 0,
        maxValue: 0,
        sampleValues: {},
      });
    }
  }
  return results;
}

/**
 * Raw diagnostic: fetch a specific set of parameter names for one activity and return
 * the verbatim athlete rows (requested_only), so we can see the EXACT keys/values the
 * org sends back — the ground truth when a probe's value-extraction is in doubt.
 */
export async function fetchNamedStatsRaw(
  activityId: string,
  names: string[],
  requestedOnly = true,
): Promise<JsonObject[]> {
  const payload = await catapultPost("/api/v6/stats", {
    group_by: ["athlete"],
    filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
    parameters: names,
    requested_only: requestedOnly,
  });
  return extractStatsRows(payload);
}

/**
 * Probe each parameter name INDIVIDUALLY with requested_only:false (the config the
 * working metabolic/sprint fetches use — a batch is emptied by one unknown name, and
 * requested_only:true returns nothing for a lone display name). Returns, per name, the
 * non-identity value keys that came back and a sample value — the definitive test of
 * whether that parameter carries data for this org.
 */
export async function probeNamedStatsIndividually(
  activityId: string,
  names: string[],
): Promise<Array<{ name: string; ok: boolean; valueKeys: string[]; nonZeroAthletes: number; maxValue: number; sample: Record<string, unknown>; error: string | null }>> {
  const isId = (k: string) => /^(athlete|athlete_id|athleteId|player_id|id|first_?name|last_?name|name|position|jersey|number|date|activity|activity_id|period|team|gender|dob)/i.test(k);
  const out: Array<{ name: string; ok: boolean; valueKeys: string[]; nonZeroAthletes: number; maxValue: number; sample: Record<string, unknown>; error: string | null }> = [];
  for (const name of names) {
    try {
      const rows = extractStatsRows(await catapultPost("/api/v6/stats", {
        group_by: ["athlete"],
        filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
        parameters: [name],
        requested_only: false,
      }));
      const keySet = new Set<string>();
      for (const r of rows.slice(0, 5)) for (const k of Object.keys(r)) keySet.add(k);
      const valueKeys = Array.from(keySet).filter((k) => !isId(k)).sort();
      let nonZeroAthletes = 0, maxValue = 0;
      for (const r of rows) {
        let best = 0;
        for (const k of valueKeys) {
          const raw = r[k];
          const v = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : null;
          if (v != null && Number.isFinite(v) && v > best) best = v;
        }
        if (best > 0) { nonZeroAthletes++; if (best > maxValue) maxValue = best; }
      }
      const first = rows.find((r) => valueKeys.some((k) => { const v = Number(r[k]); return Number.isFinite(v) && v > 0; })) ?? rows[0] ?? {};
      const sample: Record<string, unknown> = {};
      for (const k of valueKeys) sample[k] = first[k];
      out.push({ name, ok: true, valueKeys, nonZeroAthletes, maxValue, sample, error: null });
    } catch (e) {
      out.push({ name, ok: false, valueKeys: [], nonZeroAthletes: 0, maxValue: 0, sample: {}, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return out;
}

export async function fetchActivityStatsDetailed(activityId: string): Promise<{
  basePayload: unknown;
  imaOnlyPayload: unknown | null;
  metabolicOnlyPayload: unknown | null;
  fmpOnlyPayload: unknown | null;
  sprintCountOnlyPayload: unknown | null;
  sprintCountProbeResults: Array<{
    parameter: string;
    success: boolean;
    error: string | null;
    returnedKeys: string[];
    sampleValues: Record<string, unknown>;
  }>;
  decelB3PlusOnlyPayload: unknown | null;
  decelB3PlusProbeResults: Array<{
    parameter: string;
    success: boolean;
    error: string | null;
    returnedKeys: string[];
    sampleValues: Record<string, unknown>;
  }>;
  freeRunningOnlyPayload: unknown | null;
  freeRunningOnlyError: string | null;
  freeRunningBatchSucceeded: boolean;
  freeRunningProbeResults: Array<{ parameter: string; success: boolean; error: string | null }>;
  mergedPayload: unknown;
  imaOnlyError: string | null;
  metabolicOnlyError: string | null;
  fmpOnlyError: string | null;
  imaOnlyParameters: string[];
  metabolicOnlyParameters: string[];
  fmpOnlyParameters: string[];
  sprintCountParameters: string[];
  decelB3PlusParameters: string[];
  freeRunningParameters: string[];
}> {
  const basePayload = await catapultPost("/api/v6/stats", {
    group_by: ["athlete"],
    filters: [
      {
        name: "activity_id",
        comparison: "=",
        values: [activityId],
      },
    ],
    parameters: [...CATAPULT_BASE_PARAMETERS, ...CATAPULT_IMA_PARAMETERS],
    requested_only: false,
  });

  let mergedPayload: unknown = basePayload;
  let imaOnlyPayload: unknown | null = null;
  let imaOnlyError: string | null = null;
  let metabolicOnlyPayload: unknown | null = null;
  let metabolicOnlyError: string | null = null;

  try {
    imaOnlyPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
      parameters: CATAPULT_IMA_PARAMETERS,
      requested_only: true,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, imaOnlyPayload);
  } catch (error) {
    imaOnlyError = error instanceof Error ? error.message : "Unknown IMA-only fetch error";
  }

  // IMA O'Clock directional grid — isolated fire-and-forget.
  try {
    const clockPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
      parameters: CATAPULT_IMA_CLOCK_PARAMETERS,
      requested_only: true,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, clockPayload);
  } catch {
    // clock fetch failed — continue without directional data
  }

  try {
    metabolicOnlyPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
      parameters: CATAPULT_METABOLIC_PARAMETERS,
      requested_only: false,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, metabolicOnlyPayload);
  } catch (error) {
    metabolicOnlyError = error instanceof Error ? error.message : "Unknown metabolic-only fetch error";
  }

  let fmpOnlyPayload: unknown | null = null;
  let fmpOnlyError: string | null = null;

  try {
    fmpOnlyPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
      parameters: CATAPULT_FMP_PARAMETERS,
      requested_only: true,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, fmpOnlyPayload);
  } catch (error) {
    fmpOnlyError = error instanceof Error ? error.message : "Unknown FMP-only fetch error";
  }

  // IMA Free Running probe — batch first, then per-param fallback. Track which succeeded.
  let freeRunningOnlyPayload: unknown | null = null;
  let freeRunningOnlyError: string | null = null;
  let freeRunningBatchSucceeded = false;
  try {
    freeRunningOnlyPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
      parameters: CATAPULT_FREE_RUNNING_PARAMETERS,
      requested_only: true,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, freeRunningOnlyPayload);
    freeRunningBatchSucceeded = true;
  } catch (error) {
    freeRunningOnlyError = error instanceof Error ? error.message : "Unknown Free Running batch fetch error";
  }
  // Per-param probe regardless — collect which names work
  const freeRunningProbeResults: Array<{ parameter: string; success: boolean; error: string | null }> = [];
  for (const paramName of CATAPULT_FREE_RUNNING_PARAMETERS) {
    try {
      const single = await catapultPost("/api/v6/stats", {
        group_by: ["athlete"],
        filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
        parameters: [paramName],
        requested_only: true,
      });
      freeRunningProbeResults.push({ parameter: paramName, success: true, error: null });
      if (!freeRunningBatchSucceeded) mergedPayload = mergeStatsPayloads(mergedPayload, single);
    } catch (error) {
      freeRunningProbeResults.push({
        parameter: paramName,
        success: false,
        error: error instanceof Error ? error.message : "Unknown",
      });
    }
  }

  // Sprint count probe — try each variant individually so we can isolate which name(s) Catapult accepts
  let sprintCountOnlyPayload: unknown | null = null;
  const sprintCountProbeResults: Array<{
    parameter: string;
    success: boolean;
    error: string | null;
    returnedKeys: string[];
    sampleValues: Record<string, unknown>;
  }> = [];

  // Snapshot the base payload's row-keys so we can diff against them per probe.
  // Catapult silently accepts ANY parameter name — we can only tell which one
  // worked by comparing the returned row-keys to the base row's keys.
  const baseRows = extractStatsRows(basePayload);
  const baseKeySet = new Set<string>();
  for (const row of baseRows.slice(0, 3)) {
    for (const k of Object.keys(row)) baseKeySet.add(k);
  }

  for (const paramName of CATAPULT_SPRINT_COUNT_PARAMETERS) {
    try {
      const sprintPayload = await catapultPost("/api/v6/stats", {
        group_by: ["athlete"],
        filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
        parameters: [paramName],
        requested_only: true,
      });
      // Extract ALL keys from first 3 rows of response (no filter)
      const rows = extractStatsRows(sprintPayload);
      const responseKeySet = new Set<string>();
      for (const row of rows.slice(0, 3)) {
        for (const k of Object.keys(row)) responseKeySet.add(k);
      }
      // True diff: keys present in this probe's response that were NOT in the base payload.
      // These are the keys actually populated by this specific parameter name.
      const newKeys = Array.from(responseKeySet).filter((k) => !baseKeySet.has(k)).sort();
      const firstRow = rows[0] ?? {};
      const sampleValues: Record<string, unknown> = {};
      for (const k of newKeys) sampleValues[k] = firstRow[k];

      sprintCountProbeResults.push({
        parameter: paramName,
        success: true,
        error: null,
        returnedKeys: newKeys,
        sampleValues,
      });

      // Use the first probe that revealed NEW keys as the canonical sprint payload
      if (sprintCountOnlyPayload == null && newKeys.length > 0) sprintCountOnlyPayload = sprintPayload;
      mergedPayload = mergeStatsPayloads(mergedPayload, sprintPayload);
    } catch (error) {
      sprintCountProbeResults.push({
        parameter: paramName,
        success: false,
        error: error instanceof Error ? error.message : "Unknown sprint-count probe error",
        returnedKeys: [],
        sampleValues: {},
      });
    }
  }

  // Decel B3 probe — mirror sprint-count probe, but for the McBurnie-aligned
  // high-intensity decel field. We need this because the regular sync silently
  // catches Catapult parameter rejections, so when no rows populate the b3
  // column there's no log of WHY. The probe surfaces accept/reject + raw
  // returned keys per variant so we can debug normalize.ts aliases against
  // Catapult's actual response format.
  let decelB3PlusOnlyPayload: unknown | null = null;
  const decelB3PlusProbeResults: Array<{
    parameter: string;
    success: boolean;
    error: string | null;
    returnedKeys: string[];
    sampleValues: Record<string, unknown>;
  }> = [];

  for (const paramName of CATAPULT_DECEL_B3_PLUS_PARAMETERS) {
    try {
      const decelPayload = await catapultPost("/api/v6/stats", {
        group_by: ["athlete"],
        filters: [{ name: "activity_id", comparison: "=", values: [activityId] }],
        parameters: [paramName],
        requested_only: true,
      });
      const rows = extractStatsRows(decelPayload);
      const responseKeySet = new Set<string>();
      for (const row of rows.slice(0, 3)) {
        for (const k of Object.keys(row)) responseKeySet.add(k);
      }
      const newKeys = Array.from(responseKeySet).filter((k) => !baseKeySet.has(k)).sort();
      const firstRow = rows[0] ?? {};
      const sampleValues: Record<string, unknown> = {};
      for (const k of newKeys) sampleValues[k] = firstRow[k];

      decelB3PlusProbeResults.push({
        parameter: paramName,
        success: true,
        error: null,
        returnedKeys: newKeys,
        sampleValues,
      });

      if (decelB3PlusOnlyPayload == null && newKeys.length > 0) decelB3PlusOnlyPayload = decelPayload;
      mergedPayload = mergeStatsPayloads(mergedPayload, decelPayload);
    } catch (error) {
      decelB3PlusProbeResults.push({
        parameter: paramName,
        success: false,
        error: error instanceof Error ? error.message : "Unknown decel-b3 probe error",
        returnedKeys: [],
        sampleValues: {},
      });
    }
  }

  return {
    basePayload,
    imaOnlyPayload,
    metabolicOnlyPayload,
    fmpOnlyPayload,
    sprintCountOnlyPayload,
    sprintCountProbeResults,
    decelB3PlusOnlyPayload,
    decelB3PlusProbeResults,
    freeRunningOnlyPayload,
    freeRunningOnlyError,
    freeRunningBatchSucceeded,
    freeRunningProbeResults,
    mergedPayload,
    imaOnlyError,
    metabolicOnlyError,
    fmpOnlyError,
    imaOnlyParameters: CATAPULT_IMA_PARAMETERS,
    metabolicOnlyParameters: CATAPULT_METABOLIC_PARAMETERS,
    fmpOnlyParameters: CATAPULT_FMP_PARAMETERS,
    sprintCountParameters: CATAPULT_SPRINT_COUNT_PARAMETERS,
    decelB3PlusParameters: CATAPULT_DECEL_B3_PLUS_PARAMETERS,
    freeRunningParameters: CATAPULT_FREE_RUNNING_PARAMETERS,
  };
}

export async function fetchActivityStatsBatch(activityIds: string[]): Promise<unknown> {
  const ids = activityIds.map((id) => id.trim()).filter(Boolean);
  if (!ids.length) return [];
  const payloads = await Promise.all(ids.map((id) => fetchActivityStats(id)));
  return payloads.flatMap((payload) => (Array.isArray(payload) ? payload : [payload]));
}

/**
 * Fetch stats for all athletes on a given date by filtering on period_start_time.
 * Used by the IMA patch backfill to avoid the need for activity IDs.
 */
export async function fetchStatsByDate(date: string): Promise<unknown> {
  const startTime = `${date}T00:00:00.000Z`;
  const endTime = `${date}T23:59:59.999Z`;

  const baseFilters = [
    { name: "period_start_time", comparison: ">=", values: [startTime] },
    { name: "period_start_time", comparison: "<", values: [endTime] },
  ];

  const basePayload = await catapultPost("/api/v6/stats", {
    group_by: ["athlete"],
    filters: baseFilters,
    parameters: [...CATAPULT_BASE_PARAMETERS, ...CATAPULT_IMA_PARAMETERS],
    requested_only: false,
  });

  let mergedPayload: unknown = basePayload;

  // IMA display-name fetch with requested_only:true for better coverage
  try {
    const imaPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: baseFilters,
      parameters: CATAPULT_IMA_PARAMETERS,
      requested_only: true,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, imaPayload);
  } catch {
    // IMA fetch failed — continue without
  }

  // IMA O'Clock directional grid — isolated fire-and-forget.
  try {
    const clockPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: baseFilters,
      parameters: CATAPULT_IMA_CLOCK_PARAMETERS,
      requested_only: true,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, clockPayload);
  } catch {
    // clock fetch failed — continue without directional data
  }

  // Metabolic display-name fetch with requested_only:true
  try {
    const metabolicPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: baseFilters,
      parameters: CATAPULT_METABOLIC_PARAMETERS,
      requested_only: false,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, metabolicPayload);
  } catch {
    // Metabolic fetch failed — continue without
  }

  // FMP (Football Movement Profile) — inertial sensor based, works indoors
  try {
    const fmpPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: baseFilters,
      parameters: CATAPULT_FMP_PARAMETERS,
      requested_only: true,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, fmpPayload);
  } catch {
    // FMP fetch failed — continue without FMP data
  }

  // Sprint count parameters — try each variant individually
  for (const paramName of CATAPULT_SPRINT_COUNT_PARAMETERS) {
    try {
      const sprintPayload = await catapultPost("/api/v6/stats", {
        group_by: ["athlete"],
        filters: baseFilters,
        parameters: [paramName],
        requested_only: true,
      });
      mergedPayload = mergeStatsPayloads(mergedPayload, sprintPayload);
    } catch {
      // This particular variant failed — try the next one
    }
  }

  // McBurnie 2022 Decel B3+ — high-intensity-only decel count.
  // Same per-param strategy as sprint counts above. Will silently no-op until
  // the parameter is enabled in the org's OpenField Reporting_Parameters.
  for (const paramName of CATAPULT_DECEL_B3_PLUS_PARAMETERS) {
    try {
      const decelPayload = await catapultPost("/api/v6/stats", {
        group_by: ["athlete"],
        filters: baseFilters,
        parameters: [paramName],
        requested_only: true,
      });
      mergedPayload = mergeStatsPayloads(mergedPayload, decelPayload);
    } catch {
      // This particular variant failed — try the next one
    }
  }

  // IMA Free Running 8-band — try as ONE batch first, fall back to per-param probe
  try {
    const freeRunningPayload = await catapultPost("/api/v6/stats", {
      group_by: ["athlete"],
      filters: baseFilters,
      parameters: CATAPULT_FREE_RUNNING_PARAMETERS,
      requested_only: true,
    });
    mergedPayload = mergeStatsPayloads(mergedPayload, freeRunningPayload);
  } catch {
    for (const paramName of CATAPULT_FREE_RUNNING_PARAMETERS) {
      try {
        const singlePayload = await catapultPost("/api/v6/stats", {
          group_by: ["athlete"],
          filters: baseFilters,
          parameters: [paramName],
          requested_only: true,
        });
        mergedPayload = mergeStatsPayloads(mergedPayload, singlePayload);
      } catch {
        // try next variant
      }
    }
  }

  // RHIE + Running Symmetry/Footstrikes (added 24 Aug 2026) — per-param, safe no-op.
  for (const paramName of CATAPULT_RUNNING_MECHANICAL_PARAMETERS) {
    try {
      const mechPayload = await catapultPost("/api/v6/stats", {
        group_by: ["athlete"],
        filters: baseFilters,
        parameters: [paramName],
        requested_only: true,
      });
      mergedPayload = mergeStatsPayloads(mergedPayload, mechPayload);
    } catch {
      // try next variant
    }
  }

  return mergedPayload;
}
