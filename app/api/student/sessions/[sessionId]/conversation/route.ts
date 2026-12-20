import { mateStatusTone, studentStatusTone } from "@/lib/status-dot";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildCancellation } from "@/lib/cancellation";
import { conversationClosedReason } from "@/lib/session-lifecycle-rules";
import { expirePendingRescheduleProposals } from "@/lib/reschedule-proposal-expiry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ sessionId: string }>;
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

async function getAuthenticatedUser() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return session?.user ?? null;
}

async function getSessionConversation(sessionId: string) {
  return prisma.tutoringSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      rescheduleRequests: {
        where: { status: "PENDING" },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          proposedByUserId: true,
          respondingUserId: true,
          proposedStart: true,
          proposedEnd: true,
          reason: true,
          status: true,
          createdAt: true,
          proposedBy: {
            select: { name: true },
          },
        },
      },

      scheduledStart: true,
      scheduledEnd: true,
      meetingLocation: true,
      suggestedLocation: true,
      status: true,
      cancelledAt: true,
      cancellationReason: true,
      cancelledByUserId: true,
      request: {
        select: {
          id: true,
          status: true,
          arrangementType: true,
          arrangementStatus: true,
          arrangementCancelledAt: true,
          arrangementCancelledByUserId: true,
          arrangementCancellationReason: true,
          studentProfile: {
            select: {
              id: true,
              userId: true,
              status: true,
              profileVisibility: true,
              user: { select: { name: true, image: true } },
            },
          },
          offering: {
            select: {
              academicMateProfile: {
                select: {
                  id: true,
                  userId: true,
                  status: true,
                  verificationStatus: true,
                  profileVisibility: true,
                  studentProfile: { select: { status: true } },
                  user: { select: { name: true, image: true } },
                },
              },
              course: { select: { name: true } },
            },
          },
          conversation: {
            select: {
              id: true,
              studentMessagingEnabled: true,
              createdAt: true,
              updatedAt: true,
            },
          },
        },
      },
    },
  });
}

function isParticipant(
  userId: string,
  booking: NonNullable<
    Awaited<ReturnType<typeof getSessionConversation>>
  >,
) {
  return (
    booking.request.studentProfile.userId === userId ||
    booking.request.offering.academicMateProfile.userId === userId
  );
}

/* A cancelled request means the session is cancelled, even if the session row keeps its old status. */
function getEffectiveSessionStatus(
  booking: NonNullable<
    Awaited<ReturnType<typeof getSessionConversation>>
  >,
) {
  // A cancelled arrangement should not rewrite the history of completed or
  // already-started sessions. Only a still-scheduled future occurrence can be
  // treated as cancelled by the arrangement's terminal state.
  if (
    booking.request.arrangementStatus === "CANCELLED" &&
    booking.status === "SCHEDULED" &&
    booking.scheduledStart > new Date()
  ) {
    return "CANCELLED";
  }
  return booking.status;
}

