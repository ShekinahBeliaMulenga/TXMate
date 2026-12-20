import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { conversationClosedReason } from "@/lib/session-lifecycle-rules";
import { emitConversationMessage } from "@/lib/realtime/socket-server";
import { takeRateLimit } from "@/lib/rate-limit";
import { parseReplyToId, toReplyRef } from "@/lib/chat/reply";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_MESSAGE_LENGTH = 4000;
/** Each message also creates a notification and a push, so one person cannot flood a conversation. Normal chatting stays far below this. */
const MESSAGE_RATE_LIMIT = { limit: 30, windowMs: 60_000 };
/** A conversation opens with its most recent messages; this stops a very long one from loading in full on every open and refresh. */
const MAX_MESSAGES_PER_LOAD = 1000;

type RouteContext = {
  params: Promise<{ conversationId: string }>;
};

function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

/** Message shown when someone tries to send while the conversation is paused. */
function pausedMessage(isStudent: boolean) {
  return isStudent
    ? "Messaging is paused by the Academic Mate. You can still read the conversation."
    : "Messaging is paused. Reopen messaging to send messages.";
}

type ClosableConversation = {
  request: {
    arrangementStatus: string;
    arrangementType: string;
    tutoringSession: { status: string; scheduledEnd: Date } | null;
  };
};

/** Why messaging is closed (history stays readable), or null while it is open. */
function closedReasonOf(conversation: ClosableConversation) {
  return conversationClosedReason(
    {
      arrangementStatus: conversation.request.arrangementStatus,
      arrangementType: conversation.request.arrangementType,
      session: conversation.request.tutoringSession,
    },
    Date.now(),
  );
}

const CLOSED_MESSAGES = {
  CANCELLED: "This tutoring arrangement has been cancelled. Messaging is closed.",
  COMPLETED: "This tutoring arrangement is complete. Messaging is closed, but you can still read the history.",
  NO_RESPONSE: "This one-time session passed without a response. Messaging is closed, but you can still read the history.",
} as const;

async function getAuthenticatedUser() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return session?.user ?? null;
}

async function getConversation(conversationId: string) {
  return prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      studentMessagingEnabled: true,
      request: {
        select: {
          status: true,
          arrangementStatus: true,
          arrangementType: true,
          studentProfile: {
            select: {
              userId: true,
              user: { select: { name: true } },
            },
          },
          offering: {
            select: {
              academicMateProfile: {
                select: {
                  userId: true,
                  user: { select: { name: true } },
                },
              },
              course: { select: { code: true, name: true } },
            },
          },
          tutoringSession: {
            select: {
              id: true,
              scheduledStart: true,
              scheduledEnd: true,
              status: true,
            },
          },
          sessions: {
            where: { status: { in: ["SCHEDULED", "IN_PROGRESS"] }, scheduledEnd: { gte: new Date() } },
            orderBy: [{ scheduledStart: "asc" }, { id: "asc" }],
            take: 1,
            select: { id: true },
          },
        },
      },
    },
  });
}

