import { describe, expect, it } from "bun:test";
import { buildAttendanceReport, describeReport, type ReportSessionInput } from "@/lib/attendance-report";
import { localClock, localDateKey, parseDateInput, resolveReportPeriod } from "@/lib/attendance-report-period";

const H = 3_600_000;
// 15 Nov 2026, 12:00 in Zambia (10:00 UTC).
const NOW = new Date("2026-11-15T10:00:00Z");
const STUDENT = "u-student";
const MATE = "u-mate";

function session(id: string, daysAgo: number, overrides: Partial<ReportSessionInput> = {}): ReportSessionInput {
  const start = new Date(NOW.getTime() - daysAgo * 24 * H);
  return {
    id, scheduledStart: start, scheduledEnd: new Date(start.getTime() + H), occurrenceSlotStart: start, groupId: null,
    status: "COMPLETED", completedAt: new Date(start.getTime() + H), studentCompletionConfirmedAt: null, mateCompletionConfirmedAt: null,
    completionDisputedAt: null, completionReviewRequiredAt: null, cancelledAt: null, cancelledByUserId: null, cancellationReason: null,
    attendance: null, requestStatus: "ACCEPTED", arrangementStatus: "ACTIVE", arrangementType: "ONE_TIME",
    arrangementCancelledAt: null, arrangementCancelledByUserId: null, arrangementCancellationReason: null,
    courseCode: "CSC101", courseName: "Intro to Computing", studentUserId: STUDENT, studentName: "Sam Student", mateUserId: MATE, mateName: "Mia Mate",
    ...overrides,
  };
}

describe("attendance report", () => {
  it("counts outcomes and computes the attendance rate from finished sessions only", () => {
    const report = buildAttendanceReport([
      session("a", 5),
      session("b", 4),
      session("c", 3, { status: "NO_SHOW", completedAt: null }),
      session("d", 2, { status: "CANCELLED", completedAt: null, cancelledAt: NOW, cancelledByUserId: STUDENT }),
      session("e", -2, { status: "SCHEDULED", completedAt: null }),
    ], "STUDENT", STUDENT, NOW);
    const s = report.summary;
    expect(s.total).toBe(5);
    expect(s.completed).toBe(2);
    expect(s.noShow).toBe(1);
    expect(s.cancelled).toBe(1);
    expect(s.cancelledByYou).toBe(1);
    expect(s.upcoming).toBe(1);
    // 2 completed of 3 that reached an outcome; cancelled and upcoming are left out.
    expect(s.attendanceRate).toBe(66.7);
    expect(s.hoursCompleted).toBe(2);
    expect(s.groupSessions).toBeNull();
  });

  it("gives no rate when nothing has finished", () => {
    const report = buildAttendanceReport([session("a", -1, { status: "SCHEDULED", completedAt: null })], "STUDENT", STUDENT, NOW);
    expect(report.summary.attendanceRate).toBeNull();
  });

  it("tells who cancelled from each side's point of view", () => {
    const cancelled = session("a", 2, { status: "CANCELLED", completedAt: null, cancelledAt: NOW, cancelledByUserId: MATE });
    expect(buildAttendanceReport([cancelled], "STUDENT", STUDENT, NOW).sessions[0].cancelledBy).toBe("OTHER");
    expect(buildAttendanceReport([cancelled], "ACADEMIC_MATE", MATE, NOW).sessions[0].cancelledBy).toBe("YOU");
  });

  it("marks a session whose time was moved as rescheduled", () => {
    const moved = session("a", 2, { occurrenceSlotStart: new Date(NOW.getTime() - 9 * 24 * H) });
    expect(buildAttendanceReport([moved], "STUDENT", STUDENT, NOW).summary.rescheduled).toBe(1);
  });

  it("separates group and one-on-one sessions for an Academic Mate", () => {
    const report = buildAttendanceReport([
      session("a", 3, { groupId: "g1", studentUserId: "s1", studentName: "One" }),
      session("b", 3, { groupId: "g1", studentUserId: "s2", studentName: "Two" }),
      session("c", 2, { studentUserId: "s3", studentName: "Three" }),
    ], "ACADEMIC_MATE", MATE, NOW);
    expect(report.summary.groupSessions).toBe(2);
    expect(report.summary.oneOnOneSessions).toBe(1);
    expect(report.summary.averageGroupSize).toBe(2);
    expect(report.summary.people).toBe(3);
    expect(report.sessions.map((row) => row.format)).toEqual(["Group", "Group", "One-on-one"]);
  });

  it("builds per-course and per-person tables", () => {
    const report = buildAttendanceReport([
      session("a", 5), session("b", 4, { courseCode: "MAT201", courseName: "Calculus" }), session("c", 3, { status: "NO_SHOW", completedAt: null }),
    ], "STUDENT", STUDENT, NOW);
    expect(report.byCourse[0]).toMatchObject({ code: "CSC101", total: 2, completed: 1, noShow: 1, hours: 1 });
    expect(report.byCourse[1]).toMatchObject({ code: "MAT201", total: 1, completed: 1 });
    expect(report.byPerson).toHaveLength(1);
    expect(report.byPerson[0]).toMatchObject({ name: "Mia Mate", total: 3 });
  });
});

