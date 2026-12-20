/** How long after sending a person may still change a message. */
export const MESSAGE_EDIT_WINDOW_MS = 15 * 60_000;

export type EditCheckInput = {
  /** Who is asking to edit. */
  userId: string;
  senderUserId: string;
  createdAt: Date;
  now: number;
  /** Why messaging is closed or paused, if it is. Editing follows the same rule as sending. */
  conversationClosed: boolean;
};

export type EditCheck = { ok: true } | { ok: false; status: 403 | 409; error: string };

/** Whether this person may change this message right now. Pure so the same rule can be tested and shown in the UI. */
export function checkMessageEdit({ userId, senderUserId, createdAt, now, conversationClosed }: EditCheckInput): EditCheck {
  if (userId !== senderUserId) return { ok: false, status: 403, error: "You can only edit your own messages." };
  if (conversationClosed) return { ok: false, status: 403, error: "Messaging is closed, so messages can no longer be edited." };
  if (now - createdAt.getTime() > MESSAGE_EDIT_WINDOW_MS) {
    return { ok: false, status: 409, error: `Messages can only be edited for ${MESSAGE_EDIT_WINDOW_MS / 60_000} minutes after they are sent.` };
  }
  return { ok: true };
}

/** For the UI: milliseconds left to edit (0 or less means the time has passed). */
export function editTimeLeftMs(createdAt: string, now: number): number {
  const sent = new Date(createdAt).getTime();
  return Number.isNaN(sent) ? 0 : sent + MESSAGE_EDIT_WINDOW_MS - now;
}
