/** Rules for taking back a verified Academic Mate's verification. Plain functions, so the server and the screen agree. */
export const REVOKE_REASON_MIN = 10;
export const REVOKE_REASON_MAX = 1000;

/** What goes into the history record, so the mate and other admins can tell a withdrawal from an ordinary rejection. */
export const REVOKE_NOTE_PREFIX = "Verification withdrawn: ";

export type RevokeReason = { ok: true; reason: string } | { ok: false; error: string };

/** A written reason is required: it is shown to the mate and kept in the audit trail. */
export function checkRevokeReason(value: unknown): RevokeReason {
  if (typeof value !== "string") return { ok: false, error: "Write the reason for withdrawing verification." };
  const reason = value.replace(/\r\n/g, "\n").trim();
  if (reason.length < REVOKE_REASON_MIN) return { ok: false, error: `Give a reason of at least ${REVOKE_REASON_MIN} characters. The Academic Mate will read it.` };
  if (reason.length > REVOKE_REASON_MAX) return { ok: false, error: `The reason cannot be longer than ${REVOKE_REASON_MAX} characters.` };
  return { ok: true, reason };
}

/** The history note for a withdrawal. */
export function revokeNote(reason: string): string {
  return `${REVOKE_NOTE_PREFIX}${reason}`;
}