describe("report periods", () => {
  it("resolves this month in Zambian time", () => {
    const result = resolveReportPeriod({ key: "month" }, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(localDateKey(result.period.from!)).toBe("2026-11-01");
    expect(localDateKey(result.period.to!)).toBe("2026-11-30");
    expect(localClock(result.period.to!)).toBe("23:59");
    expect(result.period.label).toBe("1 Nov 2026 to 30 Nov 2026");
  });

  it("resolves last month across a year boundary", () => {
    const result = resolveReportPeriod({ key: "last-month" }, new Date("2027-01-10T10:00:00Z"));
    expect(result.ok && localDateKey(result.period.from!)).toBe("2026-12-01");
    expect(result.ok && localDateKey(result.period.to!)).toBe("2026-12-31");
  });

  it("runs the week from Monday to Sunday and the last 30 days inclusive of today", () => {
    // 15 Nov 2026 is a Sunday.
    const week = resolveReportPeriod({ key: "week" }, NOW);
    expect(week.ok && localDateKey(week.period.from!)).toBe("2026-11-09");
    expect(week.ok && localDateKey(week.period.to!)).toBe("2026-11-15");
    const days = resolveReportPeriod({ key: "30d" }, NOW);
    expect(days.ok && localDateKey(days.period.from!)).toBe("2026-10-17");
  });

  it("uses the Zambian day, not UTC, near midnight", () => {
    // 23:30 UTC on 30 Nov is already 1 Dec in Zambia.
    const result = resolveReportPeriod({ key: "month" }, new Date("2026-11-30T23:30:00Z"));
    expect(result.ok && localDateKey(result.period.from!)).toBe("2026-12-01");
  });

  it("has no bounds for all time", () => {
    const result = resolveReportPeriod({ key: "all" }, NOW);
    expect(result.ok && result.period.from).toBeNull();
    expect(result.ok && result.period.label).toBe("All time");
  });

  it("validates custom dates", () => {
    expect(resolveReportPeriod({ key: "custom", from: "2026-11-10", to: "2026-11-12" }, NOW).ok).toBe(true);
    expect(resolveReportPeriod({ key: "custom", from: "2026-11-12", to: "2026-11-10" }, NOW).ok).toBe(false);
    expect(resolveReportPeriod({ key: "custom", from: "2026-02-30", to: "2026-03-01" }, NOW).ok).toBe(false);
    expect(resolveReportPeriod({ key: "custom", from: "", to: "" }, NOW).ok).toBe(false);
    expect(parseDateInput("not a date")).toBeNull();
  });
});

describe("report summary sentence", () => {
  it("reads the numbers aloud for a student and for an Academic Mate", () => {
    const report = buildAttendanceReport([session("a", 3), session("b", 2, { status: "NO_SHOW" })], "STUDENT", STUDENT, NOW);
    const text = describeReport(report.summary, "STUDENT", "1 Nov 2026 to 30 Nov 2026");
    expect(text.startsWith("From 1 Nov 2026 to 30 Nov 2026, you had 2 sessions")).toBe(true);
    expect(describeReport(report.summary, "ACADEMIC_MATE", "All time").startsWith("Across all time")).toBe(true);
  });

  it("says plainly when there is nothing to report", () => {
    const empty = buildAttendanceReport([], "STUDENT", STUDENT, NOW);
    expect(describeReport(empty.summary, "STUDENT", "All time")).toBe("Across all time, there are no sessions to report.");
  });
});
