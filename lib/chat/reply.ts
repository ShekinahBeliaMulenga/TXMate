/** The part of a replied-to message the screen needs to show a quote. */
export type ReplyRef = { id: string; senderUserId: string; body: string };

export const REPLY_PREVIEW_LENGTH = 160;

/** A short, single-line version of a message for quoting. */
export function replyPreviewText(body: string): string {
  const text = body.replace(/\s+/g, " ").trim();
  return text.length > REPLY_PREVIEW_LENGTH ? `${text.slice(0, REPLY_PREVIEW_LENGTH - 1)}\u2026` : text;
}

export const toReplyRef = (row: { id: string; senderUserId: string; body: string } | null | undefined): ReplyRef | null =>
  row ? { id: row.id, senderUserId: row.senderUserId, body: replyPreviewText(row.body) } : null;

/** Reads the optional `replyToId` of a send request. Anything that is not a plain id is rejected, never ignored. */
export function parseReplyToId(value: unknown): { ok: true; id: string | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, id: null };
  if (typeof value !== "string") return { ok: false };
  const id = value.trim();
  if (!id || id.length > 100) return { ok: false };
  return { ok: true, id };
}
