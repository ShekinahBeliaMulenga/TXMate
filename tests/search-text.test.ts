import { describe, expect, test } from "bun:test";
import { fold, matchScore, matchesAllTokens, searchTokens } from "@/lib/search-text";

describe("search text", () => {
  test("ignores case and accents", () => {
    expect(fold("José")).toBe("jose");
    expect(matchesAllTokens("José Mwansa", searchTokens("JOSE mwa"))).toBe(true);
  });
  test("every word must match, in any order", () => {
    expect(matchesAllTokens("Calculus I group", searchTokens("group calc"))).toBe(true);
    expect(matchesAllTokens("Calculus I group", searchTokens("physics"))).toBe(false);
  });
  test("an empty search matches everything", () => {
    expect(searchTokens("   ")).toEqual([]);
    expect(matchesAllTokens("anything", [])).toBe(true);
  });
  test("a name that starts with the query ranks above one that only contains it", () => {
    const tokens = searchTokens("ayana");
    expect(matchScore("Ayana Phiri", tokens)).toBeGreaterThan(matchScore("Mayana", tokens));
    expect(matchScore("Cecilia Ayana", tokens)).toBeGreaterThan(matchScore("Mayana", tokens));
    expect(matchScore("Bob", tokens)).toBe(0);
  });
});
