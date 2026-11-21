import { buildCancellation } from "@/lib/cancellation";
import { resolutionStatus, type ResolutionStatus, type Role } from "@/lib/session-lifecycle-rules";

export type ReportRole = Role;

/** What happened to a session, in the plain words the report uses. */
export type ReportOutcome = "COMPLETED" | "NO_SHOW" | "CANCELLED" | "NEEDS_REVIEW" | "NO_RESPONSE" | "AWAITING" | "UPCOMING";
export type CancelledBy = "YOU" | "OTHER" | "UNKNOWN";

export const OUTCOME_LABELS: Record<ReportOutcome, string> = {
  COMPLETED: "Completed",
  NO_SHOW: "No-show",
  CANCELLED: "Cancelled",
  NEEDS_REVIEW: "Needs review",
  NO_RESPONSE: "No response",
  AWAITING: "Awaiting confirmation",
  UPCOMING: "Upcoming",
};

/** One tutoring session exactly as the database holds it; plain values, so the maths can be tested without a database. */
export type ReportSessionInput = {
  id: string;
  scheduledStart: Date;
  scheduledEnd: Date;
  occurrenceSlotStart: Date;
  groupId: string | null;
  status: string;
  completedAt: Date | null;
  studentCompletionConfirmedAt: Date | null;
  mateCompletionConfirmedAt: Date | null;
  completionDisputedAt: Date | null;
  completionReviewRequiredAt: Date | null;
  cancelledAt: Date | null;
  cancelledByUserId: string | null;
  cancellationReason: string | null;
  attendance: { status: string; studentAttended: boolean | null; mateConfirmedStudentAttended: boolean | null; studentAnswerChanges: number | null; studentRespondedAt: Date | null } | null;
  requestStatus: string;
  arrangementStatus: string;
  arrangementType: "ONE_TIME" | "RECURRING";
  arrangementCancelledAt: Date | null;
  arrangementCancelledByUserId: string | null;
  arrangementCancellationReason: string | null;
  courseCode: string;
  courseName: string;
  studentUserId: string;
  studentName: string | null;
  mateUserId: string;
  mateName: string | null;
};

export type ReportSessionRow = {
  id: string;
  start: Date;
  end: Date;
  durationMinutes: number;
  courseCode: string;
  courseName: string;
  personKey: string;
  /** The other person: the Academic Mate for a student, the student for an Academic Mate. */
  personName: string;
  type: "One-time" | "Weekly";
  /** Only for Academic Mates: whether other students shared the slot. */
  format: "Group" | "One-on-one" | null;
  outcome: ReportOutcome;
  cancelledBy: CancelledBy | null;
  rescheduled: boolean;
};

export type ReportSummary = {
  total: number;
  completed: number;
  noShow: number;
  cancelled: number;
  cancelledByYou: number;
  cancelledByOther: number;
  needsReview: number;
  noResponse: number;
  awaiting: number;
  upcoming: number;
  rescheduled: number;
  /** completed / (completed + no-show). Null when no session has reached either outcome. */
  attendanceRate: number | null;
  hoursCompleted: number;
  courses: number;
  people: number;
  /** Academic Mates only. */
  groupSessions: number | null;
  oneOnOneSessions: number | null;
  averageGroupSize: number | null;
};

export type CourseBreakdown = { code: string; name: string; total: number; completed: number; noShow: number; cancelled: number; hours: number };
export type PersonBreakdown = { name: string; total: number; completed: number; noShow: number; cancelled: number };

export type AttendanceReport = { role: ReportRole; summary: ReportSummary; byCourse: CourseBreakdown[]; byPerson: PersonBreakdown[]; sessions: ReportSessionRow[] };

