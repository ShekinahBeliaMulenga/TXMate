import type { OnceNotification } from "@/lib/notify";
import { formatClock, formatSessionDate } from "@/lib/chat/time";

const REQUESTS_URL = "/student/requests";

/**
 * The notice a student gets when an Academic Mate answers their request without booking a session. (An accepted request
 * that books a session already sends its own "session scheduled" notice.) One answer, one notice: the key is the
 * request's id, so a retry cannot send it twice.
 */
export function requestAnswerNotification(input: { userId: string; requestId: string; answer: "DECLINED" | "ACCEPTED_UNBOOKED"; courseLabel: string; mateName?: string }): OnceNotification {
  const declined = input.answer === "DECLINED";
  const who = input.mateName?.trim() || "Your Academic Mate";
  return {
    userId: input.userId,
    dedupeKey: `request-${declined ? "declined" : "accepted"}:${input.requestId}`,
    type: declined ? "REQUEST_DECLINED" : "REQUEST_ACCEPTED",
    title: declined ? `${who} declined your request` : `${who} accepted your request`,
    body: declined
      ? `${who} declined your request for ${input.courseLabel}. You can ask another Academic Mate or send a new request for a different time.`
      : `${who} accepted your request for ${input.courseLabel}. The session will be booked separately, so check Sessions and your chat for the time.`,
    url: REQUESTS_URL,
    data: { requestId: input.requestId },
  };
}

/**
 * The notice a student gets when an Academic Mate accepts a request and the session is booked with it. It names the
 * Academic Mate, the course and the time, so the student does not have to open the app to find out what was agreed.
 */
export function sessionBookedNotice(input: { mateName: string; courseLabel: string; start: Date; end: Date; recurring: boolean; extraSessions: number }): { title: string; body: string } {
  const who = input.mateName.trim() || "Your Academic Mate";
  const when = `${formatSessionDate(input.start.toISOString())}, until ${formatClock(input.end.toISOString())}`;
  if (!input.recurring) {
    return {
      title: `${who} accepted your request`,
      body: `${who} accepted your request for ${input.courseLabel}. Your session is on ${when}. The meeting place is still to be agreed, so message ${who} to settle it.`,
    };
  }
  const more = input.extraSessions > 0
    ? ` ${input.extraSessions} more ${input.extraSessions === 1 ? "session is" : "sessions are"} booked in the next 30 days.`
    : "";
  return {
    title: `${who} accepted your weekly arrangement`,
    body: `${who} accepted your weekly arrangement for ${input.courseLabel}. Your first session is on ${when}.${more} TXMate adds later sessions as they come into range. The meeting place is still to be agreed in your chat.`,
  };
}
