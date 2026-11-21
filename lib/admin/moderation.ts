import { dayRangeFilter } from "./date-range";
import { prisma } from "@/lib/prisma";
import { recordAudit } from "./audit";
import type { AdminContext } from "./guard";
import { canAccessUniversity } from "./permissions";
import type { RequestContext } from "./request-context";
import { REASON_MAX, REASON_MIN, REVIEW_PAGE_SIZE, REVIEW_STUDENT_PAGE_SIZE, type ConversationView, type ReviewPage, type ReviewRow, type StudentReviewPage } from "./moderation-types";
import { sessionScope } from "./disputes";

type Fail = { ok: false; status: 400 | 403 | 404 | 409; error: string };
const fail = (status: 400 | 403 | 404 | 409, error: string): Fail => ({ ok: false, status, error });
const reasonProblem = (reason: string) => (reason.length < REASON_MIN || reason.length > REASON_MAX ? `Give a reason of ${REASON_MIN} to ${REASON_MAX} characters.` : null);

// ------------------------------------------------------------------ reviews

type ReviewInput = { q: string; state: string; page: number; from?: string; to?: string };

function reviewWhere(admin: AdminContext, input: ReviewInput) {
  const q = input.q.trim().slice(0, 100);
  const written = dayRangeFilter(input.from, input.to);
  return {
    session: { is: sessionScope(admin) },
    ...(written ? { createdAt: written } : {}),
    ...(input.state === "hidden" ? { hiddenAt: { not: null } } : input.state === "visible" ? { hiddenAt: null } : {}),
    ...(q ? { OR: [{ comment: { contains: q, mode: "insensitive" as const } }, { reviewerUser: { is: { name: { contains: q, mode: "insensitive" as const } } } }, { mateProfile: { is: { user: { is: { name: { contains: q, mode: "insensitive" as const } } } } } }] } : {}),
  };
}

const reviewSelect = {
  id: true, rating: true, comment: true, createdAt: true, hiddenAt: true, hiddenReason: true, reviewerUserId: true, mateProfileId: true,
  reviewerUser: { select: { name: true } },
  mateProfile: { select: { user: { select: { name: true } }, university: { select: { code: true } } } },
  session: { select: { request: { select: { offering: { select: { course: { select: { code: true } } } } } } } },
} as const;

type ReviewDbRow = {
  id: string; rating: number; comment: string | null; createdAt: Date; hiddenAt: Date | null; hiddenReason: string | null;
  reviewerUserId: string; mateProfileId: string;
  reviewerUser: { name: string };
  mateProfile: { user: { name: string }; university: { code: string } };
  session: { request: { offering: { course: { code: string } } } };
};

function toReviewRow(row: ReviewDbRow): ReviewRow {
  return {
    id: row.id,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.createdAt.toISOString(),
    reviewer: row.reviewerUser.name,
    reviewerId: row.reviewerUserId,
    mate: row.mateProfile.user.name,
    mateId: row.mateProfileId,
    course: row.session.request.offering.course.code,
    university: row.mateProfile.university.code,
    hidden: row.hiddenAt !== null,
    hiddenReason: row.hiddenReason,
  };
}

export async function listReviews(admin: AdminContext, input: ReviewInput): Promise<ReviewPage> {
  const page = Math.max(1, Math.min(10000, Math.floor(input.page) || 1));
  const where = reviewWhere(admin, input);
  const [total, rows] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * REVIEW_PAGE_SIZE,
      take: REVIEW_PAGE_SIZE,
      select: reviewSelect,
    }),
  ]);
  return {
    items: rows.map(toReviewRow),
    page,
    pageCount: Math.max(1, Math.ceil(total / REVIEW_PAGE_SIZE)),
    total,
  };
}

/**
 * The same reviews, grouped by the student who wrote them. Pages are pages of students (most recently active first),
 * so a student's reviews are never split across pages. Filters apply to reviews: a student appears only with the
 * reviews that match.
 */
