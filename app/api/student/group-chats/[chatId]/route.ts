import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loadChatAccess } from "@/lib/group-chat-service";
import { toReplyRef } from "@/lib/chat/reply";
import { emitGroupChatSettings } from "@/lib/realtime/socket-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ chatId: string }> };
const NO_STORE = { "Cache-Control": "no-store" };
/** A chat opens with its most recent messages. */
const MAX_MESSAGES_PER_LOAD = 500;

async function currentUserId() {
  const authSession = await auth.api.getSession({ headers: await headers() });
  return authSession?.user?.id ?? null;
}
const validId = (id: string | undefined) => Boolean(id?.trim()) && (id as string).length <= 100;
const notFound = () => NextResponse.json({ error: "Chat not found." }, { status: 404, headers: NO_STORE });

/** The chat, who is in it, and its recent messages. */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const userId = await currentUserId();
    if (!userId) return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
    const { chatId } = await context.params;
    if (!validId(chatId)) return notFound();
    const access = await loadChatAccess(chatId, userId);
    if (!access) return notFound();

    const recent = await prisma.groupMessage.findMany({
      where: { chatId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: MAX_MESSAGES_PER_LOAD,
      select: { id: true, senderUserId: true, body: true, announcement: true, createdAt: true, editedAt: true, replyTo: { select: { id: true, senderUserId: true, body: true } } },
    });
    const reads = await prisma.groupChatRead.findMany({ where: { chatId }, select: { userId: true, lastReadAt: true } });

    // Profile links follow the same rules as the profile pages. A student can open the Academic Mate's profile. The Academic Mate
    // can open the profile of a student with an open request to them, unless that student keeps their profile private.
    // Students cannot open each other's profiles.
    let openableStudentProfiles = new Set<string>();
    if (access.role === "ACADEMIC_MATE") {
      const rows = await prisma.studentProfile.findMany({
        where: {
          id: { in: access.students.map((student) => student.profileId) },
          profileVisibility: { not: "PRIVATE" },
          requests: { some: { status: { in: ["REQUESTED", "ACCEPTED"] }, offering: { is: { academicMateProfileId: access.mate.profileId } } } },
        },
        select: { id: true },
      });
      openableStudentProfiles = new Set(rows.map((row) => row.id));
    }
    const profileHrefFor = (person: { userId: string; profileId: string; role: "ACADEMIC_MATE" | "STUDENT" }) => {
      if (person.userId === userId) return null;
      if (person.role === "ACADEMIC_MATE") return `/student/academic-mate/${encodeURIComponent(person.profileId)}`;
      return openableStudentProfiles.has(person.profileId) ? `/student/mates/${encodeURIComponent(person.profileId)}` : null;
    };
    const messages = recent.reverse().map((message) => ({ ...message, replyTo: toReplyRef(message.replyTo), chatId, createdAt: message.createdAt.toISOString(), editedAt: message.editedAt?.toISOString() ?? null }));

    return NextResponse.json({
      currentUserId: userId,
      role: access.role,
      chat: {
        id: access.chat.id,
        open: access.open,
        studentsCanPost: access.chat.studentsCanPost,
        course: access.course,
        scheduledStart: access.scheduledStart.toISOString(),
        scheduledEnd: access.scheduledEnd.toISOString(),
        // Students are listed by name for everyone in the chat. Email addresses and student numbers are never included.
        venue: access.venue,
        // The Academic Mate manages the whole group; a student can suggest a place for their own session.
        groupId: access.role === "ACADEMIC_MATE" ? access.chat.groupId : null,
        mySessionId: access.role === "STUDENT" ? access.students.find((student) => student.userId === userId)?.sessionId ?? null : null,
        mySuggestedVenue: access.role === "STUDENT" ? access.students.find((student) => student.userId === userId)?.suggestedLocation ?? null : null,
        people: [
          { person: access.mate, sessionId: access.role === "STUDENT" ? access.students.find((student) => student.userId === userId)?.sessionId ?? null : null },
          ...access.students.map((student) => ({ person: student, sessionId: access.role === "ACADEMIC_MATE" ? student.sessionId : null })),
        ].map(({ person, sessionId }) => ({
          userId: person.userId,
          name: person.name,
          image: person.image,
          role: person.role,
          profileHref: profileHrefFor(person),
          // Where to talk to this person one to one: the Academic Mate reaches each student, and a student reaches the Academic Mate.
          chatHref: person.userId !== userId && sessionId ? `/student/sessions/${encodeURIComponent(sessionId)}/conversation` : null,
        })),
        reads: reads.map((row) => ({ userId: row.userId, lastReadAt: row.lastReadAt.toISOString() })),
      },
      messages,
    }, { headers: NO_STORE });
  } catch (error) {
    console.error("GET group chat failed:", error);
    return NextResponse.json({ error: "Unable to load this chat." }, { status: 500 });
  }
}

/** The Academic Mate chooses whether students can write, or only read their announcements. */
export async function PATCH(request: Request, context: RouteContext) {
  try {
    const userId = await currentUserId();
    if (!userId) return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
    const { chatId } = await context.params;
    if (!validId(chatId)) return notFound();
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Send a valid request." }, { status: 400 }); }
    const input = (body ?? {}) as Record<string, unknown>;
    if (Object.keys(input).length !== 1 || typeof input.studentsCanPost !== "boolean") return NextResponse.json({ error: "Send only studentsCanPost as true or false." }, { status: 400 });

    const access = await loadChatAccess(chatId, userId);
    if (!access) return notFound();
    if (access.role !== "ACADEMIC_MATE") return NextResponse.json({ error: "Only the Academic Mate can change this." }, { status: 403 });
    if (!access.open) return NextResponse.json({ error: "This chat is closed, so its settings can no longer change." }, { status: 409 });

    await prisma.groupChat.update({ where: { id: chatId }, data: { studentsCanPost: input.studentsCanPost } });
    try { emitGroupChatSettings({ chatId, studentsCanPost: input.studentsCanPost }); } catch (error) { console.error("Unable to broadcast group chat settings:", error); }
    return NextResponse.json({ studentsCanPost: input.studentsCanPost }, { headers: NO_STORE });
  } catch (error) {
    console.error("PATCH group chat failed:", error);
    return NextResponse.json({ error: "Unable to save this change." }, { status: 500 });
  }
}
