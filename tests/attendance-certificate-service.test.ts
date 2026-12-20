import { describe, expect, it } from "bun:test";
import { attendanceReportCsv } from "@/lib/attendance-report-csv";
import { buildAttendanceReport, type ReportSessionInput } from "@/lib/attendance-report";
import { verifyLookupAllowed } from "@/lib/attendance-certificate-guard";
import { discardAttendanceCertificate, figuresFromSummary, issueAttendanceCertificate, lookupAttendanceCertificate, readFigures, type IssueInput } from "@/lib/attendance-certificate-service";

type Db = Parameters<typeof issueAttendanceCertificate>[0];
const fake = (methods: Record<string, unknown>) => ({ attendanceCertificate: methods }) as unknown as Db;

const input: IssueInput = {
  userId: "u1", role: "STUDENT", holderName: "Sam", periodLabel: "1 Nov 2026 to 30 Nov 2026", periodFrom: null, periodTo: null, format: "PDF",
  figures: { total: 4, completed: 3, noShow: 1, cancelled: 0, attendanceRate: 75, hoursCompleted: 3 },
};
const unique = Object.assign(new Error("Unique constraint failed"), { code: "P2002" });

describe("issuing a certificate", () => {
  it("stores the generated code with the figures and returns it", async () => {
    let saved: { data: Record<string, unknown> } | null = null;
    const db = fake({ create: async (args: { data: Record<string, unknown> }) => { saved = args; return { id: "c1" }; } });
    const result = await issueAttendanceCertificate(db, input, () => "ABCDEFGHJKMN");
    expect(result).toEqual({ id: "c1", code: "ABCDEFGHJKMN" });
    expect(saved!.data.code).toBe("ABCDEFGHJKMN");
    expect(saved!.data.figures).toEqual(input.figures);
    expect(saved!.data.format).toBe("PDF");
  });
  it("tries a new code when one is already taken", async () => {
    const codes = ["AAAAAAAAAAAA", "BBBBBBBBBBBB"];
    let calls = 0;
    const db = fake({ create: async () => { calls += 1; if (calls === 1) throw unique; return { id: "c2" }; } });
    const result = await issueAttendanceCertificate(db, input, () => codes[calls] ?? "CCCCCCCCCCCC");
    expect(calls).toBe(2);
    expect(result.code).toBe("BBBBBBBBBBBB");
  });
  it("gives up after repeated collisions", async () => {
    const db = fake({ create: async () => { throw unique; } });
    await expect(issueAttendanceCertificate(db, input, () => "AAAAAAAAAAAA")).rejects.toThrow("unique certificate code");
  });
  it("does not hide other database errors", async () => {
    const db = fake({ create: async () => { throw new Error("connection lost"); } });
    await expect(issueAttendanceCertificate(db, input)).rejects.toThrow("connection lost");
  });
  it("cuts overlong names and labels", async () => {
    let saved: { data: Record<string, string> } | null = null;
    const db = fake({ create: async (args: { data: Record<string, string> }) => { saved = args; return { id: "c3" }; } });
    await issueAttendanceCertificate(db, { ...input, holderName: "x".repeat(500), periodLabel: "y".repeat(500) });
    expect(saved!.data.holderName).toHaveLength(200);
    expect(saved!.data.periodLabel).toHaveLength(120);
  });
});

describe("discarding", () => {
  it("deletes the row and never throws", async () => {
    let deleted: unknown = null;
    await discardAttendanceCertificate(fake({ delete: async (args: unknown) => { deleted = args; } }), "c1");
    expect(deleted).toEqual({ where: { id: "c1" } });
    await expect(discardAttendanceCertificate(fake({ delete: async () => { throw new Error("gone"); } }), "c1")).resolves.toBeUndefined();
  });
});

