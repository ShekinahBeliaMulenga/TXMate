import { NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin/guard";
import { universityScopeFilter } from "@/lib/admin/permissions";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const PAGE = 50;

/** The review queue: ?filter=PENDING (oldest first, the default) or DECIDED (newest first). Limited to the admin's universities. */
export async function GET(request: Request) {
  try {
    const auth = await authorizeAdmin("verification:review");
    if (!auth.ok) return auth.response;
    const filter = new URL(request.url).searchParams.get("filter") === "DECIDED" ? "DECIDED" : "PENDING";
    const scope = { studentProfile: universityScopeFilter(auth.admin.scope) };
    const where = filter === "PENDING" ? { state: "PENDING" as const, ...scope } : { state: { in: ["APPROVED" as const, "REJECTED" as const] }, ...scope };

    const [rows, waiting] = await Promise.all([
      prisma.studentStatusRequest.findMany({
        where, orderBy: { createdAt: filter === "PENDING" ? "asc" : "desc" }, take: PAGE,
        select: {
          id: true, state: true, fromStatus: true, toStatus: true, graduationYear: true, createdAt: true, reviewedAt: true,
          user: { select: { name: true } },
          studentProfile: { select: { studentId: true, university: { select: { name: true } }, programme: { select: { name: true } } } },
          _count: { select: { evidence: true } },
        },
      }),
      prisma.studentStatusRequest.count({ where: { state: "PENDING", ...scope } }),
    ]);
    return NextResponse.json({
      waiting,
      items: rows.map((row) => ({
        id: row.id, state: row.state, fromStatus: row.fromStatus, toStatus: row.toStatus, graduationYear: row.graduationYear,
        createdAt: row.createdAt.toISOString(), reviewedAt: row.reviewedAt?.toISOString() ?? null,
        studentName: row.user.name, studentId: row.studentProfile.studentId, university: row.studentProfile.university.name, programme: row.studentProfile.programme.name,
        documents: row._count.evidence,
      })),
    }, { headers: NO_STORE });
  } catch (error) {
    console.error("GET /api/admin/status-requests failed:", error);
    return NextResponse.json({ error: "Unable to load status requests." }, { status: 500, headers: NO_STORE });
  }
}
