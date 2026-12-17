/**
 * Find or make a drill from its definition (drillSpec), and tie Catapult periods to it. Team-scoped: every read and write is
 * filtered to one team, which the caller has checked.
 */
import type { DrillMatch, PeriodGroup } from "@/lib/micropulse/drillActuals";
import { normPeriodName } from "@/lib/micropulse/drillActuals/names";
import { parseNamedSet } from "./drillCatalogue";
import { cardSpec, codeFor, drillRow, findSameDrill, setNumbers, specFromPeriodName, specKey, type DrillSpec, type LibraryCard } from "./drillSpec";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- accept any Supabase client (admin or server)
type Sb = any;

const CARD_COLS = "id, drill_code, drill_name, category, drill_format, field_length_m, field_width_m, transfer_areas, source, deleted_at";
type Card = LibraryCard & { source: string | null; deleted_at: string | null };
export type MadeDrill = { id: string; code: string | null; name: string };

/** What the quick form needs to show the same answer as the server gives: the coded drills, and every code ever used. */
export async function quickDrillLibrary(sb: Sb, teamId: string): Promise<{ cards: LibraryCard[]; usedCodes: string[] }> {
  const all = await teamCards(sb, teamId);
  return { cards: all.filter(inCatalogue), usedCodes: all.map((c) => c.drill_code).filter((c): c is string => !!c) };
}
/** Only drills with a code are in the catalogue: an older drill without one may be another game on the same pitch. */
const inCatalogue = (c: Card) => !c.deleted_at && !!c.drill_code && c.source !== "seed";

/** The team's drills, deleted ones too: a code is never given twice. Throws when it cannot be read (never a guess). */
async function teamCards(sb: Sb, teamId: string): Promise<Card[]> {
  const out: Card[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("drill_library").select(CARD_COLS).eq("team_id", teamId).order("id", { ascending: true }).range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as Card[]));
    if (!data || data.length < 1000) return out;
  }
}

const made = (c: LibraryCard): MadeDrill => ({ id: c.id, code: c.drill_code, name: c.drill_name ?? "" });

/**
 * The team's drill with this definition, made when there is none. `source` "catapult" = made by the sync from a period
 * name: then a drill the coach has deleted is not made again (returns null).
 */
export async function ensureDrill(
  sb: Sb,
  teamId: string,
  spec: DrillSpec,
  opts: { source: "coach" | "catapult"; createdBy?: string | null; code?: string | null; sets?: number | null; description?: string | null; extraCards?: LibraryCard[] },
): Promise<{ drill: MadeDrill; created: boolean } | null> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const cards = await teamCards(sb, teamId);
    const same = findSameDrill(spec, [...(opts.extraCards ?? []), ...cards.filter(inCatalogue)]);
    if (same) return { drill: made(same), created: false };
    if (opts.source === "catapult" && cards.some((c) => c.deleted_at && c.source === "catapult" && sameSpec(c, spec))) return null;
    const code = codeFor(spec, cards.map((c) => c.drill_code), opts.code);
    if (!code) return null;
    const { data, error } = await sb.from("drill_library").insert({
      ...drillRow(spec, code, opts.sets ?? null),
      team_id: teamId, owner_type: "team", owner_coach_id: null, source: opts.source, created_by: opts.createdBy ?? null, description: opts.description ?? null,
    }).select("id, drill_code, drill_name").single();
    if (!error && data) return { drill: made(data as LibraryCard), created: true };
    // Someone took the code in the meantime: read again and take the next one.
    if (error?.code !== "23505") throw new Error(error?.message ?? "Could not save the drill");
  }
  throw new Error("Could not find a free code");
}

const sameSpec = (c: LibraryCard, spec: DrillSpec): boolean => { const x = cardSpec(c); return !!x && specKey(x) === specKey(spec); };

