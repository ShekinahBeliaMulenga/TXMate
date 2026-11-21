import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RESCHEDULE_PAGE_SIZE, rescheduleWhere, type RescheduleBox } from "@/lib/reschedule-list";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Rescheduling proposals for the signed-in student or Academic Mate: `box=incoming` (they must
 * answer) or `box=sent` (they are waiting on the other person). Both counts come back so the tabs
 * can show them without a second request.
 */
export async function GET(request: Request) {
  try {
    const authSession = await auth.api.getSession({ headers: await headers() });
    if (!authSession?.user) return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
    const userId = authSession.user.id;

    const url = new URL(request.url);
    const box: RescheduleBox = url.searchParams.get("box") === "sent" ? "sent" : "incoming";
    const requestedPage = Number(url.searchParams.get("page") ?? "1");
    const page = Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10_000 ? requestedPage : 1;
    const now = new Date();
    const where = rescheduleWhere(userId, box, now);

    const [incomingCount, sentCount, proposals] = await Promise.all([
      prisma.sessionRescheduleRequest.count({ where: rescheduleWhere(userId, "incoming", now) }),
      prisma.sessionRescheduleRequest.count({ where: rescheduleWhere(userId, "sent", now) }),
      prisma.sessionRescheduleRequest.findMany({
        where,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        skip: (page - 1) * RESCHEDULE_PAGE_SIZE,
        take: RESCHEDULE_PAGE_SIZE,
        select: {
          id: true,
          sessionId: true,
          proposedStart: true,
          proposedEnd: true,
          reason: true,
          createdAt: true,
          proposedBy: { select: { name: true } },
          session: {
            select: {
              status: true,
              scheduledStart: true,
              scheduledEnd: true,
              meetingLocation: true,
              request: {
                select: {
                  arrangementType: true,
                  studentProfile: { select: { userId: true, user: { select: { name: true, image: true } } } },
                  offering: {
                    select: {
                      course: { select: { code: true, name: true } },
                      academicMateProfile: { select: { userId: true, user: { select: { name: true, image: true } } } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    const total = box === "incoming" ? incomingCount : sentCount;
    return NextResponse.json({
      box,
      incomingCount,
      sentCount,
      page,
      hasMore: page * RESCHEDULE_PAGE_SIZE < total,
      proposals: proposals.map((proposal) => {
        const { session } = proposal;
        const mate = session.request.offering.academicMateProfile;
        const student = session.request.studentProfile;
        // The other person is whoever is not the signed-in user.
        const viewerIsMate = mate.userId === userId;
        const counterpart = viewerIsMate ? student.user : mate.user;
        return {
          id: proposal.id,
          sessionId: proposal.sessionId,
          proposedStart: proposal.proposedStart.toISOString(),
          proposedEnd: proposal.proposedEnd.toISOString(),
          reason: proposal.reason,
          createdAt: proposal.createdAt.toISOString(),
          proposedByName: proposal.proposedBy.name,
          counterpartName: counterpart.name || (viewerIsMate ? "Student" : "Academic Mate"),
          counterpartImage: counterpart.image,
          counterpartRole: viewerIsMate ? "STUDENT" : "ACADEMIC_MATE",
          session: {
            status: session.status,
            scheduledStart: session.scheduledStart.toISOString(),
            scheduledEnd: session.scheduledEnd.toISOString(),
            meetingLocation: session.meetingLocation,
            arrangementType: session.request.arrangementType,
            courseCode: session.request.offering.course.code,
            courseName: session.request.offering.course.name,
          },
        };
      }),
    });
  } catch (error) {
    console.error("GET /api/student/reschedules failed:", error);
    return NextResponse.json({ error: "Unable to load rescheduling proposals." }, { status: 500 });
  }
}
