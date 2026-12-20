import { prisma } from "@/lib/prisma";
import { adminSessionState } from "./session-state";
import { roundedAverage, tally, type Tally } from "./user-activity-math";

export type { Tally };

/** What an admin can see about how a person uses TXMate: counts and short recent lists. Never message text. */
export type UserActivity = {
  lastSignInAt: string | null;
  student: null | {
    sessions: Tally;
    requests: Tally;
    reviewsWritten: { count: number; average: number | null };
    statusRequests: Array<{ id: string; from: string; to: string; state: string; graduationYear: number; createdAt: string; reviewedAt: string | null }>;
  };
  mate: null | {
    sessions: Tally;
    requests: Tally;
    reviewsReceived: { count: number; average: number | null; hidden: number };
    verifications: Array<{ id: string; status: string; notes: string | null; createdAt: string; reviewedAt: string | null }>;
  };
  recentSessions: Array<{ id: string; role: "STUDENT" | "MATE"; course: string; otherName: string; state: string; start: string }>;
  cases: Array<{ id: string; title: string; status: string; category: string; createdAt: string }>;
};

const RECENT = 8;
const SHORT = 5;

/** Reads the activity of one account. The caller has already checked the admin may see this person. */
export async function loadUserActivity(input: { userId: string; studentProfileId: string | null; mateProfileId: string | null }): Promise<UserActivity> {
  const { userId, studentProfileId, mateProfileId } = input;
  const sessionScopes = [
    ...(studentProfileId ? [{ request: { studentProfileId } }] : []),
    ...(mateProfileId ? [{ request: { offering: { academicMateProfileId: mateProfileId } } }] : []),
  ];

  const [lastSignIn, studentSessions, studentRequests, written, statusRequests, mateSessions, mateRequests, received, hidden, verifications, recent, cases] = await Promise.all([
    prisma.session.aggregate({ where: { userId }, _max: { createdAt: true } }),
    studentProfileId ? prisma.tutoringSession.groupBy({ by: ["status"], where: { request: { studentProfileId } }, _count: { _all: true } }) : null,
    studentProfileId ? prisma.mateRequest.groupBy({ by: ["status"], where: { studentProfileId }, _count: { _all: true } }) : null,
    studentProfileId ? prisma.review.aggregate({ where: { reviewerUserId: userId, hiddenAt: null }, _count: { _all: true }, _avg: { rating: true } }) : null,
    studentProfileId ? prisma.studentStatusRequest.findMany({ where: { studentProfileId }, orderBy: { createdAt: "desc" }, take: SHORT, select: { id: true, fromStatus: true, toStatus: true, state: true, graduationYear: true, createdAt: true, reviewedAt: true } }) : null,
    mateProfileId ? prisma.tutoringSession.groupBy({ by: ["status"], where: { request: { offering: { academicMateProfileId: mateProfileId } } }, _count: { _all: true } }) : null,
    mateProfileId ? prisma.mateRequest.groupBy({ by: ["status"], where: { offering: { academicMateProfileId: mateProfileId } }, _count: { _all: true } }) : null,
    mateProfileId ? prisma.review.aggregate({ where: { mateProfileId, hiddenAt: null }, _count: { _all: true }, _avg: { rating: true } }) : null,
    mateProfileId ? prisma.review.count({ where: { mateProfileId, hiddenAt: { not: null } } }) : null,
    mateProfileId ? prisma.academicMateVerification.findMany({ where: { academicMateProfileId: mateProfileId }, orderBy: { createdAt: "desc" }, take: SHORT, select: { id: true, status: true, notes: true, createdAt: true, reviewedAt: true } }) : null,
    sessionScopes.length
      ? prisma.tutoringSession.findMany({
          where: { OR: sessionScopes },
          orderBy: { scheduledStart: "desc" },
          take: RECENT,
          select: {
            id: true, status: true, scheduledStart: true, scheduledEnd: true, completedAt: true,
            studentCompletionConfirmedAt: true, mateCompletionConfirmedAt: true, completionDisputedAt: true, completionReviewRequiredAt: true,
            attendance: { select: { status: true, studentAttended: true, mateConfirmedStudentAttended: true, disputeReason: true, resolvedAt: true } },
            request: { select: { status: true, arrangementStatus: true, studentProfileId: true, studentProfile: { select: { user: { select: { name: true } } } }, offering: { select: { course: { select: { code: true, name: true } }, academicMateProfile: { select: { user: { select: { name: true } } } } } } } },
          },
        })
      : [],
    prisma.supportCase.findMany({ where: { OR: [{ reporterUserId: userId }, { subjectUserId: userId }] }, orderBy: { createdAt: "desc" }, take: SHORT, select: { id: true, title: true, status: true, category: true, createdAt: true } }),
  ]);

  const now = Date.now();
  const rows = (groups: Array<{ status: string; _count: { _all: number } }>) => tally(groups.map((group) => ({ key: group.status, count: group._count._all })));

  return {
    lastSignInAt: lastSignIn._max.createdAt ? lastSignIn._max.createdAt.toISOString() : null,
    student: studentProfileId
      ? {
          sessions: rows(studentSessions ?? []),
          requests: rows(studentRequests ?? []),
          reviewsWritten: { count: written?._count._all ?? 0, average: roundedAverage(written?._avg.rating, written?._count._all ?? 0) },
          statusRequests: (statusRequests ?? []).map((item) => ({ id: item.id, from: item.fromStatus, to: item.toStatus, state: item.state, graduationYear: item.graduationYear, createdAt: item.createdAt.toISOString(), reviewedAt: item.reviewedAt ? item.reviewedAt.toISOString() : null })),
        }
      : null,
    mate: mateProfileId
      ? {
          sessions: rows(mateSessions ?? []),
          requests: rows(mateRequests ?? []),
          reviewsReceived: { count: received?._count._all ?? 0, average: roundedAverage(received?._avg.rating, received?._count._all ?? 0), hidden: hidden ?? 0 },
          verifications: (verifications ?? []).map((item) => ({ id: item.id, status: item.status, notes: item.notes, createdAt: item.createdAt.toISOString(), reviewedAt: item.reviewedAt ? item.reviewedAt.toISOString() : null })),
        }
      : null,
    recentSessions: recent.map((session) => {
      const asStudent = studentProfileId !== null && session.request.studentProfileId === studentProfileId;
      return {
        id: session.id,
        role: asStudent ? ("STUDENT" as const) : ("MATE" as const),
        course: `${session.request.offering.course.code} ${session.request.offering.course.name}`,
        otherName: asStudent ? session.request.offering.academicMateProfile.user.name : session.request.studentProfile.user.name,
        state: adminSessionState({
          status: session.status,
          scheduledStart: session.scheduledStart,
          scheduledEnd: session.scheduledEnd,
          requestStatus: session.request.status,
          arrangementStatus: session.request.arrangementStatus,
          completedAt: session.completedAt,
          studentCompletionConfirmedAt: session.studentCompletionConfirmedAt,
          mateCompletionConfirmedAt: session.mateCompletionConfirmedAt,
          completionDisputedAt: session.completionDisputedAt,
          completionReviewRequiredAt: session.completionReviewRequiredAt,
          attendance: session.attendance,
        }, now),
        start: session.scheduledStart.toISOString(),
      };
    }),
    cases: cases.map((item) => ({ id: item.id, title: item.title, status: item.status, category: item.category, createdAt: item.createdAt.toISOString() })),
  };
}
