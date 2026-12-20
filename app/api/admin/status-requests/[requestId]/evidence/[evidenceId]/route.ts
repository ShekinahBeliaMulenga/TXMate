import { NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin/guard";
import { recordAudit } from "@/lib/admin/audit";
import { canAccessUniversity } from "@/lib/admin/permissions";
import { prisma } from "@/lib/prisma";
import { getR2PrivateUrl } from "@/lib/r2";
import { ADMIN_LINK_SECONDS, EVIDENCE_LABEL } from "@/lib/verification-evidence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NO_STORE });

/** A link that opens the document for a minute. Every link handed out is written to the audit log. */
export async function GET(_request: Request, { params }: { params: Promise<{ requestId: string; evidenceId: string }> }) {
  try {
    const auth = await authorizeAdmin("verification:review");
    if (!auth.ok) return auth.response;
    const { requestId, evidenceId } = await params;
    const evidence = await prisma.studentStatusEvidence.findFirst({
      where: { id: evidenceId, requestId },
      select: { id: true, kind: true, storageKey: true, contentType: true, request: { select: { userId: true, studentProfile: { select: { id: true, universityId: true } } } } },
    });
    if (!evidence) return fail("Document not found.", 404);
    const owner = evidence.request.studentProfile;
    if (!canAccessUniversity(auth.admin.scope, owner.universityId)) return fail("You do not have access to this university's records.", 403);
    // An admin who is also the student must not open or judge their own documents.
    if (evidence.request.userId === auth.admin.userId) return fail("This is your own request, so another admin has to review it.", 403);

    const url = await getR2PrivateUrl(evidence.storageKey, ADMIN_LINK_SECONDS, evidence.contentType);
    await recordAudit(prisma, {
      actor: auth.admin, action: "STATUS_CHANGE_EVIDENCE_VIEWED", targetType: "STUDENT", targetId: owner.id, universityId: owner.universityId,
      summary: `Opened a ${EVIDENCE_LABEL[evidence.kind].toLowerCase()}`, metadata: { requestId, evidenceId: evidence.id, kind: evidence.kind }, context: auth.context,
    });
    return NextResponse.json({ url, expiresInSeconds: ADMIN_LINK_SECONDS }, { headers: NO_STORE });
  } catch (error) {
    console.error("GET status request document link failed:", error);
    return fail("Unable to open this document right now.", 500);
  }
}
