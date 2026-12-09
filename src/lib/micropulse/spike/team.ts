/**
 * Team read of the spike engine — one line for the squad, then only the players beyond it.
 *
 * When half or more of the players with a verdict are "back after a break" (pre-season, after a winter pause), the
 * squad's base has dropped for everyone: 20 red rows would say nothing. Show ONE team line ("The squad is back after
 * N days off — the next 3–4 weeks are a build-up") and list only the players whose jump goes beyond that. Pure.
 */
import { spikeMetricLabel, type PlayerSpike, type SpikeBand } from "./index";

export type SpikePlayer = { playerId: string; name: string; spike: PlayerSpike };

export type SpikeTeamSummary = {
  /** Players with a verdict (not "building"). */
  judged: number;
  counts: Record<SpikeBand, number>;
  /** The squad is back after a break (≥ 50 % of the judged players). */
  squadReturn: { daysOff: number; players: number } | null;
  headline: { en: string; is: string };
  /** Who to look at: spikes and rising, minus the "back after a break" crowd when the squad line covers them. */
  listed: string[];
};

const BAND_ORDER: SpikeBand[] = ["spike", "rising", "low", "in_line", "building"];

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : 0;
};

export function summarizeTeamSpikes(players: SpikePlayer[]): SpikeTeamSummary {
  const counts = Object.fromEntries(BAND_ORDER.map((b) => [b, 0])) as Record<SpikeBand, number>;
  for (const p of players) counts[p.spike.band]++;
  const judgedPlayers = players.filter((p) => p.spike.band !== "building");
  const judged = judgedPlayers.length;

  const back = judgedPlayers.filter((p) => p.spike.returnFromBreak);
  const squadReturn = judged > 0 && back.length / judged >= 0.5
    ? { daysOff: median(back.map((p) => p.spike.returnFromBreak!.daysOff)), players: back.length }
    : null;

  const rank = (p: SpikePlayer) => BAND_ORDER.indexOf(p.spike.band);
  const flagged = judgedPlayers.filter((p) => p.spike.band === "spike" || p.spike.band === "rising").sort((a, b) => rank(a) - rank(b));
  // With the squad line on, a "back after a break" player is covered by it — list only those beyond it.
  const listed = (squadReturn ? flagged.filter((p) => !p.spike.returnFromBreak) : flagged).map((p) => p.playerId);

  let headline: SpikeTeamSummary["headline"];
  if (judged === 0) {
    headline = { en: "Not enough sessions yet to judge load spikes.", is: "Ekki nógu margar æfingar enn til að meta álagsspike." };
  } else if (squadReturn) {
    const others = listed.length;
    headline = {
      en: `The squad is back after ${squadReturn.daysOff} days off — the next 3–4 weeks are a build-up, so a normal week reads as a jump.${others ? ` ${others} player${others > 1 ? "s" : ""} beyond that.` : ""}`,
      is: `Liðið er komið aftur eftir ${squadReturn.daysOff} daga hlé — næstu 3–4 vikur eru uppbygging, svo venjuleg vika les sem stökk.${others ? ` ${others} leikm. umfram það.` : ""}`,
    };
  } else if (counts.spike > 0) {
    const top = judgedPlayers.filter((p) => p.spike.band === "spike");
    const lead = top[0].spike.drivers[0];
    headline = {
      en: `${counts.spike} player${counts.spike > 1 ? "s" : ""} with a load spike beyond their own usual swing${lead ? ` — mostly ${spikeMetricLabel(lead).en}` : ""}.`,
      is: `${counts.spike} leikm. með álagsspike umfram eigin sveiflu${lead ? ` — mest ${spikeMetricLabel(lead).is}` : ""}.`,
    };
  } else if (counts.rising > 0) {
    headline = {
      en: `No spikes. ${counts.rising} player${counts.rising > 1 ? "s" : ""} rising — watch the next sessions.`,
      is: `Engin spike. ${counts.rising} leikm. á uppleið — fylgstu með næstu æfingum.`,
    };
  } else {
    headline = { en: "No load spikes — the squad is in line with its usual weeks.", is: "Engin álagsspike — liðið er í takt við venjulegar vikur." };
  }

  return { judged, counts, squadReturn, headline, listed };
}
