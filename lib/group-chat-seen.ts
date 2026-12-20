export type ReadMark = { userId: string; lastReadAt: string };

/** Who has opened the chat since a message was sent, and who has not. The sender is not counted. */
export function seenByFor(
  message: { createdAt: string; senderUserId: string },
  members: Array<{ userId: string }>,
  reads: ReadMark[],
): { seen: string[]; unseen: string[] } {
  const sentAt = Date.parse(message.createdAt);
  const readAt = new Map(reads.map((mark) => [mark.userId, Date.parse(mark.lastReadAt)]));
  const seen: string[] = [];
  const unseen: string[] = [];
  for (const member of members) {
    if (member.userId === message.senderUserId) continue;
    const at = readAt.get(member.userId);
    if (at !== undefined && !Number.isNaN(at) && !Number.isNaN(sentAt) && at >= sentAt) seen.push(member.userId);
    else unseen.push(member.userId);
  }
  return { seen, unseen };
}
