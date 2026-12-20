import { NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin/guard";
import { recordAudit } from "@/lib/admin/audit";
import { canAccessUniversity } from "@/lib/admin/permissions";
import { checkRevokeReason, revokeNote } from "@/lib/admin/verification-revoke";
import { notifyOnce } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { verificationRevokedNotification } from "@/lib/verification-notification";

/**
 * POST /api/admin/academic-mates/verification/[academicMateId]/revoke
 *
 * Takes back the verification of an Academic Mate who was verified. The profile goes back to "rejected", so it stops
 * appearing in search and cannot be requested until the mate applies again. A written reason is required: it is saved
 * in the verification history (the mate reads it) and in the audit trail. The change, its history, its audit row and
 * the mate's notice are saved together.
 */
export async function POST(request: Request, context: { params: Promise<{ academicMateId: string }> }) {
  try {
    const auth = await authorizeAdmin("verification:review");
    if (!auth.ok) return auth.response;
    const { admin, context: requestContext } = auth;

    const { academicMateId } = await context.params;
    if (!academicMateId.trim() || academicMateId.length > 100) return NextResponse.json({ error: "Invalid Academic Mate ID." }, { status: 400 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must contain valid JSON." }, { status: 400 });
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
    const checked = checkRevokeReason((body as Record<string, unknown>).reason);
    if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });

    const mate = await prisma.academicMateProfile.findUnique({
      where: { id: academicMateId },
      select: { id: true, userId: true, universityId: true, verificationStatus: true },
    });
    if (!mate) return NextResponse.json({ error: "Academic Mate profile not found." }, { status: 404 });
    if (!canAccessUniversity(admin.scope, mate.universityId)) {
      return NextResponse.json({ error: "You do not have access to this university's Academic Mate records." }, { status: 403 });
    }
    if (mate.userId === admin.userId) {
      return NextResponse.json({ error: "This is your own profile, so another admin has to withdraw its verification." }, { status: 403 });
    }
    if (mate.verificationStatus !== "VERIFIED") {
      return NextResponse.json({ error: "Only a verified Academic Mate can have verification withdrawn." }, { status: 409 });
    }

    const reviewedAt = new Date();
    const history = await prisma.$transaction(async (tx) => {
      // The status is checked again inside the transaction, so two admins cannot both withdraw it.
      const changed = await tx.academicMateProfile.updateMany({
        where: { id: mate.id, verificationStatus: "VERIFIED" },
        data: { verificationStatus: "REJECTED", verifiedAt: null, verifiedByAdminId: admin.adminId },
      });
      if (changed.count !== 1) throw new Error("VERIFICATION_STATE_CHANGED");
      const record = await tx.academicMateVerification.create({
        data: { academicMateProfileId: mate.id, status: "REJECTED", notes: revokeNote(checked.reason), reviewedByAdminId: admin.adminId, reviewedAt },
        select: { id: true },
      });
      await recordAudit(tx, {
        actor: admin,
        action: "VERIFICATION_REVOKED",
        targetType: "ACADEMIC_MATE",
        targetId: mate.id,
        universityId: mate.universityId,
        summary: "Withdrew the verification of an Academic Mate profile",
        metadata: { reason: checked.reason },
        context: requestContext,
      });
      await notifyOnce(tx, [verificationRevokedNotification({ userId: mate.userId, historyId: record.id })]);
      return record;
    });

    return NextResponse.json({
      message: "Verification withdrawn. The Academic Mate has been told and can apply again.",
      verification: { id: history.id, status: "REJECTED", reviewedAt: reviewedAt.toISOString() },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "VERIFICATION_STATE_CHANGED") {
      return NextResponse.json({ error: "This profile is no longer verified. Refresh the page to see its current state." }, { status: 409 });
    }
    console.error("POST /api/admin/academic-mates/verification/[academicMateId]/revoke failed:", error);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
