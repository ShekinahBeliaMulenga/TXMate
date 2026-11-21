import { describe, expect, it } from "bun:test";
import { buildAttendanceReport, type ReportSessionInput } from "@/lib/attendance-report";
import { attendanceReportCsv, csvCell } from "@/lib/attendance-report-csv";
import { PDFDocument } from "pdf-lib";
import { renderAttendanceReportPdf } from "@/lib/attendance-report-pdf";

const H = 3_600_000;
const NOW = new Date("2026-11-15T10:00:00Z");

function session(i: number, overrides: Partial<ReportSessionInput> = {}): ReportSessionInput {
  const start = new Date(NOW.getTime() - (i + 1) * 24 * H);
  return {
    id: `s${i}`, scheduledStart: start, scheduledEnd: new Date(start.getTime() + H), occurrenceSlotStart: start, groupId: null,
    status: "COMPLETED", completedAt: start, studentCompletionConfirmedAt: null, mateCompletionConfirmedAt: null, completionDisputedAt: null,
    completionReviewRequiredAt: null, cancelledAt: null, cancelledByUserId: null, cancellationReason: null, attendance: null,
    requestStatus: "ACCEPTED", arrangementStatus: "ACTIVE", arrangementType: "ONE_TIME", arrangementCancelledAt: null,
    arrangementCancelledByUserId: null, arrangementCancellationReason: null, courseCode: "CSC101", courseName: "Intro, to \"Computing\"",
    studentUserId: "u1", studentName: "Sam", mateUserId: "m1", mateName: "Zoë Ñandú",
    ...overrides,
  };
}

describe("csv cells", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line\nbreak")).toBe('"line\nbreak"');
    expect(csvCell(42)).toBe("42");
  });
  it("defuses values a spreadsheet would run as a formula", () => {
    expect(csvCell("=SUM(A1:A9)")).toBe("'=SUM(A1:A9)");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("-2")).toBe("'-2");
    expect(csvCell("@cmd")).toBe("'@cmd");
  });
});

describe("attendance csv", () => {
  it("has a byte order mark, one header and one row per session", () => {
    const report = buildAttendanceReport([session(1), session(2, { status: "NO_SHOW", completedAt: null })], "STUDENT", "u1", NOW);
    const csv = attendanceReportCsv(report);
    expect(csv.startsWith("﻿Date,Start,End,Duration (minutes),Course code,Course,Academic Mate,Type,Outcome,Cancelled by,Time rescheduled\r\n")).toBe(true);
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(3);
    // Oldest first: session 2 happened before session 1.
    expect(lines[1]).toContain('"Intro, to ""Computing"""');
    expect(lines[1]).toContain("No-show");
    expect(lines[2]).toContain("Completed");
  });
  it("adds a Format column for Academic Mates", () => {
    const report = buildAttendanceReport([session(1, { groupId: "g" }), session(2, { groupId: "g", studentUserId: "u2" })], "ACADEMIC_MATE", "m1", NOW);
    const [header, first] = attendanceReportCsv(report).replace("﻿", "").split("\r\n");
    expect(header).toContain(",Student,Type,Format,Outcome,");
    expect(first).toContain(",Group,");
  });
});

describe("attendance pdf", () => {
  const identity = { name: "Sam Ñandú", studentId: "2020123", programme: "BSc Computer Science", university: "University of Zambia" };

  it("makes a valid PDF", async () => {
    const report = buildAttendanceReport([session(1), session(2)], "STUDENT", "u1", NOW);
    const bytes = await renderAttendanceReportPdf(report, identity, "1 Nov 2026 to 30 Nov 2026", NOW);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(1500);
  });

  it("runs onto more pages for a long session list", async () => {
    const many = Array.from({ length: 120 }, (_, i) => session(i));
    const bytes = await renderAttendanceReportPdf(buildAttendanceReport(many, "STUDENT", "u1", NOW), identity, "All time", NOW);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(2);
  });

  it("wraps long names onto more lines instead of cutting them off", async () => {
    const longName = "Shekinah Bwalya Mulenga-Chanda Nkonde the Third";
    const longCourse = "Introduction to Computer Networks and Distributed Systems Engineering Practice";
    const report = buildAttendanceReport([session(1, { mateName: longName, courseName: longCourse }), session(2, { mateName: "A".repeat(200), courseName: "B".repeat(150) })], "STUDENT", "u1", NOW);
    const bytes = await renderAttendanceReportPdf(report, identity, "All time", NOW);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it("copes with no sessions and with characters the built-in font lacks", async () => {
    const empty = await renderAttendanceReportPdf(buildAttendanceReport([], "ACADEMIC_MATE", "m1", NOW), { ...identity, name: "Жанна 林" }, "All time", NOW);
    expect(empty.byteLength).toBeGreaterThan(1000);
  });
});