/**
 * Periods whose name is a whole definition ("SSG 6v6 40x30 L1") and that no code or planned drill already claims → their
 * drill, made when the library does not have it. `planned` = the names of the drills in that day's session: a period named
 * after one of them belongs to it. Returns period → match for matchPeriodsToItems.
 */
export async function drillsFromPeriodNames(
  sb: Sb,
  teamId: string,
  dateISO: string,
  groups: PeriodGroup[],
  opts: { taken: Set<string>; planned: string[]; itemDrillIds: string[] },
): Promise<Map<string, DrillMatch>> {
  const out = new Map<string, DrillMatch>();
  const plannedNorms = new Set(opts.planned.map(normPeriodName).filter(Boolean));
  const bySpec = new Map<string, { spec: DrillSpec; code: string | null; groups: PeriodGroup[] }>();
  for (const g of [...groups].sort((a, b) => a.order - b.order)) {
    if (opts.taken.has(g.norm) || plannedNorms.has(g.norm) || plannedNorms.has(normPeriodName(parseNamedSet(g.periodName)?.base ?? ""))) continue;
    const r = specFromPeriodName(g.periodName);
    const key = r && specKey(r.spec);
    if (!r || !key) continue;
    const hit = bySpec.get(key) ?? { spec: r.spec, code: r.code, groups: [] };
    hit.groups.push(g);
    bySpec.set(key, hit);
  }
  if (!bySpec.size) return out;

  let extraCards: LibraryCard[] = [];
  if (opts.itemDrillIds.length) {
    const { data } = await sb.from("drill_library").select(CARD_COLS).in("id", opts.itemDrillIds).is("deleted_at", null);
    extraCards = (data ?? []) as LibraryCard[];
  }
  for (const { spec, code, groups: gs } of bySpec.values()) {
    const res = await ensureDrill(sb, teamId, spec, {
      source: "catapult", code, sets: gs.length, extraCards,
      description: `Made by the system from the Catapult period "${gs[0].periodName}" on ${dateISO}: kind, players and pitch are read from the name. Edit it if something is wrong.`,
    });
    if (!res) continue;
    const nos = setNumbers(gs.map((g) => g.periodName));
    gs.forEach((g, i) => out.set(g.norm, { drillId: res.drill.id, matchedBy: "name", periodName: g.periodName, boutNo: nos[i], drillCode: res.drill.code }));
  }
  return out;
}

/** Tie periods of one day to a drill by hand (matched_by "manual", which every later sync keeps); null removes it. */
export async function tiePeriods(
  sb: Sb,
  args: { teamId: string; date: string; periodNorms: string[]; drill: { id: string; code: string | null } | null; boutOf: (names: string[]) => Array<number | null> },
): Promise<{ rows: number; error: string | null }> {
  const { data, error } = await sb.from("player_drill_load").select("period_norm, period_name")
    .eq("team_id", args.teamId).eq("session_date", args.date).in("period_norm", args.periodNorms);
  if (error) return { rows: 0, error: error.message };
  const nameOf = new Map<string, string>();
  for (const r of (data ?? []) as Array<{ period_norm: string; period_name: string | null }>) if (!nameOf.has(r.period_norm)) nameOf.set(r.period_norm, r.period_name ?? r.period_norm);
  const norms = args.periodNorms.filter((n) => nameOf.has(n));
  const bouts = args.boutOf(norms.map((n) => nameOf.get(n)!));
  let rows = 0;
  for (const [i, norm] of norms.entries()) {
    const res = await sb.from("player_drill_load")
      .update({ drill_id: args.drill?.id ?? null, drill_code: args.drill?.code ?? null, matched_by: args.drill ? "manual" : null, bout_no: bouts[i] })
      .eq("team_id", args.teamId).eq("session_date", args.date).eq("period_norm", norm).select("player_id");
    if (res.error) return { rows, error: res.error.message };
    rows += (res.data ?? []).length;
  }
  return { rows, error: null };
}
