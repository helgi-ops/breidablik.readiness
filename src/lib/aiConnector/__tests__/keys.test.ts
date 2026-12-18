import { describe, expect, it, vi } from "vitest";
import { withoutTexts } from "../tools";
import { hashKey, keyFromHeader, looksLikeKey, newKey, playerCodes, playerLabels, scrubNames } from "../keys";

vi.mock("server-only", () => ({}));

describe("free text stays home", () => {
  it("session names are replaced in every string of an answer", () => {
    const body = { facts: ["Mon — MD-3 Jón tæpur: about 0.4 match"], s: [{ n: 2 }] };
    expect(withoutTexts(body, ["MD-3 Jón tæpur", ""], "the planned session")).toEqual({ facts: ["Mon — the planned session: about 0.4 match"], s: [{ n: 2 }] });
  });
});

describe("connector keys", () => {
  it("a new key: our shape, hash stored, last 4 as the hint", () => {
    const k = newKey();
    expect(looksLikeKey(k.key)).toBe(true);
    expect(k.hash).toBe(hashKey(k.key));
    expect(k.hash).toHaveLength(64);
    expect(k.hint).toBe(k.key.slice(-4));
    expect(newKey().key).not.toBe(k.key);
  });

  it("reads only our keys from the header (a Supabase session JWT is not one)", () => {
    const k = newKey().key;
    expect(keyFromHeader(`Bearer ${k}`)).toBe(k);
    expect(keyFromHeader(`bearer ${k}`)).toBe(k);
    expect(keyFromHeader("Bearer eyJhbGciOiJIUzI1NiJ9.e30.x")).toBeNull();
    expect(keyFromHeader(k)).toBeNull();
    expect(keyFromHeader(null)).toBeNull();
  });

  it("player codes: stable, different per team, never the name", () => {
    const a = playerCodes("team-1", ["p1", "p2", "p3"]);
    expect(a).toEqual(playerCodes("team-1", ["p3", "p1", "p2"]));
    expect(new Set(Object.values(a)).size).toBe(3);
    expect(a.p1).toMatch(/^P-[0-9A-F]{4,}$/);
    expect(playerCodes("team-2", ["p1"]).p1).not.toBe(a.p1);
    const names = { p1: "Jón Jónsson", p2: "Anna Sigurðardóttir" };
    expect(playerLabels("team-1", names, true).p1).toBe("Jón Jónsson");
    expect(playerLabels("team-1", names, false).p1).toBe(a.p1);
  });

  it("scrubs names left in a text when names are off", () => {
    const names = { p1: "Jón Jónsson", p2: "Anna Jónsson" };
    const labels = { p1: "P-AAAA", p2: "P-BBBB" };
    expect(scrubNames("Jón Jónsson and Anna Jónsson are short", names, labels)).toBe("P-AAAA and P-BBBB are short");
    // A first name alone goes to its code; a shared surname cannot say who, so it goes to "a player".
    expect(scrubNames("Jón ran less than Jónsson", names, labels)).toBe("P-AAAA ran less than a player");
    expect(scrubNames("Jónas played", names, labels)).toBe("Jónas played");
  });
});
