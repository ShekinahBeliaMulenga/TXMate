import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyOnce } from "@/lib/notify";
import { takeRateLimit } from "@/lib/rate-limit";
import { emitGroupChatMessage } from "@/lib/realtime/socket-server";
import { checkGroupPost, groupAnnouncementNoticeKey, groupChatNoticeKey, groupMentionNoticeKey, groupNoticeKind, messagePreview, GROUP_MESSAGE_RATE_LIMIT } from "@/lib/group-chat-rules";
import { loadChatAccess, otherMembers } from "@/lib/group-chat-service";
import { findMentions } from "@/lib/group-chat-mentions";
import { parseReplyToId, toReplyRef } from "@/lib/chat/reply";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ chatId: string }> };

/** Posts a message to the group. Students cannot post announcements, and nobody can post once the chat is closed. */
export async function POST(request: Request, context: RouteContext) {
  try {
    const authSession = await auth.api.getSession({ headers: await headers() });
    const user = authSession?.user;
    if (!user) return NextResponse.json({ error: "You must be signed in to send messages." }, { status: 401 });

    const rate = takeRateLimit(`group-message:${user.id}`, GROUP_MESSAGE_RATE_LIMIT);
    if (!rate.allowed) {
      return NextResponse.json({ error: "You're sending messages too quickly. Please wait a moment and try again." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } });
    }

    const { chatId } = await context.params;
    if (!chatId?.trim() || chatId.length > 100) return NextResponse.json({ error: "Chat not found." }, { status: 404 });

    let json: unknown;
    try { json = await request.json(); } catch { return NextResponse.json({ error: "Request body must contain valid JSON." }, { status: 400 }); }
    const input = (json ?? {}) as Record<string, unknown>;
    const keys = Object.keys(input);
    if (typeof input.body !== "string" || keys.some((key) => key !== "body" && key !== "announcement" && key !== "replyToId") || (input.announcement !== undefined && typeof input.announcement !== "boolean")) {
      return NextResponse.json({ error: 'Provide "body" as text, and optionally "announcement" as true or false, and "replyToId".' }, { status: 400 });
    }
    const announcement = input.announcement === true;
    const reply = parseReplyToId(input.replyToId);
    if (!reply.ok) return NextResponse.json({ error: "That reply is not valid." }, { status: 400 });

    const access = await loadChatAccess(chatId, user.id);
    if (!access) return NextResponse.json({ error: "Chat not found." }, { status: 404 });
    const check = checkGroupPost({ role: access.role, open: access.open, studentsCanPost: access.chat.studentsCanPost, announcement, body: input.body });
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

    // A reply must point at a message of this same chat.
    if (reply.id) {
      const original = await prisma.groupMessage.findFirst({ where: { id: reply.id, chatId }, select: { id: true } });
      if (!original) return NextResponse.json({ error: "The message you are replying to is no longer available." }, { status: 400 });
    }

    const message = await prisma.groupMessage.create({
      data: { chatId, senderUserId: user.id, body: check.body, announcement, replyToId: reply.id },
      select: { id: true, chatId: true, senderUserId: true, body: true, announcement: true, createdAt: true, editedAt: true, replyTo: { select: { id: true, senderUserId: true, body: true } } },
    });
    await prisma.groupChat.update({ where: { id: chatId }, data: { updatedAt: message.createdAt } }).catch(() => undefined);

    // Ordinary messages give one notice per person for each stretch of unread messages; announcements and mentions always notify. A failure here never undoes a saved message.
    try {
      const recipients = otherMembers(access, user.id);
      const reads = await prisma.groupChatRead.findMany({ where: { chatId, userId: { in: recipients.map((person) => person.userId) } }, select: { userId: true, lastReadAt: true } });
      const lastRead = new Map(reads.map((row) => [row.userId, row.lastReadAt]));
      const senderName = (access.role === "ACADEMIC_MATE" ? access.mate.name : access.students.find((student) => student.userId === user.id)?.name) || "Someone";
      const course = access.course;
      // Mentions come from the saved text, so nobody is notified for a name that is not in the message.
      const mentioned = new Set(findMentions(check.body, recipients, user.id));
      const url = `/student/group-chats/${encodeURIComponent(chatId)}`;
      await notifyOnce(prisma, recipients.map((person) => {
        const kind = groupNoticeKind(announcement, mentioned.has(person.userId));
        const common = { userId: person.userId, type: "NEW_MESSAGE" as const, body: `${senderName}: ${messagePreview(check.body)}`, url, data: { chatId, messageId: message.id } };
        if (kind === "announcement") return { ...common, dedupeKey: groupAnnouncementNoticeKey(message.id, person.userId), title: `Announcement from ${senderName} in ${course.code}` };
        if (kind === "mention") return { ...common, dedupeKey: groupMentionNoticeKey(message.id, person.userId), title: `${senderName} mentioned you in ${course.code} group chat` };
        return { ...common, dedupeKey: groupChatNoticeKey(chatId, person.userId, lastRead.get(person.userId) ?? null), title: `New message in ${course.code} group chat` };
      }));
    } catch (error) {
      console.error("Unable to create group chat notifications:", error instanceof Error ? error.message : "unknown error");
    }

    const payload = { ...message, replyTo: toReplyRef(message.replyTo), createdAt: message.createdAt.toISOString(), editedAt: message.editedAt?.toISOString() ?? null };
    try { emitGroupChatMessage(payload); } catch (error) { console.error("Unable to broadcast group message:", error); }
    return NextResponse.json({ message: payload }, { status: 201 });
  } catch (error) {
    console.error("POST group message failed:", error);
    return NextResponse.json({ error: "Unable to send this message." }, { status: 500 });
  }
}
