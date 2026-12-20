import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkMessageEdit, MESSAGE_EDIT_WINDOW_MS } from "@/lib/message-edit-rules";
import { takeRateLimit } from "@/lib/rate-limit";
import { emitConversationMessageEdited } from "@/lib/realtime/socket-server";
import { conversationClosedReason } from "@/lib/session-lifecycle-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_MESSAGE_LENGTH = 4000; // same limit as sending
const EDIT_RATE_LIMIT = { limit: 20, windowMs: 60_000 };
const NO_STORE = { "Cache-Control": "no-store" };

type RouteContext = { params: Promise<{ conversationId: string; messageId: string }> };

const fail = (error: string, status: number, extra: HeadersInit = {}) =>
  NextResponse.json({ error }, { status, headers: { ...NO_STORE, ...extra } });

/** Changes the text of one of the caller's own messages, within the edit window. The previous text is kept in MessageEdit. */
export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    const user = session?.user;
    if (!user) return fail("You must be signed in to edit messages.", 401);

    const rate = takeRateLimit(`message-edit:${user.id}`, EDIT_RATE_LIMIT);
    if (!rate.allowed) return fail("You're editing too quickly. Please wait a moment and try again.", 429, { "Retry-After": String(rate.retryAfterSeconds) });

    const { conversationId, messageId } = await params;
    if (!conversationId?.trim() || conversationId.length > 100 || !messageId?.trim() || messageId.length > 100) {
      return fail("A valid message is required.", 400);
    }

    let input: unknown;
    try { input = await request.json(); } catch { return fail("Request body must contain valid JSON.", 400); }
    if (typeof input !== "object" || input === null || Array.isArray(input) || Object.keys(input).length !== 1 || typeof (input as { body?: unknown }).body !== "string") {
      return fail('Provide only "body" as a message string.', 400);
    }
    const newBody = (input as { body: string }).body.trim();
    if (!newBody) return fail("A message cannot be empty.", 400);
    if (newBody.length > MAX_MESSAGE_LENGTH) return fail(`Messages must be ${MAX_MESSAGE_LENGTH} characters or fewer.`, 400);

    const message = await prisma.message.findFirst({
      // Matching the conversation as well stops an id from one conversation being used through another.
      where: { id: messageId, conversationId },
      select: {
        id: true,
        body: true,
        senderUserId: true,
        createdAt: true,
        conversation: {
          select: {
            studentMessagingEnabled: true,
            request: {
              select: {
                arrangementStatus: true,
                arrangementType: true,
                studentProfile: { select: { userId: true } },
                offering: { select: { academicMateProfile: { select: { userId: true } } } },
                tutoringSession: { select: { status: true, scheduledEnd: true } },
              },
            },
          },
        },
      },
    });
    if (!message) return fail("Message not found.", 404);

    const { conversation } = message;
    const isParticipant = user.id === conversation.request.studentProfile.userId || user.id === conversation.request.offering.academicMateProfile.userId;
    if (!isParticipant) return fail("You are not authorised to edit this message.", 403);

    const now = Date.now();
    const closed = !conversation.studentMessagingEnabled || conversationClosedReason(
      { arrangementStatus: conversation.request.arrangementStatus, arrangementType: conversation.request.arrangementType, session: conversation.request.tutoringSession },
      now,
    ) !== null;
    const allowed = checkMessageEdit({ userId: user.id, senderUserId: message.senderUserId, createdAt: message.createdAt, now, conversationClosed: closed });
    if (!allowed.ok) return fail(allowed.error, allowed.status);

    if (newBody === message.body) {
      return NextResponse.json({ message: { id: message.id, conversationId, body: message.body, editedAt: null, unchanged: true } }, { headers: NO_STORE });
    }

    const editedAt = new Date(now);
    const saved = await prisma.$transaction(async (tx) => {
      // The conditions are repeated here so a change made between the read above and this write (another edit, or the
      // window ending) makes this update match nothing instead of overwriting it.
      const result = await tx.message.updateMany({
        where: { id: message.id, senderUserId: user.id, body: message.body, createdAt: { gte: new Date(now - MESSAGE_EDIT_WINDOW_MS) } },
        data: { body: newBody, editedAt },
      });
      if (result.count !== 1) return false;
      await tx.messageEdit.create({ data: { messageId: message.id, previousBody: message.body, editedAt } });
      return true;
    });
    if (!saved) return fail("This message changed or can no longer be edited. Reload and try again.", 409);

    const edited = { id: message.id, conversationId, body: newBody, editedAt: editedAt.toISOString() };
    // Saving is authoritative; live delivery is best effort, as when sending.
    try { emitConversationMessageEdited(edited); } catch (error) { console.error("Unable to broadcast edited message:", error); }
    return NextResponse.json({ message: edited }, { headers: NO_STORE });
  } catch (error) {
    console.error("PATCH /api/student/conversations/[conversationId]/messages/[messageId] failed:", error);
    return fail("Unable to edit this message.", 500);
  }
}