function toOutcome(resolution: ResolutionStatus, end: Date, now: number): ReportOutcome {
  switch (resolution) {
    case "COMPLETED": return "COMPLETED";
    case "NO_SHOW": return "NO_SHOW";
    case "CANCELLED": return "CANCELLED";
    case "NEEDS_REVIEW": return "NEEDS_REVIEW";
    case "NO_RESPONSE": return "NO_RESPONSE";
    case "AWAITING_CONFIRMATION": return "AWAITING";
    case "NONE": return end.getTime() > now ? "UPCOMING" : "AWAITING";
  }
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Turns raw sessions into the numbers and tables the report shows. Pure: the same input always gives the same report. */
export function buildAttendanceReport(inputs: ReportSessionInput[], role: ReportRole, viewerUserId: string, now: Date = new Date()): AttendanceReport {
  const nowMs = now.getTime();
  const groupSizes = new Map<string, number>();
  if (role === "ACADEMIC_MATE") {
    for (const input of inputs) if (input.groupId) groupSizes.set(input.groupId, (groupSizes.get(input.groupId) ?? 0) + 1);
  }

  const sessions: ReportSessionRow[] = inputs.map((input): ReportSessionRow => {
    const resolution = resolutionStatus({
      status: input.status,
      scheduledStart: input.scheduledStart,
      scheduledEnd: input.scheduledEnd,
      requestStatus: input.requestStatus,
      arrangementStatus: input.arrangementStatus,
      completedAt: input.completedAt,
      studentCompletionConfirmedAt: input.studentCompletionConfirmedAt,
      mateCompletionConfirmedAt: input.mateCompletionConfirmedAt,
      completionDisputedAt: input.completionDisputedAt,
      completionReviewRequiredAt: input.completionReviewRequiredAt,
      attendance: input.attendance,
    }, nowMs);
    const outcome = toOutcome(resolution, input.scheduledEnd, nowMs);

    let cancelledBy: CancelledBy | null = null;
    if (outcome === "CANCELLED") {
      const info = buildCancellation({
        viewerUserId,
        studentUserId: input.studentUserId,
        studentName: input.studentName,
        mateUserId: input.mateUserId,
        mateName: input.mateName,
        arrangementType: input.arrangementType,
        arrangementStatus: input.arrangementStatus,
        session: { status: input.status, cancelledAt: input.cancelledAt, cancelledByUserId: input.cancelledByUserId, cancellationReason: input.cancellationReason },
        arrangement: { cancelledAt: input.arrangementCancelledAt, cancelledByUserId: input.arrangementCancelledByUserId, cancellationReason: input.arrangementCancellationReason },
      });
      cancelledBy = !info || info.by === "UNKNOWN" ? "UNKNOWN" : info.byViewer ? "YOU" : "OTHER";
    }

    const viewerIsMate = role === "ACADEMIC_MATE";
    const groupSize = input.groupId ? groupSizes.get(input.groupId) ?? 1 : 1;
    return {
      id: input.id,
      start: input.scheduledStart,
      end: input.scheduledEnd,
      durationMinutes: Math.max(0, Math.round((input.scheduledEnd.getTime() - input.scheduledStart.getTime()) / 60_000)),
      courseCode: input.courseCode,
      courseName: input.courseName,
      personKey: viewerIsMate ? input.studentUserId : input.mateUserId,
      personName: (viewerIsMate ? input.studentName : input.mateName)?.trim() || (viewerIsMate ? "Student" : "Academic Mate"),
      type: input.arrangementType === "RECURRING" ? "Weekly" : "One-time",
      format: viewerIsMate ? (groupSize > 1 ? "Group" : "One-on-one") : null,
      outcome,
      cancelledBy,
      rescheduled: input.scheduledStart.getTime() !== input.occurrenceSlotStart.getTime(),
    };
  }).sort((a, b) => a.start.getTime() - b.start.getTime() || a.id.localeCompare(b.id));

  const count = (outcome: ReportOutcome) => sessions.filter((row) => row.outcome === outcome).length;
  const completedRows = sessions.filter((row) => row.outcome === "COMPLETED");
  const completed = completedRows.length;
  const noShow = count("NO_SHOW");

  let groupSessions: number | null = null;
  let oneOnOneSessions: number | null = null;
  let averageGroupSize: number | null = null;
  if (role === "ACADEMIC_MATE") {
    groupSessions = sessions.filter((row) => row.format === "Group").length;
    oneOnOneSessions = sessions.length - groupSessions;
    const sizes = [...groupSizes.values()].filter((size) => size > 1);
    averageGroupSize = sizes.length > 0 ? round1(sizes.reduce((sum, size) => sum + size, 0) / sizes.length) : null;
  }

  const summary: ReportSummary = {
    total: sessions.length,
    completed,
    noShow,
    cancelled: count("CANCELLED"),
    cancelledByYou: sessions.filter((row) => row.cancelledBy === "YOU").length,
    cancelledByOther: sessions.filter((row) => row.cancelledBy === "OTHER").length,
    needsReview: count("NEEDS_REVIEW"),
    noResponse: count("NO_RESPONSE"),
    awaiting: count("AWAITING"),
    upcoming: count("UPCOMING"),
    rescheduled: sessions.filter((row) => row.rescheduled).length,
    attendanceRate: completed + noShow > 0 ? Math.round((completed / (completed + noShow)) * 1000) / 10 : null,
    hoursCompleted: round1(completedRows.reduce((sum, row) => sum + row.durationMinutes, 0) / 60),
    courses: new Set(sessions.map((row) => row.courseCode)).size,
    people: new Set(sessions.map((row) => row.personKey)).size,
    groupSessions,
    oneOnOneSessions,
    averageGroupSize,
  };

  const courses = new Map<string, CourseBreakdown & { minutes: number }>();
  const people = new Map<string, PersonBreakdown>();
  for (const row of sessions) {
    const course = courses.get(row.courseCode) ?? { code: row.courseCode, name: row.courseName, total: 0, completed: 0, noShow: 0, cancelled: 0, hours: 0, minutes: 0 };
    const person = people.get(row.personKey) ?? { name: row.personName, total: 0, completed: 0, noShow: 0, cancelled: 0 };
    course.total++; person.total++;
    if (row.outcome === "COMPLETED") { course.completed++; person.completed++; course.minutes += row.durationMinutes; }
    if (row.outcome === "NO_SHOW") { course.noShow++; person.noShow++; }
    if (row.outcome === "CANCELLED") { course.cancelled++; person.cancelled++; }
    courses.set(row.courseCode, course);
    people.set(row.personKey, person);
  }
  const byCourse: CourseBreakdown[] = [...courses.values()]
    .map(({ minutes, ...course }) => ({ ...course, hours: round1(minutes / 60) }))
    .sort((a, b) => b.total - a.total || a.code.localeCompare(b.code));
  const byPerson = [...people.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

  return { role, summary, byCourse, byPerson, sessions };
}

const were = (count: number) => (count === 1 ? "was" : "were");
function joinWords(parts: string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** A plain-English reading of the numbers, for the top of the PDF. */
export function describeReport(summary: ReportSummary, role: ReportRole, periodLabel: string): string {
  const lead = periodLabel === "All time" ? "Across all time" : `From ${periodLabel}`;
  if (summary.total === 0) return `${lead}, there are no sessions to report.`;
  const unresolved = summary.needsReview + summary.noResponse + summary.awaiting;
  const parts: string[] = [];
  if (summary.completed) parts.push(`${summary.completed} ${were(summary.completed)} completed`);
  if (summary.noShow) parts.push(`${summary.noShow} ${were(summary.noShow)} recorded as ${summary.noShow === 1 ? "a no-show" : "no-shows"}`);
  if (summary.cancelled) parts.push(`${summary.cancelled} ${were(summary.cancelled)} cancelled`);
  if (summary.upcoming) parts.push(`${summary.upcoming} ${summary.upcoming === 1 ? "is" : "are"} still to come`);
  if (unresolved) parts.push(`${unresolved} ${unresolved === 1 ? "is" : "are"} waiting for confirmation or review`);
  const verb = role === "ACADEMIC_MATE" ? "you ran" : "you had";
  let text = `${lead}, ${verb} ${summary.total} ${summary.total === 1 ? "session" : "sessions"}`;
  text += parts.length > 0 ? `: ${joinWords(parts)}.` : ".";
  if (summary.attendanceRate !== null) {
    text += ` Attendance was ${summary.attendanceRate}%, with ${summary.hoursCompleted} ${summary.hoursCompleted === 1 ? "hour" : "hours"} completed.`;
  }
  return text;
}
