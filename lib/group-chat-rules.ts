/**
 * Pure rules for group chats. Nothing here touches the database or the clock, so the API routes, the screens and the
 * tests all use the same answers.
 *
 * A group chat belongs to one session group: the students who booked the same slot with one Academic Mate. Only the
 * Academic Mate starts it. It stays open while any session in the group is still ahead of us, then becomes read-only.
 */

export const GROUP_CHAT_MIN_STUDENTS = 2;
export const GROUP_MESSAGE_MAX_LENGTH = 4000;
/** One person cannot flood a chat that notifies many others. */
export const GROUP_MESSAGE_RATE_LIMIT = { limit: 20, windowMs: 60_000 };

export type GroupChatRole = "ACADEMIC_MATE" | "STUDENT";

const LIVE_SESSION_STATUSES = ["SCHEDULED", "IN_PROGRESS"] as const;

/** Whether a session counts as still ahead of us. */
export const isLiveSessionStatus = (status: string): boolean => (LIVE_SESSION_STATUSES as readonly string[]).includes(status);

/** A chat is open while at least one session in its group is scheduled or in progress. */
export function groupChatIsOpen(sessionStatuses: readonly string[]): boolean {
  return sessionStatuses.some(isLiveSessionStatus);
}

/** Why the Academic Mate cannot start a chat for this group, or null when they can. */
export function startChatBlockedReason(input: { hasChat: boolean; liveStudents: number; open: boolean }): string | null {
  if (input.hasChat) return "This group already has a chat.";
  if (!input.open) return "This group's sessions are finished, so a chat can no longer be started.";
  if (input.liveStudents < GROUP_CHAT_MIN_STUDENTS) return `A group chat needs at least ${GROUP_CHAT_MIN_STUDENTS} students.`;
  return null;
}

/** The platform only suggests a chat. It never starts one. */
export function shouldSuggestGroupChat(input: { hasChat: boolean; liveStudents: number; open: boolean }): boolean {
  return startChatBlockedReason(input) === null;
}

export type BodyCheck = { ok: true; body: string } | { ok: false; status: 400; error: string };

/** The text rules shared by sending and editing: trimmed, not empty, not too long. */
export function cleanGroupBody(raw: string): BodyCheck {
  const body = raw.trim();
  if (!body) return { ok: false, status: 400, error: "A message cannot be empty." };
  if (body.length > GROUP_MESSAGE_MAX_LENGTH) return { ok: false, status: 400, error: `Messages must be ${GROUP_MESSAGE_MAX_LENGTH} characters or fewer.` };
  return { ok: true, body };
}

/**
 * Whether this person can write in the chat at all right now. Editing follows the same rule as sending
 * (see `checkMessageEdit`), so the two never disagree.
 */
export function groupWritingClosedFor(input: { role: GroupChatRole; open: boolean; studentsCanPost: boolean }): boolean {
  return !input.open || (input.role === "STUDENT" && !input.studentsCanPost);
}

export type PostInput = {
  role: GroupChatRole;
  open: boolean;
  studentsCanPost: boolean;
  announcement: boolean;
  body: string;
};
export type PostCheck = { ok: true; body: string } | { ok: false; status: 400 | 403 | 409; error: string };

/** Whether this person may post this message right now. Returns the cleaned text when they can. */
export function checkGroupPost(input: PostInput): PostCheck {
  const cleaned = cleanGroupBody(input.body);
  if (!cleaned.ok) return cleaned;
  const body = cleaned.body;
  if (!input.open) return { ok: false, status: 409, error: "This group's sessions are finished. The chat is closed, but you can still read it." };
  if (input.announcement && input.role !== "ACADEMIC_MATE") return { ok: false, status: 403, error: "Only the Academic Mate can post announcements." };
  if (input.role === "STUDENT" && !input.studentsCanPost) return { ok: false, status: 403, error: "The Academic Mate has limited this chat to announcements. You can still read it." };
  return { ok: true, body };
}

/**
 * One notice per person for each stretch of unread messages, so a busy chat does not fill their notifications.
 * `since` is when they last opened the chat (or null if they never have); opening it starts a new stretch.
 */
export function groupChatNoticeKey(chatId: string, userId: string, since: Date | null): string {
  return `group-chat:${chatId}:${userId}:${since ? since.getTime() : 0}`;
}

/** Announcements and mentions always notify, so each one has its own key instead of sharing the unread stretch. */
export const groupAnnouncementNoticeKey = (messageId: string, userId: string) => `group-announcement:${messageId}:${userId}`;
export const groupMentionNoticeKey = (messageId: string, userId: string) => `group-mention:${messageId}:${userId}`;

/** Which notice one recipient gets: an announcement wins over a mention, and a mention wins over an ordinary message. */
export function groupNoticeKind(announcement: boolean, mentioned: boolean): "announcement" | "mention" | "message" {
  return announcement ? "announcement" : mentioned ? "mention" : "message";
}

/** The notice text shows a short, single-line preview. */
export function messagePreview(body: string, max = 120): string {
  const compact = body.replace(/\s+/g, " ").trim();
  return compact.length > max ? `${compact.slice(0, max - 1)}…` : compact;
}
