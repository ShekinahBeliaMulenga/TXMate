import { dayKey, dayLabelFormatter } from "./time";
import type { ReplyRef } from "./reply";

/** One chat message as the screen holds it. */
export type ChatMessage = { id: string; conversationId: string; senderUserId: string; body: string; createdAt: string; readAt?: string | null; editedAt?: string | null; replyTo?: ReplyRef | null };
/** The least the list needs from a message, so one-to-one and group chats share it. */
export type ListMessage = { id: string; senderUserId: string; createdAt: string };
/** What the list shows: a day heading, or a message with its position in a run from the same sender. */
export type ListItem<T extends ListMessage = ChatMessage> = { kind: "day"; key: string; label: string } | { kind: "message"; message: T; own: boolean; startsGroup: boolean; endsGroup: boolean };

/** Oldest first; the id breaks ties so the order never jumps. */
export const byTime = (a: ListMessage, b: ListMessage) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id);

/** Turns messages into rows: adds day headings and marks where each sender's run of messages starts and ends. */
export function buildListItems<T extends ListMessage = ChatMessage>(messages: T[], currentUserId: string, todayKey: string, yesterdayKey: string): ListItem<T>[] {
  const items: ListItem<T>[] = [];
  let previousDay = "";
  messages.forEach((message, index) => {
    const created = new Date(message.createdAt);
    const validDate = !Number.isNaN(created.getTime());
    const currentDay = validDate ? dayKey(created) : previousDay;
    if (validDate && currentDay !== previousDay) {
      items.push({ kind: "day", key: `day-${currentDay}`, label: currentDay === todayKey ? "Today" : currentDay === yesterdayKey ? "Yesterday" : dayLabelFormatter.format(created) });
    }
    const previous = messages[index - 1];
    const next = messages[index + 1];
    const nextDate = next ? new Date(next.createdAt) : null;
    const nextDay = !nextDate ? "" : Number.isNaN(nextDate.getTime()) ? currentDay : dayKey(nextDate);
    const startsGroup = !previous || previous.senderUserId !== message.senderUserId || currentDay !== previousDay;
    const endsGroup = !next || next.senderUserId !== message.senderUserId || nextDay !== currentDay;
    items.push({ kind: "message", message, own: message.senderUserId === currentUserId, startsGroup, endsGroup });
    previousDay = currentDay;
  });
  return items;
}
