import { NextResponse } from "next/server";
import { authorizeAdmin, type AdminContext } from "@/lib/admin/guard";
import { recordAudit } from "@/lib/admin/audit";
import { canAccessUniversity } from "@/lib/admin/permissions";
import { finalProgrammeYear } from "@/lib/graduate-rules";
import { notifyOnce } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { decisionProblem, statusChangeSummary, statusTargetLabel, type ChangeTarget } from "@/lib/status-change-rules";
import { statusRequestDecisionNotification } from "@/lib/status-request-notification";
import { purgeDate } from "@/lib/verification-evidence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NO_STORE });
type Params = { params: Promise<{ requestId: string }> };

const DETAIL = {
  id: true, userId: true, state: true, fromStatus: true, toStatus: true, graduationYear: true, note: true, decisionReason: true, createdAt: true, reviewedAt: true,
  reviewedByAdmin: { select: { user: { select: { name: true } } } },
  evidence: { select: { id: true, kind: true, contentType: true, sizeBytes: true, createdAt: true }, orderBy: { createdAt: "asc" as const } },
  studentProfile: {
    select: {
      id: true, studentId: true, status: true, graduationYear: true, universityId: true, programmeId: true,
      university: { select: { name: true } }, programme: { select: { name: true } }, user: { select: { name: true, email: true } },
    },
  },
};

class Conflict extends Error {}

/** Refuses a request outside the admin's universities, and an admin's own request. Returns the response to send on refusal. */
function refusal(admin: AdminContext, universityId: string, ownerUserId: string) {
  if (!canAccessUniversity(admin.scope, universityId)) return fail("You do not have access to this university's records.", 403);
  if (ownerUserId === admin.userId) return fail("This is your own request, so another admin has to review it.", 403);
  return null;
}

export async function GET(_request: Request, { params }: Params) {
  try {
    const auth = await authorizeAdmin("verification:review");
    if (!auth.ok) return auth.response;
    const { requestId } = await params;
    const row = await prisma.studentStatusRequest.findUnique({ where: { id: requestId }, select: DETAIL });
    if (!row) return fail("Request not found.", 404);
    if (!canAccessUniversity(auth.admin.scope, row.studentProfile.universityId)) return fail("You do not have access to this university's records.", 403);
    return NextResponse.json({
      id: row.id, state: row.state, fromStatus: row.fromStatus, toStatus: row.toStatus, graduationYear: row.graduationYear, note: row.note,
      decisionReason: row.decisionReason, createdAt: row.createdAt.toISOString(), reviewedAt: row.reviewedAt?.toISOString() ?? null, reviewedBy: row.reviewedByAdmin?.user.name ?? null,
      own: row.userId === auth.admin.userId,
      student: {
        name: row.studentProfile.user.name, email: row.studentProfile.user.email, studentId: row.studentProfile.studentId, status: row.studentProfile.status,
        graduationYear: row.studentProfile.graduationYear, university: row.studentProfile.university.name, programme: row.studentProfile.programme.name,
      },
      documents: row.evidence.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })),
    }, { headers: NO_STORE });
  } catch (error) {
    console.error("GET /api/admin/status-requests/[requestId] failed:", error);
    return fail("Unable to load this request.", 500);
  }
}

/** { decision: "APPROVED" | "REJECTED", reason?: string }. Approving changes the student's status; rejecting needs a reason they can read. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const auth = await authorizeAdmin("verification:review");
    if (!auth.ok) return auth.response;
    const { requestId } = await params;
    let body: unknown;
    try { body = await request.json(); } catch { return fail("Send a valid request.", 400); }
    const input = (body ?? {}) as Record<string, unknown>;
    const problem = decisionProblem(input.decision, input.reason);
    if (problem) return fail(problem, 400);
    const decision = input.decision as "APPROVED" | "REJECTED";
    const reason = decision === "REJECTED" ? (input.reason as string).trim() : null;

    const row = await prisma.studentStatusRequest.findUnique({ where: { id: requestId }, select: DETAIL });
    if (!row) return fail("Request not found.", 404);
    const refused = refusal(auth.admin, row.studentProfile.universityId, row.userId);
    if (refused) return refused;
    if (row.state !== "PENDING") return fail("This request has already been decided.", 409);

    const target = row.toStatus as ChangeTarget;
    const now = new Date();
    try {
      await prisma.$transaction(async (tx) => {
        // Claim the request first: of two admins deciding at once, only one gets past this line.
        const claimed = await tx.studentStatusRequest.updateMany({
          where: { id: row.id, state: "PENDING" },
          data: { state: decision, openKey: null, decisionReason: reason, reviewedByAdminId: auth.admin.adminId, reviewedAt: now },
        });
        if (claimed.count !== 1) throw new Conflict("This request has already been decided.");
        await tx.studentStatusEvidence.updateMany({ where: { requestId: row.id }, data: { purgeAfter: purgeDate(decision === "APPROVED" ? "VERIFIED" : "REJECTED", now) } });

        if (decision === "APPROVED") {
          const current = await tx.studentProfile.findUnique({ where: { id: row.studentProfile.id }, select: { status: true } });
          if (!current || current.status !== row.fromStatus) throw new Conflict("The student's status has changed since this request was sent, so it cannot be approved.");
          // Like sign-up for a graduate, the profile moves to the last year of the programme.
          const years = await tx.programmeYear.findMany({ where: { programmeId: row.studentProfile.programmeId }, select: { id: true, yearNumber: true } });
          const last = finalProgrammeYear(years);
          await tx.studentProfile.update({ where: { id: row.studentProfile.id }, data: { status: target, graduationYear: row.graduationYear, ...(last ? { programmeYearId: last.id } : {}) } });
        }

        await recordAudit(tx, {
          actor: auth.admin, action: decision === "APPROVED" ? "STATUS_CHANGE_APPROVED" : "STATUS_CHANGE_REJECTED", targetType: "STUDENT", targetId: row.studentProfile.id, universityId: row.studentProfile.universityId,
          summary: `${decision === "APPROVED" ? "Approved" : "Rejected"}: ${statusChangeSummary(target, row.graduationYear)}`,
          metadata: { requestId: row.id, from: row.fromStatus, to: target, graduationYear: row.graduationYear, reason }, context: auth.context,
        });
        await notifyOnce(tx, [statusRequestDecisionNotification({ userId: row.userId, requestId: row.id, decision, target, reason })]);
      });
    } catch (error) {
      if (error instanceof Conflict) return fail(error.message, 409);
      throw error;
    }
    return NextResponse.json({ ok: true, state: decision, label: statusTargetLabel(target) }, { headers: NO_STORE });
  } catch (error) {
    console.error("PATCH /api/admin/status-requests/[requestId] failed:", error);
    return fail("Unable to save this decision.", 500);
  }
}