export async function GET(
  _request: Request,
  { params }: RouteContext,
) {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return NextResponse.json(
        { error: "You must be signed in to view this conversation." },
        { status: 401 },
      );
    }

    const { sessionId } = await params;

    if (!sessionId?.trim() || sessionId.length > 100) {
      return NextResponse.json(
        { error: "A valid session ID is required." },
        { status: 400 },
      );
    }

    let booking = await getSessionConversation(sessionId);

    if (!booking) {
      return NextResponse.json(
        { error: "Session not found." },
        { status: 404 },
      );
    }

    if (!isParticipant(user.id, booking)) {
      return NextResponse.json(
        { error: "You are not authorised to access this conversation." },
        { status: 403 },
      );
    }

    // Only query expiry when this session has pending proposals and its original
    // start has passed. The scheduler also expires stale proposals in the
    // background; this read-path check covers local development and active chats.
    if (booking.scheduledStart <= new Date() && booking.rescheduleRequests.length > 0) {
      try {
        const expiry = await expirePendingRescheduleProposals(new Date(), {
          sessionId,
          limit: 20,
        });

        if (expiry.expired > 0) {
          const refreshedBooking = await getSessionConversation(sessionId);
          if (!refreshedBooking) {
            return NextResponse.json(
              { error: "Session not found." },
              { status: 404 },
            );
          }
          booking = refreshedBooking;
        }
      } catch (expiryError) {
        // Expiry processing must not make an otherwise valid conversation fail
        // to load. The response endpoint still refuses late acceptance.
        console.error("Unable to expire stale reschedule proposals on conversation read:", expiryError);
      }
    }

    if (!booking.request.conversation) {
      return NextResponse.json(
        { error: "The conversation for this session has not been created." },
        { status: 404 },
      );
    }

    const isStudent = booking.request.studentProfile.userId === user.id;
    const otherUser = isStudent
      ? booking.request.offering.academicMateProfile.user
      : booking.request.studentProfile.user;
    const sessionStatus = getEffectiveSessionStatus(booking);
    const requestIsActive = booking.request.status === "REQUESTED" || booking.request.status === "ACCEPTED";
    const mateProfile = booking.request.offering.academicMateProfile;
    let otherUserProfileHref: string | null = null;

    if (requestIsActive) {
      if (isStudent && mateProfile.status === "ACTIVE" && mateProfile.verificationStatus === "VERIFIED" && mateProfile.profileVisibility !== "PRIVATE") {
        otherUserProfileHref = `/student/academic-mate/${encodeURIComponent(mateProfile.id)}`;
      } else if (!isStudent && booking.request.studentProfile.profileVisibility !== "PRIVATE") {
        otherUserProfileHref = `/student/mates/${encodeURIComponent(booking.request.studentProfile.id)}`;
      }
    }

    return NextResponse.json({
    
      session: {
        id: booking.id,
        scheduledStart: booking.scheduledStart.toISOString(),
        scheduledEnd: booking.scheduledEnd.toISOString(),
        status: sessionStatus,
      },
      conversation: {
        id: booking.request.conversation.id,
        arrangementType: booking.request.arrangementType,
        arrangementStatus: booking.request.arrangementStatus,
        messagingClosedReason: conversationClosedReason(
          {
            arrangementStatus: booking.request.arrangementStatus,
            arrangementType: booking.request.arrangementType,
            session: { status: booking.status, scheduledEnd: booking.scheduledEnd },
          },
          Date.now(),
        ),
        cancellation: buildCancellation({
          viewerUserId: user.id,
          studentUserId: booking.request.studentProfile.userId,
          studentName: booking.request.studentProfile.user.name,
          mateUserId: booking.request.offering.academicMateProfile.userId,
          mateName: booking.request.offering.academicMateProfile.user.name,
          arrangementType: booking.request.arrangementType,
          arrangementStatus: booking.request.arrangementStatus,
          session: { ...booking, status: sessionStatus },
          arrangement: {
            cancelledAt: booking.request.arrangementCancelledAt,
            cancelledByUserId: booking.request.arrangementCancelledByUserId,
            cancellationReason: booking.request.arrangementCancellationReason,
          },
        }),
        courseName: booking.request.offering.course.name,
        studentMessagingEnabled:
          booking.request.conversation.studentMessagingEnabled,
        createdAt: booking.request.conversation.createdAt.toISOString(),
        updatedAt: booking.request.conversation.updatedAt.toISOString(),
        otherUserName: otherUser.name,
        otherUserImage: otherUser.image,
        otherUserTone: isStudent ? mateStatusTone(mateProfile.status, mateProfile.studentProfile?.status) : studentStatusTone(booking.request.studentProfile.status),
        otherUserProfileHref,
        session: {
          id: booking.id,
          scheduledStart: booking.scheduledStart.toISOString(),
          scheduledEnd: booking.scheduledEnd.toISOString(),
          status: sessionStatus,
          meetingLocation: booking.meetingLocation,
          suggestedLocation: booking.suggestedLocation,
          rescheduleProposals: booking.rescheduleRequests.map((proposal) => ({
            id: proposal.id,
            proposedByUserId: proposal.proposedByUserId,
            respondingUserId: proposal.respondingUserId,
            proposedByName: proposal.proposedBy.name,
            proposedStart: proposal.proposedStart.toISOString(),
            proposedEnd: proposal.proposedEnd.toISOString(),
            reason: proposal.reason,
            status: proposal.status,
            createdAt: proposal.createdAt.toISOString(),
          })),
        },
      },
      participantRole: isStudent ? "STUDENT" : "ACADEMIC_MATE",
    });
      
  } catch (error) {
    console.error(
      "GET /api/student/sessions/[sessionId]/conversation failed:",
      error,
    );

    return NextResponse.json(
      { error: "Unable to load the session conversation." },
      { status: 500 },
    );
  }
}


