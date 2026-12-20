import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { groupChatIsOpen } from "@/lib/group-chat-rules";
import { chatsForUser } from "@/lib/group-chat-membership";
import { findMentions } from "@/lib/group-chat-mentions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The group chats the signed-in person belongs to, for the Messages list. */
export async function GET() {
  try {
    const authSession = await auth.api.getSession({ headers: await headers() });
    const userId = authSession?.user?.id;
    if (!userId) return NextResponse.json({ error: "You must be signed in." }, { status: 401 });

    const chats = await prisma.groupChat.findMany({
      where: chatsForUser(userId),
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: {
        id: true,
        studentsCanPost: true,
        updatedAt: true,
        group: {
          select: {
            scheduledStart: true,
            scheduledEnd: true,
            offering: { select: { course: { select: { code: true, name: true } }, academicMateProfile: { select: { userId: true, user: { select: { name: true } } } } } },
            sessions: { where: { status: { not: "CANCELLED" } }, select: { status: true } },
          },
        },
        messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true, createdAt: true, senderUserId: true, announcement: true, senderUser: { select: { name: true } } } },
      },
    });

    const reads = chats.length ? await prisma.groupChatRead.findMany({ where: { userId, chatId: { in: chats.map((chat) => chat.id) } }, select: { chatId: true, lastReadAt: true } }) : [];
    const lastRead = new Map(reads.map((row) => [row.chatId, row.lastReadAt]));
    const unread = await Promise.all(chats.map(async (chat) => {
      const since = lastRead.get(chat.id);
      const count = await prisma.groupMessage.count({ where: { chatId: chat.id, senderUserId: { not: userId }, ...(since ? { createdAt: { gt: since } } : {}) } });
      return [chat.id, count] as const;
    }));
    const unreadByChat = new Map(unread);

    // Whether an unread message names this person with "@", so the list can show an @ beside the count.
    const viewerName = authSession?.user?.name?.trim() ?? "";
    const mentioned = new Set<string>();
    if (viewerName) {
      await Promise.all(chats.filter((chat) => (unreadByChat.get(chat.id) ?? 0) > 0).map(async (chat) => {
        const since = lastRead.get(chat.id);
        const candidates = await prisma.groupMessage.findMany({
          where: { chatId: chat.id, senderUserId: { not: userId }, body: { contains: `@${viewerName}`, mode: "insensitive" }, ...(since ? { createdAt: { gt: since } } : {}) },
          orderBy: { createdAt: "desc" },
          take: 20,
          select: { body: true },
        });
        // The database finds likely messages; the same rule the notices use confirms the name stands alone ("@Ayana", not "@Ayanas").
        if (candidates.some((message) => findMentions(message.body, [{ userId, name: viewerName }], "").length > 0)) mentioned.add(chat.id);
      }));
    }

    return NextResponse.json({
      chats: chats.map((chat) => {
        const last = chat.messages[0] ?? null;
        return {
          id: chat.id,
          course: chat.group.offering.course,
          mateName: chat.group.offering.academicMateProfile.user.name || "Academic Mate",
          isMate: chat.group.offering.academicMateProfile.userId === userId,
          scheduledStart: chat.group.scheduledStart.toISOString(),
          scheduledEnd: chat.group.scheduledEnd.toISOString(),
          open: groupChatIsOpen(chat.group.sessions.map((session) => session.status)),
          studentsCanPost: chat.studentsCanPost,
          updatedAt: chat.updatedAt.toISOString(),
          unreadCount: unreadByChat.get(chat.id) ?? 0,
          mentioned: mentioned.has(chat.id),
          lastMessage: last ? { body: last.body, createdAt: last.createdAt.toISOString(), senderUserId: last.senderUserId, senderName: last.senderUser.name || "Someone", announcement: last.announcement } : null,
        };
      }),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET group chats failed:", error);
    return NextResponse.json({ error: "Unable to load your group chats." }, { status: 500 });
  }
}
