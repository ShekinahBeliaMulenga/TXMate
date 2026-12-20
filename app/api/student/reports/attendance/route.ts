import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { resolveAppOrigin } from "@/lib/app-config";
import { certificateVerifyUrl, formatCertificateCode } from "@/lib/attendance-certificate";
import { discardAttendanceCertificate, figuresFromSummary, issueAttendanceCertificate } from "@/lib/attendance-certificate-service";
import { auth } from "@/lib/auth";
import { buildAttendanceReport, type ReportRole } from "@/lib/attendance-report";
import { attendanceReportCsv } from "@/lib/attendance-report-csv";
import { isReportPeriodKey, localDateKey, resolveReportPeriod } from "@/lib/attendance-report-period";
import { renderAttendanceReportPdf } from "@/lib/attendance-report-pdf";
import { REPORT_SESSION_LIMIT, loadReportIdentity, loadReportRoles, loadReportSessions } from "@/lib/attendance-report-query";
import { prisma } from "@/lib/prisma";
import { takeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PERSON_PREVIEW_LIMIT = 50;
const NO_STORE = { "Cache-Control": "no-store" };

function fail(error: string, status: number, extra: Record<string, string> = {}) {
  return NextResponse.json({ error }, { status, headers: { ...NO_STORE, ...extra } });
}

/**
 * The signed-in person's attendance summary. `format=json` feeds the report page; `format=csv` and `format=pdf`
 * download the same numbers. It only ever reads the caller's own sessions.
 */
export async function GET(request: Request) {
  try {
    const authSession = await auth.api.getSession({ headers: await headers() });
    if (!authSession?.user) return fail("You must be signed in.", 401);
    const userId = authSession.user.id;

    const limited = takeRateLimit(`attendance-report:${userId}`, { limit: 30, windowMs: 60_000 });
    if (!limited.allowed) return fail("You're asking for reports too quickly. Try again in a moment.", 429, { "Retry-After": String(limited.retryAfterSeconds) });

    const url = new URL(request.url);
    const formatParam = url.searchParams.get("format") ?? "json";
    if (formatParam !== "json" && formatParam !== "csv" && formatParam !== "pdf") return fail("Choose json, csv or pdf.", 400);

    const periodKey = url.searchParams.get("period") ?? "month";
    if (!isReportPeriodKey(periodKey)) return fail("Choose a valid period.", 400);
    const resolved = resolveReportPeriod({ key: periodKey, from: url.searchParams.get("from"), to: url.searchParams.get("to") });
    if (!resolved.ok) return fail(resolved.error, 400);
    const { period } = resolved;

    const roles = await loadReportRoles(userId);
    const requested = url.searchParams.get("role");
    if (requested !== null && requested !== "student" && requested !== "mate") return fail("Choose student or mate.", 400);
    const wanted: "student" | "mate" = requested === "mate" ? "mate" : requested === "student" ? "student" : roles.student ? "student" : "mate";
    if ((wanted === "student" && !roles.student) || (wanted === "mate" && !roles.mate)) return fail("There is no report for that role on your account.", 403);
    const role: ReportRole = wanted === "mate" ? "ACADEMIC_MATE" : "STUDENT";

    const { sessions, truncated } = await loadReportSessions({ userId, role, from: period.from, to: period.to });
    if (truncated) return fail(`That range has more than ${REPORT_SESSION_LIMIT} sessions. Choose a shorter period.`, 422);

    const now = new Date();
    const report = buildAttendanceReport(sessions, role, userId, now);

    if (formatParam === "json") {
      return NextResponse.json({
        role: wanted,
        availableRoles: roles,
        period: { key: period.key, label: period.label },
        summary: report.summary,
        byCourse: report.byCourse,
        byPerson: report.byPerson.slice(0, PERSON_PREVIEW_LIMIT),
        personTotal: report.byPerson.length,
      }, { headers: NO_STORE });
    }

    // Every file leaves with a verification code recorded here, so it can be checked later on the public verify page.
    const issueLimit = takeRateLimit(`attendance-report-issue:${userId}`, { limit: 20, windowMs: 3_600_000 });
    if (!issueLimit.allowed) return fail("You've downloaded a lot of reports in the last hour. Try again later.", 429, { "Retry-After": String(issueLimit.retryAfterSeconds) });

    const identity = await loadReportIdentity(userId);
    const certificate = await issueAttendanceCertificate(prisma, {
      userId,
      role,
      holderName: identity.name,
      periodLabel: period.label,
      periodFrom: period.from,
      periodTo: period.to,
      format: formatParam === "csv" ? "CSV" : "PDF",
      figures: figuresFromSummary(report.summary),
    });

    const stamp = localDateKey(now);
    const base = `txmate-attendance-${wanted}-${stamp}-${formatCertificateCode(certificate.code)}`;
    try {
      if (formatParam === "csv") {
        return new NextResponse(attendanceReportCsv(report, certificate.code), {
          headers: { ...NO_STORE, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${base}.csv"` },
        });
      }

      const origin = resolveAppOrigin(process.env);
      const pdf = await renderAttendanceReportPdf(report, identity, period.label, now, { code: certificate.code, verifyAddress: `${origin}/verify`, verifyUrl: certificateVerifyUrl(origin, certificate.code) });
      return new NextResponse(Buffer.from(pdf), {
        headers: { ...NO_STORE, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${base}.pdf"`, "Content-Length": String(pdf.byteLength) },
      });
    } catch (error) {
      // No file left the building, so the code must not stay behind.
      await discardAttendanceCertificate(prisma, certificate.id);
      throw error;
    }
  } catch (error) {
    console.error("GET attendance report failed:", error);
    return fail("Unable to build the report right now.", 500);
  }
}
