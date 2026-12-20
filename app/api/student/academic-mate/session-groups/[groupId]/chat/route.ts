import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyOnce } from "@/lib/notify";
import { startChatBlockedReason } from "@/lib/group-chat-rules";
import { getGroupChatSummary } from "@/lib/group-chat-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ groupId: string }> };
const NO_STORE = { "Cache-Control": "no-store" };

/** The Academic Mate starts the chat for their group. The platform may suggest it, but never starts one. */
export async function POST(_request: Request, context: RouteContext) {
  try {
    const authSession = await auth.api.getSession({ headers: await headers() });
    const userId = authSession?.user?.id;
    if (!userId) return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
    const { groupId } = await context.params;
    if (!groupId?.trim() || groupId.length > 100) return NextResponse.json({ error: "Group not found." }, { status: 404 });

    const group = await prisma.sessionGroup.findUnique({
      where: { id: groupId },
      select: { offering: { select: { course: { select: { code: true, name: true } }, academicMateProfile: { select: { userId: true, user: { select: { name: true } } } } } } },
    });
    // The same answer for "no such group" and "not your group", so group ids cannot be probed.
    if (!group || group.offering.academicMateProfile.userId !== userId) return NextResponse.json({ error: "Group not found." }, { status: 404 });

    const summary = await getGroupChatSummary(groupId);
    if (summary.chat) return NextResponse.json({ chatId: summary.chat.id, created: false }, { headers: NO_STORE });
    const blocked = startChatBlockedReason({ hasChat: false, liveStudents: summary.liveStudents, open: summary.open });
    if (blocked) return NextResponse.json({ error: blocked }, { status: 409, headers: NO_STORE });

    // `groupId` is unique, so two taps at once cannot create two chats.
    let chatId: string;
    let created = true;
    try {
      chatId = (await prisma.groupChat.create({ data: { groupId, createdByUserId: userId }, select: { id: true } })).id;
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
      const existing = await prisma.groupChat.findUnique({ where: { groupId }, select: { id: true } });
      if (!existing) throw error;
      chatId = existing.id;
      created = false;
    }

    if (created) {
      try {
        const members = await prisma.tutoringSession.findMany({
          where: { groupId, status: { in: ["SCHEDULED", "IN_PROGRESS"] } },
          select: { request: { select: { studentProfile: { select: { userId: true } } } } },
        });
        const studentIds = [...new Set(members.map((member) => member.request.studentProfile.userId))];
        const mateName = group.offering.academicMateProfile.user.name?.trim() || "Your Academic Mate";
        const course = group.offering.course;
        await notifyOnce(prisma, studentIds.map((studentId) => ({
          userId: studentId,
          dedupeKey: `group-chat-open:${chatId}:${studentId}`,
          type: "NEW_MESSAGE" as const,
          title: "A group chat was opened",
          body: `${mateName} opened a chat for ${course.code} · ${course.name}. Other students in the same session can read and write in it.`,
          url: `/student/group-chats/${encodeURIComponent(chatId)}`,
          data: { chatId },
        })));
      } catch (error) {
        console.error("Unable to notify students about the new group chat:", error instanceof Error ? error.message : "unknown error");
      }
    }
    return NextResponse.json({ chatId, created }, { status: created ? 201 : 200, headers: NO_STORE });
  } catch (error) {
    console.error("POST group chat failed:", error);
    return NextResponse.json({ error: "Unable to start the group chat." }, { status: 500 });
  }
}
