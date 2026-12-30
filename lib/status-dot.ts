/**
 * One place that decides which colour a person's status dot is.
 *
 * - The colours themselves live in `app/globals.css` as `--color-status-*` tokens. To change one (say graduates move
 *   to purple), change that single line; every dot in the app follows.
 * - Which status gets which tone lives here, with the wording used for hover text and screen readers.
 *
 * Tailwind finds the class names below as plain strings, so keep them spelled out in full.
 */
export type StatusTone = "active" | "graduate" | "awaiting" | "inactive" | "suspended" | "paused";

export const STATUS_TONES: readonly StatusTone[] = ["active", "awaiting", "graduate", "inactive", "suspended", "paused"];

export const STATUS_TONE_CLASS: Record<StatusTone, string> = {
  active: "bg-status-active",
  graduate: "bg-status-graduate",
  awaiting: "bg-status-awaiting",
  inactive: "bg-status-inactive",
  suspended: "bg-status-suspended",
  paused: "bg-status-paused",
};

/** The ring around an avatar photo, the same colour as the dot. */
export const STATUS_TONE_RING: Record<StatusTone, string> = {
  active: "ring-status-active",
  graduate: "ring-status-graduate",
  awaiting: "ring-status-awaiting",
  inactive: "ring-status-inactive",
  suspended: "ring-status-suspended",
  paused: "ring-status-paused",
};

export const STATUS_TONE_LABEL: Record<StatusTone, string> = {
  active: "Active",
  graduate: "Graduate",
  awaiting: "Awaiting graduation",
  inactive: "Inactive",
  suspended: "Suspended",
  paused: "Messaging paused",
};

/** What each tone means, for the key shown in Help. */
export const STATUS_TONE_MEANING: Record<StatusTone, string> = {
  active: "Currently studying and active on TXMate.",
  awaiting: "Has finished the programme and is waiting to graduate.",
  graduate: "Has graduated.",
  inactive: "Not currently active on TXMate.",
  suspended: "Temporarily restricted by TXMate.",
  paused: "Shown in chats only: messaging is paused or closed in that conversation. The ring around the photo still shows the person's own status.",
};

const STUDENT_STATUS_LABEL: Record<string, string> = { ACTIVE: "Active", COMPLETED: "Awaiting graduation", GRADUATED: "Graduated", SUSPENDED: "Suspended", WITHDRAWN: "Withdrawn" };

/** The words for a student record's status, as shown next to a dot. */
export function studentStatusLabel(status: string | null | undefined): string {
  return (status && STUDENT_STATUS_LABEL[status]) || STUDENT_STATUS_LABEL.ACTIVE;
}

/** A student record's status. */
export function studentStatusTone(status: string | null | undefined): StatusTone {
  switch (status) {
    case "GRADUATED": return "graduate";
    case "COMPLETED": return "awaiting";
    case "SUSPENDED": return "suspended";
    case "WITHDRAWN": return "inactive";
    default: return "active";
  }
}

/**
 * An Academic Mate: the profile's own state wins (an inactive or suspended mate is shown as such, whatever their
 * studies), otherwise it follows the student record behind it.
 */
export function mateStatusTone(mateStatus: string | null | undefined, studentStatus?: string | null): StatusTone {
  if (mateStatus === "SUSPENDED") return "suspended";
  if (mateStatus === "INACTIVE") return "inactive";
  return studentStatusTone(studentStatus);
}

/**
 * The dot beside a person in a chat. While messaging in that conversation is paused or closed, the dot shows the paused
 * colour instead of the person's status, so the state is visible at a glance; it returns to their status when messaging reopens.
 */
export function chatDotTone(personTone: StatusTone, messagingPaused: boolean): StatusTone {
  return messagingPaused ? "paused" : personTone;
}

/** Whether a conversation's messaging is paused or closed, from the fields the messages list already has. */
export function conversationMessagingPaused(item: { studentMessagingEnabled: boolean; arrangementStatus: string }): boolean {
  return !item.studentMessagingEnabled || item.arrangementStatus === "COMPLETED" || item.arrangementStatus === "CANCELLED" || item.arrangementStatus === "EXPIRED";
}

export function isStatusTone(value: unknown): value is StatusTone {
  return typeof value === "string" && (STATUS_TONES as readonly string[]).includes(value);
}
