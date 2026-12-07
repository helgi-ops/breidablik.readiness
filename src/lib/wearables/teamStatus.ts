/**
 * Team wearables status (coach view, 2026-12-07): who on the team has a watch connected (WHOOP, Polar, Garmin…
 * through `wearable_connections`) and whether it is still delivering. Pure: the route reads the rows, this builds
 * the read.
 *
 * Layered read: (0) one sentence — how many players are connected and whether any need a look; (1) the names that
 * need a look, each with the reason in plain words; (2) the full table on the page.
 *
 * Connection status only. Never sleep, HRV or recovery values: those stay behind the readiness surfaces.
 *
 * The marks are operational, not sport science: the sync cron runs every morning 05:00–09:00 UTC (vercel.json), so a
 * connection that has not synced in 36 h missed a morning; no new night of data for 3 days means the watch is
 * probably not worn or its own app has not synced.
 */

import { WEARABLE_PROVIDER_LABEL, type WearableProviderKey } from "./types";

export const STALE_SYNC_HOURS = 36;
export const NO_DATA_DAYS = 3;

export type TeamWearableInput = {
  playerId: string;
  name: string;
  provider: string;
  connectedAt: string | null;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  /** Newest day with sleep or daily data from this connection (YYYY-MM-DD), null when none in the window. */
  lastDataDate: string | null;
};

export type WearableState = "ok" | "error" | "stale" | "no_data";

export type TeamWearableRow = TeamWearableInput & { providerLabel: string; state: WearableState; reason: string | null };

export type TeamWearableStatus = {
  verdict: string;
  facts: string[];
  activePlayers: number;
  connectedPlayers: number;
  rows: TeamWearableRow[];
};

type Lang = "EN" | "IS";

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_IS = ["jan.", "feb.", "mars", "apr.", "maí", "júní", "júlí", "ág.", "sept.", "okt.", "nóv.", "des."];

export function shortDate(iso: string | null, lang: Lang): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "—";
  return lang === "IS" ? `${d}. ${MONTHS_IS[m - 1]}` : `${d} ${MONTHS_EN[m - 1]}`;
}

export function providerLabel(provider: string): string {
  return WEARABLE_PROVIDER_LABEL[provider as WearableProviderKey] ?? provider;
}

const dayMs = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

function stateOf(r: TeamWearableInput, nowMs: number, lang: Lang): { state: WearableState; reason: string | null } {
  const IS = lang === "IS";
  if (r.lastSyncError) {
    return { state: "error", reason: IS ? `Villa í síðustu samstillingu: ${r.lastSyncError}` : `Last sync failed: ${r.lastSyncError}` };
  }
  const syncedMs = r.lastSyncedAt ? Date.parse(r.lastSyncedAt) : NaN;
  if (!Number.isFinite(syncedMs) || nowMs - syncedMs > STALE_SYNC_HOURS * 3_600_000) {
    return {
      state: "stale",
      reason: Number.isFinite(syncedMs)
        ? IS ? `Hefur ekki samstillt síðan ${shortDate(isoDay(syncedMs), lang)}.` : `Has not synced since ${shortDate(isoDay(syncedMs), lang)}.`
        : IS ? "Hefur aldrei samstillt." : "Has never synced.",
    };
  }
  const cutoff = isoDay(nowMs - (NO_DATA_DAYS - 1) * dayMs);
  const connectedMs = r.connectedAt ? Date.parse(r.connectedAt) : NaN;
  const connectedLongEnough = !Number.isFinite(connectedMs) || nowMs - connectedMs > (NO_DATA_DAYS - 1) * dayMs;
  if ((r.lastDataDate == null && connectedLongEnough) || (r.lastDataDate != null && r.lastDataDate < cutoff)) {
    return {
      state: "no_data",
      reason: r.lastDataDate
        ? IS
          ? `Engin ný gögn síðan ${shortDate(r.lastDataDate, lang)}: úrið er líklega ekki í notkun eða appið í símanum hefur ekki samstillt.`
          : `No new data since ${shortDate(r.lastDataDate, lang)}: the watch is probably not being worn, or its phone app has not synced.`
        : IS
          ? "Tengt en engin gögn komin: úrið er líklega ekki í notkun eða appið í símanum hefur ekki samstillt."
          : "Connected but no data yet: the watch is probably not being worn, or its phone app has not synced.",
    };
  }
  return { state: "ok", reason: null };
}

export function buildTeamWearableStatus(inputs: TeamWearableInput[], activePlayers: number, nowMs: number, lang: Lang = "EN"): TeamWearableStatus {
  const IS = lang === "IS";
  const order: Record<WearableState, number> = { error: 0, stale: 1, no_data: 2, ok: 3 };
  const rows: TeamWearableRow[] = inputs
    .map((r) => ({ ...r, providerLabel: providerLabel(r.provider), ...stateOf(r, nowMs, lang) }))
    .sort((a, b) => order[a.state] - order[b.state] || a.name.localeCompare(b.name));
  const connectedPlayers = new Set(rows.map((r) => r.playerId)).size;
  const problems = rows.filter((r) => r.state !== "ok");

  let verdict: string;
  if (connectedPlayers === 0) {
    verdict = IS ? "Enginn leikmaður hefur tengt úr ennþá." : "No player has a wearable connected yet.";
  } else if (problems.length === 0) {
    verdict = IS
      ? `${connectedPlayers} af ${activePlayers} leikmönnum eru með tengt úr og allar tengingar skila gögnum.`
      : `${connectedPlayers} of ${activePlayers} players have a wearable connected, and every connection is delivering data.`;
  } else {
    verdict = IS
      ? `${connectedPlayers} af ${activePlayers} leikmönnum eru með tengt úr; ${problems.length} ${problems.length === 1 ? "þarf" : "þurfa"} athugun.`
      : `${connectedPlayers} of ${activePlayers} players have a wearable connected; ${problems.length} ${problems.length === 1 ? "needs" : "need"} a look.`;
  }

  const facts: string[] = problems.slice(0, 3).map((r) => `${r.name} (${r.providerLabel}): ${r.reason}`);
  if (problems.length > 3) {
    facts.push(IS ? `…og ${problems.length - 3} í viðbót í töflunni.` : `…and ${problems.length - 3} more in the table.`);
  }
  if (connectedPlayers === 0) {
    facts.push(
      IS
        ? "Leikmenn tengja úrið sjálfir í appinu: More → Tengingar."
        : "Players connect their own watch in the app: More → Integrations.",
    );
  }
  return { verdict, facts, activePlayers, connectedPlayers, rows };
}