describe("looking a code up", () => {
  const row = { role: "STUDENT", holderName: "Sam", periodLabel: "All time", issuedAt: new Date("2026-11-20T08:00:00Z"), format: "CSV", figures: input.figures, revokedAt: null as Date | null };
  it("shows a valid record with its figures, whatever way the code was typed", async () => {
    const seen: string[] = [];
    const db = fake({ findUnique: async (args: { where: { code: string } }) => { seen.push(args.where.code); return row; } });
    const view = await lookupAttendanceCertificate(db, "txm-abcd-efgh-jkmn");
    expect(seen).toEqual(["ABCDEFGHJKMN"]);
    expect(view).toMatchObject({ status: "VALID", holderName: "Sam", format: "CSV", figures: input.figures });
  });
  it("shows nothing but the withdrawal for a revoked code", async () => {
    const db = fake({ findUnique: async () => ({ ...row, revokedAt: new Date() }) });
    const view = await lookupAttendanceCertificate(db, "ABCDEFGHJKMN");
    expect(view).toEqual({ status: "WITHDRAWN", issuedAt: row.issuedAt });
  });
  it("answers null for unknown codes and never queries for malformed ones", async () => {
    let queries = 0;
    const db = fake({ findUnique: async () => { queries += 1; return null; } });
    expect(await lookupAttendanceCertificate(db, "ABCDEFGHJKMN")).toBeNull();
    expect(queries).toBe(1);
    for (const bad of ["", "nope", "ABCDEFGHJKM0", "x".repeat(100), null, 42, undefined]) expect(await lookupAttendanceCertificate(db, bad)).toBeNull();
    expect(queries).toBe(1);
  });
  it("drops stored figures that are not what was written", async () => {
    const db = fake({ findUnique: async () => ({ ...row, figures: { total: "many" } }) });
    expect(await lookupAttendanceCertificate(db, "ABCDEFGHJKMN")).toMatchObject({ status: "VALID", figures: null });
  });
});

describe("figures", () => {
  it("keeps only the headline numbers from a summary", () => {
    const report = buildAttendanceReport([], "STUDENT", "u1", new Date("2026-11-15T10:00:00Z"));
    expect(Object.keys(figuresFromSummary(report.summary)).sort()).toEqual(["attendanceRate", "cancelled", "completed", "hoursCompleted", "noShow", "total"]);
  });
  it("read back, and refuse anything that is not an object of numbers", () => {
    expect(readFigures(input.figures)).toEqual(input.figures);
    expect(readFigures({ ...input.figures, attendanceRate: null })).toMatchObject({ attendanceRate: null });
    for (const bad of [null, "x", 3, [], { total: 1 }]) expect(readFigures(bad)).toBeNull();
  });
});

describe("csv with a verification code", () => {
  const NOW = new Date("2026-11-15T10:00:00Z");
  const start = new Date(NOW.getTime() - 86_400_000);
  const one: ReportSessionInput = {
    id: "s1", scheduledStart: start, scheduledEnd: new Date(start.getTime() + 3_600_000), occurrenceSlotStart: start, groupId: null, status: "COMPLETED", completedAt: start,
    studentCompletionConfirmedAt: null, mateCompletionConfirmedAt: null, completionDisputedAt: null, completionReviewRequiredAt: null, cancelledAt: null, cancelledByUserId: null,
    cancellationReason: null, attendance: null, requestStatus: "ACCEPTED", arrangementStatus: "ACTIVE", arrangementType: "ONE_TIME", arrangementCancelledAt: null,
    arrangementCancelledByUserId: null, arrangementCancellationReason: null, courseCode: "CSC101", courseName: "Computing", studentUserId: "u1", studentName: "Sam", mateUserId: "m1", mateName: "Zoe",
  };
  it("adds the code as the last column of every row, and is unchanged without one", () => {
    const report = buildAttendanceReport([one], "STUDENT", "u1", NOW);
    const [header, row] = attendanceReportCsv(report, "ABCDEFGHJKMN").replace("﻿", "").trim().split("\r\n");
    expect(header.endsWith(",Time rescheduled,Verification code")).toBe(true);
    expect(row.endsWith(",TXM-ABCD-EFGH-JKMN")).toBe(true);
    expect(attendanceReportCsv(report).includes("Verification code")).toBe(false);
  });
});

describe("verify page throttle", () => {
  const headers = (ip: string) => ({ get: (name: string) => (name.toLowerCase() === "x-forwarded-for" ? ip : null) });
  it("allows normal use and blocks one address that keeps asking", () => {
    const now = 5_000_000_000;
    let allowed = 0;
    for (let i = 0; i < 40; i += 1) if (verifyLookupAllowed(headers("203.0.113.9"), now)) allowed += 1;
    expect(allowed).toBe(30);
    expect(verifyLookupAllowed(headers("203.0.113.10"), now)).toBe(true);
  });
});