export async function GET(
  _request: Request,
  { params }: RouteContext,
) {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return NextResponse.json(
        { error: "You must be signed in to read messages." },
        { status: 401 },
      );
    }

    const { conversationId } = await params;

    if (!conversationId?.trim() || conversationId.length > 100) {
      return NextResponse.json(
        { error: "A valid conversation ID is required." },
        { status: 400 },
      );
    }

    const conversation = await getConversation(conversationId);

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found." },
        { status: 404 },
      );
    }

    const studentUserId = conversation.request.studentProfile.userId;
    const academicMateUserId =
      conversation.request.offering.academicMateProfile.userId;

    if (
      user.id !== studentUserId &&
      user.id !== academicMateUserId
    ) {
      return NextResponse.json(
        { error: "You are not authorised to read these messages." },
        { status: 403 },
      );
    }

    // Newest first so the limit keeps the most recent messages, then back into reading order.
    const recentMessages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" },
      ],
      take: MAX_MESSAGES_PER_LOAD,
      select: {
        id: true,
        senderUserId: true,
        body: true,
        readAt: true,
        createdAt: true,
        editedAt: true,
        replyTo: { select: { id: true, senderUserId: true, body: true } },
      },
    });
    const messages = recentMessages.reverse();

    return NextResponse.json({
      currentUserId: user.id,
      conversation: {
        id: conversation.id,
        studentMessagingEnabled: conversation.studentMessagingEnabled,
        session: conversation.request.tutoringSession
          ? {
              id: conversation.request.tutoringSession.id,
              scheduledStart:
                conversation.request.tutoringSession.scheduledStart.toISOString(),
              scheduledEnd:
                conversation.request.tutoringSession.scheduledEnd.toISOString(),
            }
          : null,
      },
      participantRole:
        user.id === studentUserId ? "STUDENT" : "ACADEMIC_MATE",
      messages: messages.map((message) => ({
        ...message,
        replyTo: toReplyRef(message.replyTo),
        conversationId,
        createdAt: message.createdAt.toISOString(),
        readAt: message.readAt?.toISOString() ?? null,
        editedAt: message.editedAt?.toISOString() ?? null,
      })),
    });
  } catch (error) {
    console.error(
      "GET /api/student/conversations/[conversationId]/messages failed:",
      error,
    );

    return NextResponse.json(
      { error: "Unable to load messages." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  { params }: RouteContext,
) {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return NextResponse.json(
        { error: "You must be signed in to send messages." },
        { status: 401 },
      );
    }

    const rate = takeRateLimit(`message:${user.id}`, MESSAGE_RATE_LIMIT);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "You're sending messages too quickly. Please wait a moment and try again." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } },
      );
    }

    const { conversationId } = await params;

    if (!conversationId?.trim() || conversationId.length > 100) {
      return NextResponse.json(
        { error: "A valid conversation ID is required." },
        { status: 400 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must contain valid JSON." },
        { status: 400 },
      );
    }

    if (
      !isPlainObject(body) ||
      Object.keys(body).some((key) => key !== "body" && key !== "replyToId") ||
      typeof body.body !== "string"
    ) {
      return NextResponse.json(
        { error: 'Provide "body" as a message string, and optionally "replyToId".' },
        { status: 400 },
      );
    }

    const reply = parseReplyToId(body.replyToId);
    if (!reply.ok) {
      return NextResponse.json({ error: "That reply is not valid." }, { status: 400 });
    }
    const replyToId = reply.id;

    const messageBody = body.body.trim();

    if (!messageBody) {
      return NextResponse.json(
        { error: "A message cannot be empty." },
        { status: 400 },
      );
    }

    if (messageBody.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        {
          error: `Messages must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
        },
        { status: 400 },
      );
    }

    const conversation = await getConversation(conversationId);

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found." },
        { status: 404 },
      );
    }

    const studentUserId = conversation.request.studentProfile.userId;
    const academicMateUserId =
      conversation.request.offering.academicMateProfile.userId;

    const isStudent = user.id === studentUserId;
    const isAcademicMate = user.id === academicMateUserId;

    if (!isStudent && !isAcademicMate) {
      return NextResponse.json(
        { error: "You are not authorised to send messages here." },
        { status: 403 },
      );
    }

    const closedReason = closedReasonOf(conversation);
    if (closedReason) {
      return NextResponse.json(
        { error: CLOSED_MESSAGES[closedReason] },
        { status: 403 },
      );
    }

    // A paused conversation blocks both participants. Either side can still read the history.
    if (!conversation.studentMessagingEnabled) {
      return NextResponse.json(
        { error: pausedMessage(isStudent) },
        { status: 403 },
      );
    }

    const recipientUserId = isStudent
      ? academicMateUserId
      : studentUserId;

    const result = await prisma.$transaction(async (tx) => {
      /*
       * Recheck the messaging setting inside the transaction so that
       * a pause applied after the initial read is not silently ignored.
       */
      const currentConversation = await tx.conversation.findUnique({
        where: { id: conversationId },
        select: {
          id: true,
          studentMessagingEnabled: true,
          request: {
            select: {
              status: true,
              arrangementStatus: true,
              arrangementType: true,
              tutoringSession: {
                select: {
                  status: true,
                  scheduledEnd: true,
                },
              },
            },
          },
        },
      });
      
      if (!currentConversation) {
        return { kind: "not-found" as const };
      }
      
      const currentClosedReason = closedReasonOf(currentConversation);
      if (currentClosedReason) {
        return { kind: "cancelled" as const, message: CLOSED_MESSAGES[currentClosedReason] };
      }
      
      if (!currentConversation.studentMessagingEnabled) {
        return { kind: "messaging-paused" as const };
      }

      // A reply must point at a message of this same conversation, so nobody can quote text from a chat they are not in.
      if (replyToId) {
        const original = await tx.message.findFirst({ where: { id: replyToId, conversationId }, select: { id: true } });
        if (!original) return { kind: "bad-reply" as const };
      }

      const message = await tx.message.create({
        data: {
          conversationId,
          senderUserId: user.id,
          body: messageBody,
          replyToId,
        },
        select: {
          id: true,
          conversationId: true,
          senderUserId: true,
          body: true,
          createdAt: true,
          readAt: true,
          replyTo: { select: { id: true, senderUserId: true, body: true } },
        },
      });

      return {
        kind: "created" as const,
        message,
      };
    });

    if (result.kind === "not-found") {
      return NextResponse.json(
        { error: "Conversation not found." },
        { status: 404 },
      );
    }

    if (result.kind === "bad-reply") {
      return NextResponse.json(
        { error: "The message you are replying to is no longer available." },
        { status: 400 },
      );
    }

    if (result.kind === "cancelled") {
      return NextResponse.json(
        { error: result.message },
        { status: 403 },
      );
    }

    if (result.kind === "messaging-paused") {
      return NextResponse.json(
        { error: pausedMessage(isStudent) },
        { status: 403 },
      );
    }

    // Build the notification from the same trusted conversation record used to
    // authorize this send. Keep notification persistence outside the message
    // transaction so a notification failure cannot roll back a saved message.
    try {
      const senderName = (isStudent
        ? conversation.request.studentProfile.user.name
        : conversation.request.offering.academicMateProfile.user.name
      )?.trim() || user.name?.trim() || (isStudent ? "Student" : "Academic Mate");
      const course = conversation.request.offering.course;
      const courseLabel = `${course.code} · ${course.name}`;
      const compactMessage = messageBody.replace(/\s+/g, " ").trim();
      const preview = compactMessage.length > 120 ? `${compactMessage.slice(0, 117)}…` : compactMessage;
      const sessionId = conversation.request.sessions[0]?.id ?? conversation.request.tutoringSession?.id ?? null;
      const url = sessionId
        ? `/student/sessions/${encodeURIComponent(sessionId)}/conversation`
        : `/student/messages?conversationId=${encodeURIComponent(conversationId)}`;

      await prisma.notification.create({
        data: {
          userId: recipientUserId,
          type: "NEW_MESSAGE",
          title: `New message from ${senderName}`,
          body: `${courseLabel}: ${preview}`,
          data: {
            conversationId,
            messageId: result.message.id,
            senderUserId: user.id,
            senderName,
            courseCode: course.code,
            courseName: course.name,
            ...(sessionId ? { sessionId } : {}),
            url,
            conversationUrl: url,
          },
        },
      });
    } catch (error) {
      console.error("Unable to create new-message notification:", error instanceof Error ? error.message : "Unknown notification error");
    }

    const message = {
      ...result.message,
      replyTo: toReplyRef(result.message.replyTo),
      createdAt: result.message.createdAt.toISOString(),
      readAt: result.message.readAt?.toISOString() ?? null,
    };

    // Database persistence is authoritative. Realtime delivery is best-effort:
    // a Socket.IO outage must not turn a successfully saved message into an API error.
    try {
      emitConversationMessage(message);
    } catch (error) {
      console.error("Unable to broadcast newly created message:", error);
    }

    return NextResponse.json(
      { message },
      { status: 201 },
    );
  } catch (error) {
    console.error(
      "POST /api/student/conversations/[conversationId]/messages failed:",
      error,
    );

    return NextResponse.json(
      { error: "Unable to send this message." },
      { status: 500 },
    );
  }
}