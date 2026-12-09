/**
 * Rest times as the gym screens say them (the coach's call, 2026-12-09: rests on the Gym by goal TV, then on the
 * main TV too). One wording for both screens. Pure; no engine imports, so the screens' client code can use it.
 *
 * A block done in rounds (French contrast, contrast pair, power contrast, superset): each exercise in the round rests
 * the same short step before the next one, and the round's last exercise carries the rest between rounds
 * (structureBuilders.ts `asComplex`). Said once on the block: "3 rounds · 30 s between exercises · 3 min between
 * rounds". The round ends at the first exercise whose rest differs from the step; an exercise after it (e.g. a goal
 * plan's added lift) is done after the rounds and keeps its own rest.
 */
export type RestLang = "EN" | "IS";

/** A rest as the screen says it: "30s" → "30 s", "2-3 min" → "2–3 min"; Icelandic "sek" / "mín". Null when empty. */
export function restSpoken(raw: string | null | undefined, lang: RestLang): string | null {
  const r = (raw ?? "").trim();
  if (!r) return null;
  const t = r.replace(/\s*-\s*/g, "–").replace(/(\d)\s*(s|sec|secs)\b/gi, "$1 s").replace(/(\d)\s*(min|mins)\b/gi, "$1 min");
  return lang === "IS" ? t.replace(/(\d) s\b/g, "$1 sek").replace(/(\d) min\b/g, "$1 mín").replace(/\./g, ",") : t;
}

/** "rest 90 s" / "hvíld 90 sek". Null when empty. */
export function restLabel(raw: string | null | undefined, lang: RestLang): string | null {
  const r = restSpoken(raw, lang);
  return r ? (lang === "IS" ? `hvíld ${r}` : `rest ${r}`) : null;
}

/** The longest rest a written rest allows, in seconds ("20-30s" → 30, "2-3 min" → 180, "90s" → 90). Null if unread. */
export function restUpperSeconds(raw: string | null | undefined): number | null {
  const m = String(raw ?? "").trim().match(/^(\d+(?:[.,]\d+)?)\s*(?:[-–]\s*(\d+(?:[.,]\d+)?))?\s*(s|sec|secs|min|mins)\b/i);
  if (!m) return null;
  const n = Number((m[2] ?? m[1]).replace(",", "."));
  return /^min/i.test(m[3]) ? n * 60 : n;
}

export type RoundsRest = { rounds: number; step: string; between: string; end: number };

/**
 * The rounds a block's rests describe, or null (each exercise then says its own rest). Needs two exercises or more
 * and a rest that changes after the first (the round's end). `shortStep`: the step must be 30 s or less (for blocks
 * whose method is not known, e.g. a sent session: two straight-set lifts resting 90 s each are not rounds).
 */
export function roundsFromRests(items: { rest: string | null | undefined; sets: number | string | null | undefined }[], opts: { shortStep?: boolean } = {}): RoundsRest | null {
  if (items.length < 2) return null;
  const key = (i: number) => restSpoken(items[i].rest, "EN");
  const step = key(0);
  if (!step) return null;
  if (opts.shortStep) {
    const s = restUpperSeconds(items[0].rest);
    if (s == null || s > 30) return null;
  }
  const end = items.findIndex((_, i) => i > 0 && key(i) !== step);
  if (end < 0 || !key(end)) return null;
  const rounds = Math.max(0, ...items.slice(0, end + 1).map((it) => Number(it.sets) || 0));
  return { rounds, step: String(items[0].rest), between: String(items[end].rest), end };
}

/** "3 rounds · 30 s between exercises · 3 min between rounds" / "3 hringir · 30 sek milli æfinga · 3 mín milli hringja". */
export function roundsLine(r: RoundsRest, lang: RestLang): string {
  const isIS = lang === "IS";
  const step = restSpoken(r.step, lang);
  const between = restSpoken(r.between, lang);
  return [
    r.rounds > 0 ? (isIS ? `${r.rounds} ${r.rounds === 1 ? "hringur" : "hringir"}` : `${r.rounds} round${r.rounds === 1 ? "" : "s"}`) : null,
    step ? (isIS ? `${step} milli æfinga` : `${step} between exercises`) : null,
    between ? (isIS ? `${between} milli hringja` : `${between} between rounds`) : null,
  ].filter(Boolean).join(" · ");
}
