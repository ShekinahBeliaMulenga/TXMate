import { prisma } from "@/lib/prisma";
import type { ReportRole, ReportSessionInput } from "@/lib/attendance-report";
import type { ReportIdentity } from "@/lib/attendance-report-pdf";

/** Most sessions one report will include. A range above this has to be narrowed, so a download never times out. */
export const REPORT_SESSION_LIMIT = 5000;

export type ReportRoles = { student: boolean; mate: boolean };

/** Which reports this person can ask for: students always have one, Academic Mates also have a tutoring one. */
export async function loadReportRoles(userId: string): Promise<ReportRoles> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { studentProfile: { select: { id: true } }, academicMate: { select: { id: true } } },
  });
  return { student: Boolean(user?.studentProfile), mate: Boolean(user?.academicMate) };
}

export async function loadReportIdentity(userId: string): Promise<ReportIdentity> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      studentProfile: { select: { studentId: true, programme: { select: { name: true } }, university: { select: { name: true } } } },
    },
  });
  return {
    name: user?.name ?? "",
    studentId: user?.studentProfile?.studentId ?? null,
    programme: user?.studentProfile?.programme.name ?? null,
    university: user?.studentProfile?.university.name ?? null,
  };
}

/**
 * The person's own sessions whose start falls in the range, oldest first. Only sessions where they are the student
 * (or, for the Academic Mate report, the tutor) are returned, so nobody can read someone else's attendance.
 */
export async function loadReportSessions(input: { userId: string; role: ReportRole; from: Date | null; to: Date | null }): Promise<{ sessions: ReportSessionInput[]; truncated: boolean }> {
  const ownership = input.role === "STUDENT"
    ? { request: { is: { studentProfile: { is: { userId: input.userId } } } } }
    : { request: { is: { offering: { is: { academicMateProfile: { is: { userId: input.userId } } } } } } };

  const rows = await prisma.tutoringSession.findMany({
    where: {
      ...ownership,
      ...(input.from || input.to ? { scheduledStart: { ...(input.from ? { gte: input.from } : {}), ...(input.to ? { lte: input.to } : {}) } } : {}),
    },
    orderBy: [{ scheduledStart: "asc" }, { id: "asc" }],
    take: REPORT_SESSION_LIMIT + 1,
    select: {
      id: true,
      scheduledStart: true,
      scheduledEnd: true,
      occurrenceSlotStart: true,
      groupId: true,
      status: true,
      completedAt: true,
      studentCompletionConfirmedAt: true,
      mateCompletionConfirmedAt: true,
      completionDisputedAt: true,
      completionReviewRequiredAt: true,
      cancelledAt: true,
      cancelledByUserId: true,
      cancellationReason: true,
      attendance: { select: { status: true, studentAttended: true, mateConfirmedStudentAttended: true, studentAnswerChanges: true, studentRespondedAt: true } },
      request: {
        select: {
          status: true,
          arrangementStatus: true,
          arrangementType: true,
          arrangementCancelledAt: true,
          arrangementCancelledByUserId: true,
          arrangementCancellationReason: true,
          studentProfile: { select: { userId: true, user: { select: { name: true } } } },
          offering: { select: { course: { select: { code: true, name: true } }, academicMateProfile: { select: { userId: true, user: { select: { name: true } } } } } },
        },
      },
    },
  });

  const truncated = rows.length > REPORT_SESSION_LIMIT;
  const sessions = rows.slice(0, REPORT_SESSION_LIMIT).map((row): ReportSessionInput => ({
    id: row.id,
    scheduledStart: row.scheduledStart,
    scheduledEnd: row.scheduledEnd,
    occurrenceSlotStart: row.occurrenceSlotStart,
    groupId: row.groupId,
    status: row.status,
    completedAt: row.completedAt,
    studentCompletionConfirmedAt: row.studentCompletionConfirmedAt,
    mateCompletionConfirmedAt: row.mateCompletionConfirmedAt,
    completionDisputedAt: row.completionDisputedAt,
    completionReviewRequiredAt: row.completionReviewRequiredAt,
    cancelledAt: row.cancelledAt,
    cancelledByUserId: row.cancelledByUserId,
    cancellationReason: row.cancellationReason,
    attendance: row.attendance,
    requestStatus: row.request.status,
    arrangementStatus: row.request.arrangementStatus,
    arrangementType: row.request.arrangementType,
    arrangementCancelledAt: row.request.arrangementCancelledAt,
    arrangementCancelledByUserId: row.request.arrangementCancelledByUserId,
    arrangementCancellationReason: row.request.arrangementCancellationReason,
    courseCode: row.request.offering.course.code,
    courseName: row.request.offering.course.name,
    studentUserId: row.request.studentProfile.userId,
    studentName: row.request.studentProfile.user.name,
    mateUserId: row.request.offering.academicMateProfile.userId,
    mateName: row.request.offering.academicMateProfile.user.name,
  }));
  return { sessions, truncated };
}
