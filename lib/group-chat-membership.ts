import type { GroupChatWhereInput } from "@/generated/prisma/models/GroupChat";

/** Group chats this person belongs to: the Academic Mate who runs the group, or a student whose session in it is not cancelled. */
export const chatsForUser = (userId: string): GroupChatWhereInput => ({
  group: {
    OR: [
      { offering: { academicMateProfile: { userId } } },
      { sessions: { some: { status: { not: "CANCELLED" }, request: { studentProfile: { userId } } } } },
    ],
  },
});
