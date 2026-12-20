/** The figures the report page and its preview show, built once so the two always agree. */

export type ReportSummaryFigures = {
  total: number; completed: number; noShow: number; cancelled: number; cancelledByYou: number; cancelledByOther: number;
  needsReview: number; noResponse: number; awaiting: number; upcoming: number; rescheduled: number;
  attendanceRate: number | null; hoursCompleted: number; courses: number; people: number;
  groupSessions: number | null; oneOnOneSessions: number | null; averageGroupSize: number | null;
};

export type SummaryFigure = { label: string; value: string };
export type SummaryRow = { label: string; value: string; note?: string };

export function buildSummaryView(summary: ReportSummaryFigures, mate: boolean): { headline: SummaryFigure[]; rows: SummaryRow[] } {
  const unresolved = summary.needsReview + summary.noResponse + summary.awaiting;
  const headline: SummaryFigure[] = [
    { label: "Attendance", value: summary.attendanceRate === null ? "-" : `${summary.attendanceRate}%` },
    { label: "Sessions", value: String(summary.total) },
    { label: "Hours completed", value: String(summary.hoursCompleted) },
  ];
  const rows: SummaryRow[] = [
    { label: "Completed", value: String(summary.completed) },
    { label: mate ? "Student no-shows" : "No-shows", value: String(summary.noShow) },
    { label: "Cancelled", value: String(summary.cancelled), note: summary.cancelled > 0 ? `You ${summary.cancelledByYou}, other ${summary.cancelledByOther}` : undefined },
    { label: "Upcoming", value: String(summary.upcoming) },
    { label: "Unresolved", value: String(unresolved), note: unresolved > 0 ? "Awaiting, review or no reply" : undefined },
    { label: "Rescheduled", value: String(summary.rescheduled) },
    { label: "Courses", value: String(summary.courses) },
    { label: mate ? "Students" : "Academic Mates", value: String(summary.people) },
  ];
  if (mate) {
    rows.push({
      label: "Group sessions",
      value: String(summary.groupSessions ?? 0),
      note: summary.averageGroupSize !== null ? `Average size ${summary.averageGroupSize}` : `One-on-one ${summary.oneOnOneSessions ?? 0}`,
    });
  }
  return { headline, rows };
}
