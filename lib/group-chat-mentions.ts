export type Mentionable = { userId: string; name: string };

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const WORD = "\\p{L}\\p{N}_";

/** A pattern for "@Name" as a whole mention: not glued to a word before it, and not continued by a letter after it. */
function mentionPattern(names: string[], flags: string) {
  const alternatives = [...new Set(names.map((name) => name.trim()).filter(Boolean))]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);
  if (alternatives.length === 0) return null;
  return new RegExp(`(?<![${WORD}])@(?:${alternatives.join("|")})(?![${WORD}])`, flags);
}

/** The people a message mentions by "@Name", never the sender. The server uses this, so a client cannot notify anyone it did not name in the text. */
export function findMentions(body: string, people: Mentionable[], senderUserId: string): string[] {
  const found = new Set<string>();
  for (const person of people) {
    if (person.userId === senderUserId) continue;
    const pattern = mentionPattern([person.name], "iu");
    if (pattern && pattern.test(body)) found.add(person.userId);
  }
  return [...found];
}

export type MentionPart = { text: string; mention: boolean };

/** Splits a message into plain text and mentions, so the screen can highlight the mentions. */
export function splitMentions(body: string, names: string[]): MentionPart[] {
  const pattern = mentionPattern(names, "giu");
  if (!pattern) return [{ text: body, mention: false }];
  const parts: MentionPart[] = [];
  let last = 0;
  for (const match of body.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (start > last) parts.push({ text: body.slice(last, start), mention: false });
    parts.push({ text: match[0], mention: true });
    last = start + match[0].length;
  }
  if (last < body.length) parts.push({ text: body.slice(last), mention: false });
  return parts.length > 0 ? parts : [{ text: body, mention: false }];
}

/** The text being typed after an "@" at the cursor, or null when the cursor is not inside a mention. */
export function activeMentionQuery(text: string, cursor: number): { start: number; query: string } | null {
  const before = text.slice(0, cursor);
  const at = before.lastIndexOf("@");
  if (at < 0) return null;
  if (at > 0 && /[\p{L}\p{N}_]/u.test(before[at - 1])) return null;
  const query = before.slice(at + 1);
  if (query.length > 40 || /[\n]/.test(query)) return null;
  return { start: at, query };
}
