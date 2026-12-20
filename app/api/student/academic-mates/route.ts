import { releaseStudentRequestBlocks } from "@/lib/arrangement-expiry";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Most offerings returned in one response. The page is told when the list was cut short. */
const RESULT_LIMIT = 100;

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session) {
      return NextResponse.json(
        { error: "You must be signed in to find an Academic Mate." },
        { status: 401 },
      );
    }

    const student = await prisma.studentProfile.findUnique({
      where: { userId: session.user.id },
      select: {
        id: true,
        universityId: true,
        courses: {
          where: { status: { in: ["ENROLLED", "REPEATING"] } },
          select: {
            courseId: true,
            course: {
              select: { id: true, code: true, name: true },
            },
          },
        },
      },
    });

    if (!student) {
      return NextResponse.json(
        { error: "Student profile not found. Complete onboarding first." },
        { status: 404 },
      );
    }

    const url = new URL(request.url);
    const query = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
    const enrolledCourseIds = [...new Set(student.courses.map((course) => course.courseId))];
    // The help assistant asks for the mates of one course the student takes. A course they do not take gives no results.
    const requestedCourseId = (url.searchParams.get("courseId") ?? "").trim().slice(0, 100);
    const scopedCourseId = requestedCourseId && enrolledCourseIds.includes(requestedCourseId) ? requestedCourseId : null;
    if (requestedCourseId && !scopedCourseId) {
      return NextResponse.json({ academicMates: [], matchedCourses: [], mode: "suggestions", truncated: false });
    }

    // Empty search: show recommendations only for enrolled/repeating courses.
    // Non-empty search: search all eligible offerings at the student's university.
    if (!query && enrolledCourseIds.length === 0) {
      return NextResponse.json({
        academicMates: [],
        matchedCourses: [],
        mode: "suggestions",
        truncated: false,
      });
    }

    const searchConditions = query && !scopedCourseId
      ? {
          OR: [
            { course: { code: { contains: query, mode: "insensitive" as const } } },
            { course: { name: { contains: query, mode: "insensitive" as const } } },
            { title: { contains: query, mode: "insensitive" as const } },
            { description: { contains: query, mode: "insensitive" as const } },
            {
              academicMateProfile: {
                user: { name: { contains: query, mode: "insensitive" as const } },
              },
            },
            {
              academicMateProfile: {
                headline: { contains: query, mode: "insensitive" as const },
              },
            },
            {
              academicMateProfile: {
                bio: { contains: query, mode: "insensitive" as const },
              },
            },
            {
              academicMateProfile: {
                teachingExperience: { contains: query, mode: "insensitive" as const },
              },
            },
            // Department name or code (the search box promises "department").
            {
              academicMateProfile: {
                studentProfile: {
                  programme: {
                    department: {
                      OR: [
                        { name: { contains: query, mode: "insensitive" as const } },
                        { code: { contains: query, mode: "insensitive" as const } },
                      ],
                    },
                  },
                },
              },
            },
            {
              topics: {
                some: {
                  topic: { name: { contains: query, mode: "insensitive" as const } },
                },
              },
            },
          ],
        }
      : { courseId: scopedCourseId ?? { in: enrolledCourseIds } };

    const found = await prisma.mateOffering.findMany({
      where: {
        universityId: student.universityId,
        status: "ACTIVE",
        course: { isActive: true },
        academicMateProfile: {
          userId: { not: session.user.id },
          status: "ACTIVE",
          verificationStatus: "VERIFIED",
          profileVisibility: { in: ["PUBLIC", "MEMBERS_ONLY"] },
        },
        ...searchConditions,
      },
      orderBy: [
        { course: { code: "asc" } },
        { academicMateProfile: { user: { name: "asc" } } },
      ],
      // One extra row tells us whether there was more than we are returning.
      take: RESULT_LIMIT + 1,
      select: {
        id: true,
        title: true,
        description: true,
        rate: true,
        currency: true,
        sessionDurationMinutes: true,
        rateType: true,
        rateDetails: true,
        course: { select: { id: true, code: true, name: true } },
        topics: {
          select: {
            topic: { select: { id: true, name: true, description: true } },
          },
        },
        academicMateProfile: {
          select: {
            id: true,
            headline: true,
            bio: true,
            teachingExperience: true,
            yearsExperience: true,
            verificationStatus: true,
            user: { select: { id: true, name: true, image: true } },
            studentProfile: {
              select: {
                status: true,
                graduationYear: true,
                programme: {
                  select: {
                    department: { select: { id: true, code: true, name: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    const truncated = found.length > RESULT_LIMIT;
    const offerings = truncated ? found.slice(0, RESULT_LIMIT) : found;

    const offeringIds = offerings.map((offering) => offering.id);

    // Stale unanswered one-time arrangements shouldn't show as "already requested".
    await releaseStudentRequestBlocks(prisma, new Date(), { studentProfileId: student.id });

    const existingRequests = offeringIds.length
      ? await prisma.mateRequest.findMany({
          where: {
            studentProfileId: student.id,
            offeringId: { in: offeringIds },
            status: { in: ["REQUESTED", "ACCEPTED"] },
            arrangementStatus: { in: ["PENDING", "ACTIVE", "PAUSED"] },
          },
          select: {
            id: true,
            offeringId: true,
            status: true,
            arrangementType: true,
            arrangementStatus: true,
            recurrenceEveryWeeks: true,
            // A pending request has no session yet; the proposed time lives here.
            requestedStart: true,
            requestedEnd: true,
            // Every non-cancelled session of the arrangement. The first session booked
            // is often long past on a recurring arrangement, so the one to show is
            // picked below instead of reading the initial session.
            sessions: {
              where: { status: { not: "CANCELLED" } },
              orderBy: { scheduledStart: "asc" },
              select: {
                id: true,
                status: true,
                scheduledStart: true,
                scheduledEnd: true,
                meetingLocation: true,
              },
            },
          },
        })
      : [];

    const now = new Date();

    // The session that matters to the student: the next one still to happen (or in
    // progress). If nothing is upcoming, the most recent one so the status stays truthful.
    function pickCurrentSession<
      T extends { status: string; scheduledEnd: Date },
    >(sessions: T[]): T | null {
      const upcoming = sessions.find(
        (item) =>
          (item.status === "SCHEDULED" || item.status === "IN_PROGRESS") &&
          item.scheduledEnd >= now,
      );
      return upcoming ?? sessions[sessions.length - 1] ?? null;
    }

    const requestsByOffering = new Map(
      existingRequests.map((item) => [
        item.offeringId,
        {
          id: item.id,
          status: item.status,
          arrangementType: item.arrangementType,
          arrangementStatus: item.arrangementStatus,
          recurrenceEveryWeeks: item.recurrenceEveryWeeks,
          requestedStart: item.requestedStart,
          requestedEnd: item.requestedEnd,
          tutoringSession: pickCurrentSession(item.sessions),
        },
      ]),
    );
    // One grouped query for every Academic Mate in the results.
    const mateIds = [...new Set(offerings.map((offering) => offering.academicMateProfile.id))];
    const ratingRows = mateIds.length
      ? await prisma.review.groupBy({ by: ["mateProfileId"], where: { mateProfileId: { in: mateIds }, hiddenAt: null }, _avg: { rating: true }, _count: { _all: true } })
      : [];
    const ratingByMate = new Map(ratingRows.map((row) => [row.mateProfileId, { average: row._avg.rating === null ? null : Number(row._avg.rating.toFixed(1)), count: row._count._all }]));
    const academicMates = offerings.map((offering) => ({
      offeringId: offering.id,
      title: offering.title,
      description: offering.description,
      rate: offering.rate.toString(),
      currency: offering.currency,
      sessionDurationMinutes: offering.sessionDurationMinutes,
      rateType: offering.rateType,
      rateDetails: offering.rateDetails,
      course: offering.course,
      topics: offering.topics.map(({ topic }) => topic),
      academicMate: { ...offering.academicMateProfile, rating: ratingByMate.get(offering.academicMateProfile.id) ?? { average: null, count: 0 } },
      existingRequest: requestsByOffering.get(offering.id) ?? null,
    }));

    // Only courses represented in the current result set appear in the
    // course filter. This never builds a dropdown from the whole catalogue.
    const matchedCourses = [
      ...new Map(
        offerings.map((offering) => [offering.course.id, offering.course]),
      ).values(),
    ];

    return NextResponse.json({
      academicMates,
      matchedCourses,
      mode: query && !scopedCourseId ? "search" : "suggestions",
      truncated,
    });
  } catch (error) {
    console.error("Academic Mate matching GET failed:", error);
    return NextResponse.json(
      { error: "Unable to find Academic Mates at this time." },
      { status: 500 },
    );
  }
}