export async function PATCH(
  request: Request,
  { params }: RouteContext,
) {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return NextResponse.json(
        { error: "You must be signed in to manage messaging." },
        { status: 401 },
      );
    }

    const { sessionId } = await params;

    if (!sessionId?.trim() || sessionId.length > 100) {
      return NextResponse.json(
        { error: "A valid session ID is required." },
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
      Object.keys(body).length !== 1 ||
      typeof body.studentMessagingEnabled !== "boolean"
    ) {
      return NextResponse.json(
        {
          error:
            'Provide only "studentMessagingEnabled" as a boolean.',
        },
        { status: 400 },
      );
    }

    const studentMessagingEnabled: boolean =
      body.studentMessagingEnabled;

    const booking = await getSessionConversation(sessionId);

    if (!booking) {
      return NextResponse.json(
        { error: "Session not found." },
        { status: 404 },
      );
    }

    if (
      booking.request.offering.academicMateProfile.userId !== user.id
    ) {
      return NextResponse.json(
        {
          error:
            "Only the Academic Mate for this session can change student messaging.",
        },
        { status: 403 },
      );
    }

    if (!booking.request.conversation) {
      return NextResponse.json(
        {
          error:
            "The conversation for this session has not been created.",
        },
        { status: 404 },
      );
    }

    if (booking.request.arrangementStatus === "CANCELLED") {
      return NextResponse.json(
        {
          error:
            "This tutoring arrangement has been cancelled. Messaging settings can no longer be changed.",
        },
        { status: 409 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const currentSession = await tx.tutoringSession.findUnique({
        where: { id: sessionId },
        select: {
          status: true,
          request: {
            select: {
              arrangementStatus: true,
              conversation: {
                select: {
                  id: true,
                },
              },
            },
          },
        },
      });

      if (!currentSession || !currentSession.request.conversation) {
        return { kind: "not-found" as const };
      }

      const arrangementStatus = String(currentSession.request.arrangementStatus).toUpperCase();

      if (arrangementStatus === "CANCELLED") {
        return { kind: "cancelled" as const };
      }

      const conversation = await tx.conversation.update({
        where: {
          id: currentSession.request.conversation.id,
        },
        data: {
          studentMessagingEnabled,
        },
        select: {
          id: true,
          studentMessagingEnabled: true,
          updatedAt: true,
        },
      });

      return {
        kind: "updated" as const,
        conversation,
      };
    });

    if (result.kind === "not-found") {
      return NextResponse.json(
        {
          error:
            "The session or its conversation could not be found.",
        },
        { status: 404 },
      );
    }

    if (result.kind === "cancelled") {
      return NextResponse.json(
        {
          error:
            "This tutoring arrangement has been cancelled. Messaging settings can no longer be changed.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json({
      message: result.conversation.studentMessagingEnabled
        ? "Student messaging has been reopened."
        : "Student messaging has been paused.",
      conversation: {
        ...result.conversation,
        updatedAt: result.conversation.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error(
      "PATCH /api/student/sessions/[sessionId]/conversation failed:",
      error,
    );

    return NextResponse.json(
      { error: "Unable to update messaging settings." },
      { status: 500 },
    );
  }
}
