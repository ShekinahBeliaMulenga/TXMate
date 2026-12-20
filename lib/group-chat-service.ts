import { prisma } from "@/lib/prisma";
import { isVenueUnset } from "@/lib/session-venue";
import { groupChatIsOpen, isLiveSessionStatus, shouldSuggestGroupChat, type GroupChatRole } from "@/lib/group-chat-rules";

/** `profileId` is the Academic Mate profile id for the mate and the student profile id for a student. */
export type ChatPerson = { userId: string; profileId: string; name: string; image: string | null; role: GroupChatRole };
/** A student in the chat, with the id of their own session, which is where their one-to-one conversation lives. */
export type ChatStudent = ChatPerson & { sessionId: string; suggestedLocation: string | null };

export type ChatAccess = {
  chat: { id: string; groupId: string; studentsCanPost: boolean };
  /** What the signed-in person is in this chat. */
  role: GroupChatRole;
  open: boolean;
  course: { code: string; name: string };
  scheduledStart: Date;
  scheduledEnd: Date;
  mate: ChatPerson;
  /** Students with a session in the group that has not been cancelled. */
  students: ChatStudent[];
  /** The venue when every set venue is the same, "Several venues" when they differ, null when none is set yet. */
  venue: string | null;
};

/**
 * The chat, and what this person is in it, or null when they are not part of it.
 * The Academic Mate runs the group; a student belongs while their own session in it is not cancelled.
 */
export async function loadChatAccess(chatId: string, userId: string): Promise<ChatAccess | null> {
  const chat = await prisma.groupChat.findUnique({
    where: { id: chatId },
    select: {
      id: true,
      groupId: true,
      studentsCanPost: true,
      group: {
        select: {
          scheduledStart: true,
          scheduledEnd: true,
          offering: { select: { course: { select: { code: true, name: true } }, academicMateProfile: { select: { id: true, userId: true, user: { select: { name: true, image: true } } } } } },
          sessions: { where: { status: { not: "CANCELLED" } }, select: { id: true, status: true, meetingLocation: true, suggestedLocation: true, request: { select: { studentProfile: { select: { id: true, userId: true, user: { select: { name: true, image: true } } } } } } } },
        },
      },
    },
  });
  if (!chat) return null;

  const mateProfile = chat.group.offering.academicMateProfile;
  const mate: ChatPerson = { userId: mateProfile.userId, profileId: mateProfile.id, name: mateProfile.user.name || "Academic Mate", image: mateProfile.user.image, role: "ACADEMIC_MATE" };
  const seen = new Map<string, ChatStudent>();
  for (const session of chat.group.sessions) {
    const student = session.request.studentProfile;
    if (!seen.has(student.userId)) seen.set(student.userId, { userId: student.userId, profileId: student.id, name: student.user.name || "Student", image: student.user.image, role: "STUDENT", sessionId: session.id, suggestedLocation: session.suggestedLocation });
  }
  const students = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  const role: GroupChatRole | null = userId === mate.userId ? "ACADEMIC_MATE" : seen.has(userId) ? "STUDENT" : null;
  if (!role) return null;

  const venues = [...new Set(chat.group.sessions.map((session) => session.meetingLocation?.trim()).filter((value): value is string => !isVenueUnset(value)))];
  const venue = venues.length === 0 ? null : venues.length === 1 ? venues[0] : "Several venues";

  return {
    chat: { id: chat.id, groupId: chat.groupId, studentsCanPost: chat.studentsCanPost },
    role,
    open: groupChatIsOpen(chat.group.sessions.map((session) => session.status)),
    course: chat.group.offering.course,
    scheduledStart: chat.group.scheduledStart,
    scheduledEnd: chat.group.scheduledEnd,
    mate,
    students,
    venue,
  };
}

export type GroupChatSummary = {
  chat: { id: string; studentsCanPost: boolean } | null;
  open: boolean;
  liveStudents: number;
  /** True when the platform suggests the Academic Mate starts a chat. It never starts one itself. */
  suggested: boolean;
};

/** What the Academic Mate's group sheet needs to show about the chat. */
export async function getGroupChatSummary(groupId: string): Promise<GroupChatSummary> {
  const [chat, sessions] = await Promise.all([
    prisma.groupChat.findUnique({ where: { groupId }, select: { id: true, studentsCanPost: true } }),
    prisma.tutoringSession.findMany({ where: { groupId, status: { not: "CANCELLED" } }, select: { status: true, request: { select: { studentProfile: { select: { userId: true } } } } } }),
  ]);
  const open = groupChatIsOpen(sessions.map((session) => session.status));
  const liveStudents = new Set(sessions.filter((session) => isLiveSessionStatus(session.status)).map((session) => session.request.studentProfile.userId)).size;
  return { chat, open, liveStudents, suggested: shouldSuggestGroupChat({ hasChat: Boolean(chat), liveStudents, open }) };
}

/** Everyone in the chat except the sender. */
export const otherMembers = (access: ChatAccess, senderUserId: string): ChatPerson[] => [access.mate, ...access.students].filter((person) => person.userId !== senderUserId);