export async function listReviewsByStudent(admin: AdminContext, input: ReviewInput): Promise<StudentReviewPage> {
  const page = Math.max(1, Math.min(10000, Math.floor(input.page) || 1));
  const where = reviewWhere(admin, input);
  // Newest first, so the first time a student is seen is their most recent review.
  const light = await prisma.review.findMany({ where, orderBy: { createdAt: "desc" }, select: { reviewerUserId: true } });
  const studentIds = [...new Set(light.map((row) => row.reviewerUserId))];
  const pageIds = studentIds.slice((page - 1) * REVIEW_STUDENT_PAGE_SIZE, page * REVIEW_STUDENT_PAGE_SIZE);
  const rows = pageIds.length
    ? await prisma.review.findMany({ where: { AND: [where, { reviewerUserId: { in: pageIds } }] }, orderBy: { createdAt: "desc" }, select: reviewSelect })
    : [];
  const byStudent = new Map<string, ReviewRow[]>();
  for (const row of rows.map(toReviewRow)) byStudent.set(row.reviewerId, [...(byStudent.get(row.reviewerId) ?? []), row]);
  const groups = pageIds.flatMap((studentId) => {
    const reviews = byStudent.get(studentId) ?? [];
    if (!reviews.length) return [];
    const mates = new Map<string, { id: string; name: string; count: number }>();
    for (const review of reviews) {
      const entry = mates.get(review.mateId);
      if (entry) entry.count++;
      else mates.set(review.mateId, { id: review.mateId, name: review.mate, count: 1 });
    }
    return [{
      studentId,
      student: reviews[0].reviewer,
      reviewCount: reviews.length,
      hiddenCount: reviews.filter((review) => review.hidden).length,
      averageRating: Math.round((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length) * 10) / 10,
      lastReviewedAt: reviews[0].createdAt,
      mates: [...mates.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      reviews,
    }];
  });
  return { groups, page, pageCount: Math.max(1, Math.ceil(studentIds.length / REVIEW_STUDENT_PAGE_SIZE)), total: studentIds.length, reviewTotal: light.length };
}

/** Hides or restores one review. A hidden review stays on record but is not shown to students or counted in ratings. */
export async function setReviewHidden(admin: AdminContext, input: { reviewId: string; hidden: boolean; reason: string; context: RequestContext }): Promise<{ ok: true; message: string } | Fail> {
  const reason = input.reason.trim();
  const problem = reasonProblem(reason);
  if (problem) return fail(400, problem);
  return prisma.$transaction(async (tx) => {
    const review = await tx.review.findUnique({ where: { id: input.reviewId }, select: { id: true, hiddenAt: true, mateProfile: { select: { universityId: true, user: { select: { name: true } } } } } });
    if (!review || !canAccessUniversity(admin.scope, review.mateProfile.universityId)) return fail(404, "Review not found.");
    if (input.hidden === (review.hiddenAt !== null)) return fail(409, input.hidden ? "This review is already hidden." : "This review is not hidden.");
    await tx.review.update({ where: { id: review.id }, data: input.hidden ? { hiddenAt: new Date(), hiddenByAdminId: admin.adminId, hiddenReason: reason } : { hiddenAt: null, hiddenByAdminId: null, hiddenReason: null } });
    await recordAudit(tx, {
      actor: admin,
      action: input.hidden ? "REVIEW_HIDDEN" : "REVIEW_RESTORED",
      targetType: "REVIEW",
      targetId: review.id,
      universityId: review.mateProfile.universityId,
      summary: `${input.hidden ? "Hid" : "Restored"} a review of ${review.mateProfile.user.name}`,
      metadata: { reason },
      context: input.context,
    });
    return { ok: true as const, message: input.hidden ? "Review hidden." : "Review restored." };
  });
}

// ----------------------------------------------------------------- messages

const MESSAGE_LIMIT = 200;

/**
 * Reads the conversation of one request. Private messages are sensitive, so a reason is required,
 * the read is written to the audit log in the same transaction, and only roles with messages:view get here.
 */
export async function viewConversation(admin: AdminContext, input: { requestId: string; reason: string; context: RequestContext }): Promise<({ ok: true } & ConversationView) | Fail> {
  const reason = input.reason.trim();
  const problem = reasonProblem(reason);
  if (problem) return fail(400, problem);
  return prisma.$transaction(async (tx) => {
    const request = await tx.mateRequest.findUnique({ where: { id: input.requestId }, select: { id: true, universityId: true, conversation: { select: { id: true, studentMessagingEnabled: true } } } });
    if (!request || !canAccessUniversity(admin.scope, request.universityId)) return fail(404, "Request not found.");
    if (!request.conversation) return fail(404, "This request has no conversation yet.");
    const rows = await tx.message.findMany({
      where: { conversationId: request.conversation.id },
      orderBy: { createdAt: "desc" },
      take: MESSAGE_LIMIT + 1,
      select: { id: true, body: true, createdAt: true, senderUser: { select: { name: true } } },
    });
    await recordAudit(tx, { actor: admin, action: "MESSAGES_VIEWED", targetType: "CONVERSATION", targetId: request.conversation.id, universityId: request.universityId, summary: "Read a conversation", metadata: { requestId: request.id, reason }, context: input.context });
    return {
      ok: true as const,
      messagingEnabled: request.conversation.studentMessagingEnabled,
      more: rows.length > MESSAGE_LIMIT,
      messages: rows.slice(0, MESSAGE_LIMIT).reverse().map((row) => ({ id: row.id, sender: row.senderUser.name, body: row.body, createdAt: row.createdAt.toISOString() })),
    };
  });
}

/** Turns the student's ability to send messages in one conversation off or on. */
export async function setMessagingEnabled(admin: AdminContext, input: { requestId: string; enabled: boolean; reason: string; context: RequestContext }): Promise<{ ok: true; message: string } | Fail> {
  const reason = input.reason.trim();
  const problem = reasonProblem(reason);
  if (problem) return fail(400, problem);
  return prisma.$transaction(async (tx) => {
    const request = await tx.mateRequest.findUnique({ where: { id: input.requestId }, select: { id: true, universityId: true, conversation: { select: { id: true, studentMessagingEnabled: true } } } });
    if (!request || !canAccessUniversity(admin.scope, request.universityId)) return fail(404, "Request not found.");
    if (!request.conversation) return fail(404, "This request has no conversation yet.");
    if (request.conversation.studentMessagingEnabled === input.enabled) return fail(409, input.enabled ? "Messaging is already on." : "Messaging is already off.");
    await tx.conversation.update({ where: { id: request.conversation.id }, data: { studentMessagingEnabled: input.enabled } });
    await recordAudit(tx, { actor: admin, action: input.enabled ? "MESSAGING_ENABLED" : "MESSAGING_DISABLED", targetType: "CONVERSATION", targetId: request.conversation.id, universityId: request.universityId, summary: `${input.enabled ? "Turned on" : "Turned off"} the student’s messaging in a conversation`, metadata: { reason }, context: input.context });
    return { ok: true as const, message: input.enabled ? "Messaging turned on." : "Messaging turned off." };
  });
}
