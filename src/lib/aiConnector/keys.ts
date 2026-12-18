/**
 * Read keys for the team's AI connector (roadmap 2027 item 6). A key is `mpk_` + 32 random bytes (base64url); only its
 * SHA-256 hash is stored, with the last 4 characters as a hint so the coach can tell keys apart. Pure (node crypto).
 *
 * Player codes: unless the team shares names, each player goes out as a stable code made from the team and player ids
 * (the same code every time, different in every team), so the coach can read the AI's answer against the code list on
 * the connector page and the AI provider never gets a name.
 */
import { createHash, randomBytes } from "node:crypto";

export const KEY_PREFIX = "mpk_";
export const KEY_DAYS = [30, 90, 180] as const;
export type KeyDays = (typeof KEY_DAYS)[number];
/** Active keys a team may hold at once. */
export const MAX_ACTIVE_KEYS = 10;

export const hashKey = (key: string): string => createHash("sha256").update(key, "utf8").digest("hex");

export function newKey(): { key: string; hash: string; hint: string } {
  const key = `${KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
  return { key, hash: hashKey(key), hint: key.slice(-4) };
}

/** A string shaped like one of our keys (the prefix and 43 base64url characters). */
export const looksLikeKey = (s: string | null | undefined): s is string => !!s && /^mpk_[A-Za-z0-9_-]{43}$/.test(s);

/** The key from an `Authorization: Bearer …` header, if it is one of ours. */
export function keyFromHeader(auth: string | null | undefined): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(auth ?? "");
  return m && looksLikeKey(m[1]) ? m[1] : null;
}

const code = (teamId: string, playerId: string, len: number) =>
  `P-${createHash("sha256").update(`${teamId}:${playerId}`, "utf8").digest("hex").slice(0, len).toUpperCase()}`;

/** Stable code per player in this team; longer where two would collide. */
export function playerCodes(teamId: string, playerIds: ReadonlyArray<string>): Record<string, string> {
  const ids = [...new Set(playerIds)];
  const out: Record<string, string> = {};
  let len = 4;
  for (;;) {
    const seen = new Map<string, number>();
    for (const id of ids) { const c = code(teamId, id, len); out[id] = c; seen.set(c, (seen.get(c) ?? 0) + 1); }
    if ([...seen.values()].every((n) => n === 1) || len >= 12) return out;
    len += 2;
  }
}

/** The label each player goes out with: the name when the team shares names, else the code. */
export function playerLabels(teamId: string, names: Record<string, string>, shareNames: boolean, extraIds: ReadonlyArray<string> = []): Record<string, string> {
  const codes = playerCodes(teamId, [...Object.keys(names), ...extraIds]);
  const out: Record<string, string> = {};
  for (const [id, c] of Object.entries(codes)) out[id] = shareNames && names[id] ? names[id] : c;
  return out;
}

/**
 * Belt and braces for the no-names setting: every player name (full name and each part of 3+ letters that is unique
 * to one player) still left in a text is replaced with that player's code. The tools never write names into text,
 * but engine texts may change later.
 */
export function scrubNames(text: string, names: Record<string, string>, labels: Record<string, string>): string {
  let out = text;
  const full = Object.entries(names).filter(([, n]) => n && n.trim().length >= 3).sort((a, b) => b[1].length - a[1].length);
  for (const [id, n] of full) out = out.split(n).join(labels[id] ?? "a player");
  const parts = new Map<string, string[]>();
  for (const [id, n] of full) for (const p of n.split(/\s+/).filter((x) => x.length >= 3)) parts.set(p, [...(parts.get(p) ?? []), id]);
  for (const [p, ids] of [...parts.entries()].sort((a, b) => b[0].length - a[0].length)) {
    const re = new RegExp(`(?<![\\p{L}])${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "gu");
    out = out.replace(re, ids.length === 1 ? labels[ids[0]] ?? "a player" : "a player");
  }
  return out;
}
