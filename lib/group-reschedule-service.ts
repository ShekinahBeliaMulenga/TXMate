import { prisma } from "@/lib/prisma";
import { getMateBusyStarts } from "@/lib/mate-conflicts";
import { hasScheduleConflict } from "@/lib/recurring-arrangement-conflicts";
import { buildCandidateSlots, formatLocalClock, localDateString } from "@/lib/reschedule-slot-candidates";

export const MAX_GROUP_RESCHEDULE_STUDENTS = 50;

export type GroupRescheduleInput = {
  groupId: string;
  userId: string;
  mateName: string;
  sessionIds: string[];
  proposedStart: Date;
  reason: string;
};

export type GroupRescheduleSkip = { sessionId: string; studentName: string; reason: string };

export type GroupRescheduleResult =
  | { ok: true; created: number; skipped: GroupRescheduleSkip[]; message: string }
  | { ok: false; status: number; error: string; skipped?: GroupRescheduleSkip[] };

/**
 * An Academic Mate proposes one new time to several students of the same group slot at once. Each
 * student still gets their own proposal (they answer separately, and the usual per-session checks
 * apply), so one student who can't make it never blocks the others. Everything runs under the same
 * advisory locks as the booking and single-reschedule flows.
 */
export async function proposeGroupReschedule(input: GroupRescheduleInput): Promise<GroupRescheduleResult> {
  const sessionIds = [...new Set(input.sessionIds)];
  if (sessionIds.length === 0) return { ok: false, status: 400, error: "Choose at least one student." };
  if (sessionIds.length > MAX_GROUP_RESCHEDULE_STUDENTS) return { ok: false, status: 400, error: `Choose at most ${MAX_GROUP_RESCHEDULE_STUDENTS} students at a time.` };

  const group = await prisma.sessionGroup.findUnique({
    where: { id: input.groupId },
    select: {
      id: true,
      scheduledStart: true,
      scheduledEnd: true,
      offering: {
        select: {
          id: true,
          status: true,
          sessionDurationMinutes: true,
          course: { select: { isActive: true, code: true, name: true } },
          academicMateProfile: { select: { id: true, userId: true, status: true, verificationStatus: true } },
        },
      },
    },
  });
  if (!group || group.offering.academicMateProfile.userId !== input.userId) return { ok: false, status: 404, error: "Session group not found." };

  const mate = group.offering.academicMateProfile;
  const offering = group.offering;
  const now = new Date();
  if (group.scheduledStart <= now) return { ok: false, status: 409, error: "This session has already started, so it can't be rescheduled." };
  if (input.proposedStart <= now) return { ok: false, status: 400, error: "Choose a future start time." };
  if (input.proposedStart.getTime() === group.scheduledStart.getTime()) return { ok: false, status: 400, error: "Choose a different start time." };
  if (mate.status !== "ACTIVE" || mate.verificationStatus !== "VERIFIED" || offering.status !== "ACTIVE" || !offering.course.isActive) {
    return { ok: false, status: 409, error: "This offering or your Academic Mate account is no longer eligible for rescheduling." };
  }

  const durationMinutes = offering.sessionDurationMinutes;
  const proposedEnd = new Date(input.proposedStart.getTime() + durationMinutes * 60_000);

  const memberWhere = { id: { in: sessionIds }, groupId: group.id, scheduledStart: group.scheduledStart, scheduledEnd: group.scheduledEnd };
  const preview = await prisma.tutoringSession.findMany({ where: memberWhere, select: { id: true, request: { select: { studentProfileId: true } } } });
  if (preview.length !== sessionIds.length) return { ok: false, status: 400, error: "One of the students is not part of this session." };

  const lockKeys = [...new Set([`academic-mate:${mate.id}`, `session-group:${group.id}`, ...preview.map((item) => `student:${item.request.studentProfileId}`)])].sort();

  return prisma.$transaction(async (tx): Promise<GroupRescheduleResult> => {
    for (const lockKey of lockKeys) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;

    const members = await tx.tutoringSession.findMany({
      where: memberWhere,
      select: {
        id: true,
        arrangementId: true,
        status: true,
        occurrenceSlotStart: true,
        request: { select: { arrangementStatus: true, studentProfile: { select: { id: true, userId: true, status: true, user: { select: { name: true } } } } } },
      },
    });
    const byId = new Map(members.map((member) => [member.id, member]));
    const courseName = offering.course.code ? `${offering.course.code} · ${offering.course.name}` : offering.course.name;

    const skipped: GroupRescheduleSkip[] = [];
    let created = 0;
    for (const sessionId of sessionIds) {
      const member = byId.get(sessionId);
      if (!member) { skipped.push({ sessionId, studentName: "Student", reason: "This student is no longer in this session." }); continue; }
      const student = member.request.studentProfile;
      const skip = (reason: string) => skipped.push({ sessionId, studentName: student.user.name || "Student", reason });

      if (member.status !== "SCHEDULED" || member.request.arrangementStatus !== "ACTIVE") { skip("This session isn't scheduled any more."); continue; }
      if (student.status !== "ACTIVE") { skip("This student's account isn't active."); continue; }

      const pending = await tx.sessionRescheduleRequest.findFirst({ where: { sessionId, status: "PENDING" }, select: { id: true } });
      if (pending) { skip("A proposal is already waiting for this student."); continue; }

      const slotHeld = await tx.tutoringSession.findFirst({ where: { arrangementId: member.arrangementId, id: { not: sessionId }, scheduledStart: input.proposedStart }, select: { id: true } });
      if (slotHeld) { skip("Another session in this student's arrangement already starts then."); continue; }

      const studentBusy = await hasScheduleConflict(tx, {
        occurrenceStarts: [input.proposedStart],
        durationMinutes,
        studentProfileId: student.id,
        academicMateProfileId: mate.id,
        excludeRequestId: member.arrangementId,
        excludeSessionId: sessionId,
        includeExcludedRequestRecurrence: true,
        ignoreOccurrenceSlotStart: member.occurrenceSlotStart,
      });
      if (studentBusy) { skip("This student has another session at that time."); continue; }

      // The students being moved together don't block each other; anyone staying put still does.
      const mateBusy = await getMateBusyStarts(tx, {
        academicMateProfileId: mate.id,
        offeringId: offering.id,
        durationMinutes,
        occurrenceStarts: [input.proposedStart],
        excludeArrangementId: member.arrangementId,
        excludeSessionIds: sessionIds,
      });
      if (mateBusy.size > 0) { skip("You already have another session overlapping that time."); continue; }

      const proposal = await tx.sessionRescheduleRequest.create({
        data: { sessionId, proposedByUserId: input.userId, respondingUserId: student.userId, proposedStart: input.proposedStart, proposedEnd, reason: input.reason || null },
        select: { id: true, proposedStart: true },
      });
      await tx.notification.create({
        data: {
          userId: student.userId,
          type: "SYSTEM",
          title: "Session rescheduling proposed",
          body: `${input.mateName || "Your Academic Mate"} proposed a new time for ${courseName}. Review the proposal in TXMate.`,
          data: { sessionId, rescheduleRequestId: proposal.id, proposedStart: proposal.proposedStart.toISOString() },
        },
      });
      created++;
    }

    if (created === 0) return { ok: false, status: 409, error: skipped[0]?.reason ?? "Nothing could be proposed.", skipped };
    const message = skipped.length > 0
      ? `Proposed the new time to ${created} ${created === 1 ? "student" : "students"}. ${skipped.length} could not be included.`
      : `Proposed the new time to ${created} ${created === 1 ? "student" : "students"}. Nothing changes until each student accepts.`;
    return { ok: true, created, skipped, message };
  }, { maxWait: 10_000, timeout: 30_000 });
}

