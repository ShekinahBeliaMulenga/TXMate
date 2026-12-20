import { OUTCOME_LABELS, type AttendanceReport, type CancelledBy, type ReportRole } from "@/lib/attendance-report";
import { formatCertificateCode } from "@/lib/attendance-certificate";
import { localClock, localDateKey } from "@/lib/attendance-report-period";

/** Wording for who cancelled, from the reader's side. */
export function cancelledByLabel(cancelledBy: CancelledBy | null, role: ReportRole): string {
  if (!cancelledBy) return "";
  if (cancelledBy === "YOU") return "You";
  if (cancelledBy === "OTHER") return role === "STUDENT" ? "Academic Mate" : "Student";
  return "Not recorded";
}

/**
 * Quotes a cell. A value that starts with = + - @ (or a tab or carriage return) would be run as a formula by
 * Excel and Google Sheets, so it is prefixed with an apostrophe; people's names and course titles are free text.
 */
export function csvCell(value: string | number): string {
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * One row per session, so the file works in a pivot table. The summary is in the PDF and on the report page.
 * With a `verificationCode` every row ends with it, so the code survives sorting, filtering and copying rows.
 */
export function attendanceReportCsv(report: AttendanceReport, verificationCode?: string): string {
  const mate = report.role === "ACADEMIC_MATE";
  const header = ["Date", "Start", "End", "Duration (minutes)", "Course code", "Course", mate ? "Student" : "Academic Mate", "Type", ...(mate ? ["Format"] : []), "Outcome", "Cancelled by", "Time rescheduled", ...(verificationCode ? ["Verification code"] : [])];
  const lines = [header.map(csvCell).join(",")];
  for (const row of report.sessions) {
    const cells: (string | number)[] = [
      localDateKey(row.start), localClock(row.start), localClock(row.end), row.durationMinutes,
      row.courseCode, row.courseName, row.personName, row.type,
      ...(mate ? [row.format ?? ""] : []),
      OUTCOME_LABELS[row.outcome], cancelledByLabel(row.cancelledBy, report.role), row.rescheduled ? "Yes" : "No",
      ...(verificationCode ? [formatCertificateCode(verificationCode)] : []),
    ];
    lines.push(cells.map(csvCell).join(","));
  }
  // The byte order mark makes Excel read the file as UTF-8, so names with accents stay intact.
  return `﻿${lines.join("\r\n")}\r\n`;
}
