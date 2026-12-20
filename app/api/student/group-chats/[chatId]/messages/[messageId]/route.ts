import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { takeRateLimit } from "@/lib/rate-limit";
import { checkMessageEdit, MESSAGE_EDIT_WINDOW_MS } from "@/lib/message-edit-rules";
import { cleanGroupBody, groupWritingClosedFor } from "@/lib/group-chat-rules";
import { loadChatAccess } from "@/lib/group-chat-service";
import { emitGroupChatMessageEdited } from "@/lib/realtime/socket-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Same limit as editing a one-to-one message.
const EDIT_RATE_LIMIT = { limit: 20, windowMs: 60_000 };
const NO_STORE = { "Cache-Control": "no-store" };

type RouteContext = { params: Promise<{ chatId: string; messageId: string }> };

const fail = (error: string, status: number, extra: HeadersInit = {}) => NextResponse.json({ error }, { status, headers: { ...NO_STORE, ...extra } });

/**
 * Changes the text of one of the caller's own group messages, within the same edit window as one-to-one messages.
 * The earlier text is kept in GroupMessageEdit. The rules come from `checkMessageEdit`, shared with one-to-one chats.
 */
export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const authSession = await auth.api.getSession({ headers: await headers() });
    const user = authSession?.user;
    if (!user) return fail("You must be signed in to edit messages.", 401);

    const rate = takeRateLimit(`group-message-edit:${user.id}`, EDIT_RATE_LIMIT);
    if (!rate.allowed) return fail("You're editing too quickly. Please wait a moment and try again.", 429, { "Retry-After": String(rate.retryAfterSeconds) });

    const { chatId, messageId } = await params;
    if (!chatId?.trim() || chatId.length > 100 || !messageId?.trim() || messageId.length > 100) return fail("A valid message is required.", 400);

    let input: unknown;
    try { input = await request.json(); } catch { return fail("Request body must contain valid JSON.", 400); }
    if (typeof input !== "object" || input === null || Array.isArray(input) || Object.keys(input).length !== 1 || typeof (input as { body?: unknown }).body !== "string") {
      return fail('Provide only "body" as a message string.', 400);
    }
    const cleaned = cleanGroupBody((input as { body: string }).body);
    if (!cleaned.ok) return fail(cleaned.error, cleaned.status);
    const newBody = cleaned.body;

    const access = await loadChatAccess(chatId, user.id);
    if (!access) return fail("Message not found.", 404);

    // Matching the chat as well stops an id from one chat being used through another.
    const message = await prisma.groupMessage.findFirst({ where: { id: messageId, chatId }, select: { id: true, body: true, senderUserId: true, createdAt: true } });
    if (!message) return fail("Message not found.", 404);

    const now = Date.now();
    const allowed = checkMessageEdit({
      userId: user.id,
      senderUserId: message.senderUserId,
      createdAt: message.createdAt,
      now,
      conversationClosed: groupWritingClosedFor({ role: access.role, open: access.open, studentsCanPost: access.chat.studentsCanPost }),
    });
    if (!allowed.ok) return fail(allowed.error, allowed.status);

    if (newBody === message.body) return NextResponse.json({ message: { id: message.id, chatId, body: message.body, editedAt: null, unchanged: true } }, { headers: NO_STORE });

    const editedAt = new Date(now);
    const saved = await prisma.$transaction(async (tx) => {
      // The conditions are repeated so a change made since the read above (another edit, or the window ending)
      // makes this update match nothing instead of overwriting it.
      const result = await tx.groupMessage.updateMany({
        where: { id: message.id, senderUserId: user.id, body: message.body, createdAt: { gte: new Date(now - MESSAGE_EDIT_WINDOW_MS) } },
        data: { body: newBody, editedAt },
      });
      if (result.count !== 1) return false;
      await tx.groupMessageEdit.create({ data: { messageId: message.id, previousBody: message.body, editedAt } });
      return true;
    });
    if (!saved) return fail("This message changed or can no longer be edited. Reload and try again.", 409);

    const edited = { id: message.id, chatId, body: newBody, editedAt: editedAt.toISOString() };
    try { emitGroupChatMessageEdited(edited); } catch (error) { console.error("Unable to broadcast edited group message:", error); }
    return NextResponse.json({ message: edited }, { headers: NO_STORE });
  } catch (error) {
    console.error("PATCH group message failed:", error);
    return fail("Unable to edit this message.", 500);
  }
}
