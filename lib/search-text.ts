/** Lower-case and without accents, so "jose" finds "José". */
export const fold = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();

/** The words of a search, folded. Empty when there is nothing to search for. */
export const searchTokens = (query: string) => fold(query).split(/\s+/).filter(Boolean);

/** True when every word of the query appears somewhere in the text, in any order. An empty query matches everything. */
export function matchesAllTokens(text: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const haystack = fold(text);
  return tokens.every((token) => haystack.includes(token));
}

/**
 * How well a text matches a query, for ordering results. Higher is better, 0 means no match.
 * A name that starts with the query beats one that has a word starting with it, which beats one that merely contains it.
 */
export function matchScore(text: string, tokens: string[]): number {
  if (tokens.length === 0) return 1;
  const haystack = fold(text);
  if (!tokens.every((token) => haystack.includes(token))) return 0;
  const words = haystack.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  let score = 1;
  for (const token of tokens) {
    if (haystack.startsWith(token)) score += 3;
    else if (words.some((word) => word.startsWith(token))) score += 2;
  }
  return score;
}