export type GroupRescheduleSlot = { start: string; end: string; timezone: string; localDate: string | null; localStart: string | null; localEnd: string | null };

/**
 * Times from the Academic Mate's weekly availability for this offering that the mate is free for.
 * Students are checked when the proposal is sent, because each one has their own timetable.
 */
export async function listGroupRescheduleSlots(groupId: string, userId: string): Promise<GroupRescheduleSlot[] | null> {
  const group = await prisma.sessionGroup.findUnique({
    where: { id: groupId },
    select: {
      id: true,
      scheduledStart: true,
      scheduledEnd: true,
      offering: { select: { id: true, sessionDurationMinutes: true, academicMateProfile: { select: { id: true, userId: true } } } },
    },
  });
  if (!group || group.offering.academicMateProfile.userId !== userId) return null;
  const now = new Date();
  if (group.scheduledStart <= now) return [];
  const mateId = group.offering.academicMateProfile.id;
  const duration = group.offering.sessionDurationMinutes;

  const windows = await prisma.mateAvailability.findMany({
    where: { academicMateProfileId: mateId, mateOfferingId: group.offering.id, isActive: true },
    select: { day: true, startMinute: true, endMinute: true, timezone: true },
  });
  const candidates = buildCandidateSlots({ windows, now, durationMinutes: duration, excludeStart: group.scheduledStart });
  if (candidates.length === 0) return [];

  const members = await prisma.tutoringSession.findMany({
    where: { groupId: group.id, scheduledStart: group.scheduledStart, scheduledEnd: group.scheduledEnd },
    select: { id: true },
  });
  const busy = await getMateBusyStarts(prisma, {
    academicMateProfileId: mateId,
    offeringId: group.offering.id,
    durationMinutes: duration,
    occurrenceStarts: candidates.map((slot) => slot.start),
    excludeSessionIds: members.map((member) => member.id),
  });
  return candidates
    .filter((slot) => !busy.has(slot.start.getTime()))
    .map((slot) => ({
      start: slot.start.toISOString(),
      end: slot.end.toISOString(),
      timezone: slot.timezone,
      localDate: localDateString(slot.start, slot.timezone),
      localStart: formatLocalClock(slot.start, slot.timezone),
      localEnd: formatLocalClock(slot.end, slot.timezone),
    }));
}
