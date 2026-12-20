import { CODE_LENGTH, generateCertificateCode, parseCertificateCode, type CertificateRole } from "@/lib/attendance-certificate";
import type { ReportSummary } from "@/lib/attendance-report";
import type { prisma as PrismaInstance } from "@/lib/prisma";

type Db = Pick<typeof PrismaInstance, "attendanceCertificate">;

/** The headline numbers recorded with a code and shown on the verify page. Nothing about individual sessions or people. */
export type CertificateFigures = {
  total: number;
  completed: number;
  noShow: number;
  cancelled: number;
  attendanceRate: number | null;
  hoursCompleted: number;
};

export function figuresFromSummary(summary: ReportSummary): CertificateFigures {
  return {
    total: summary.total,
    completed: summary.completed,
    noShow: summary.noShow,
    cancelled: summary.cancelled,
    attendanceRate: summary.attendanceRate,
    hoursCompleted: summary.hoursCompleted,
  };
}

/** Reads the stored figures back safely; anything unexpected becomes null rather than reaching the page. */
export function readFigures(value: unknown): CertificateFigures | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const count = (key: string) => (typeof record[key] === "number" && Number.isFinite(record[key]) ? (record[key] as number) : null);
  const total = count("total"), completed = count("completed"), noShow = count("noShow"), cancelled = count("cancelled"), hoursCompleted = count("hoursCompleted");
  if (total === null || completed === null || noShow === null || cancelled === null || hoursCompleted === null) return null;
  const rate = record.attendanceRate;
  return { total, completed, noShow, cancelled, hoursCompleted, attendanceRate: typeof rate === "number" && Number.isFinite(rate) ? rate : null };
}

const MAX_ATTEMPTS = 5;

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002";
}

export type IssueInput = {
  userId: string;
  role: CertificateRole;
  holderName: string;
  periodLabel: string;
  periodFrom: Date | null;
  periodTo: Date | null;
  format: "PDF" | "CSV";
  figures: CertificateFigures;
};

/**
 * Records a new certificate and returns its id and code. A code that is already taken (which a 59-bit random code
 * almost never is) is replaced and tried again; any other database error is thrown to the caller.
 */
export async function issueAttendanceCertificate(db: Db, input: IssueInput, makeCode: () => string = generateCertificateCode): Promise<{ id: string; code: string }> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const code = makeCode();
    try {
      const row = await db.attendanceCertificate.create({
        data: {
          code,
          userId: input.userId,
          role: input.role,
          holderName: input.holderName.slice(0, 200),
          periodLabel: input.periodLabel.slice(0, 120),
          periodFrom: input.periodFrom,
          periodTo: input.periodTo,
          format: input.format,
          figures: input.figures,
        },
        select: { id: true },
      });
      return { id: row.id, code };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new Error("Could not allocate a unique certificate code.");
}

/** Removes a certificate whose file could not be produced, so a code is never left pointing at nothing. Never throws. */
export async function discardAttendanceCertificate(db: Db, id: string): Promise<void> {
  try {
    await db.attendanceCertificate.delete({ where: { id } });
  } catch (error) {
    console.error("Could not discard an unused attendance certificate:", error);
  }
}

export type CertificateView =
  | { status: "VALID"; role: CertificateRole; holderName: string; periodLabel: string; issuedAt: Date; format: string; figures: CertificateFigures | null }
  | { status: "WITHDRAWN"; issuedAt: Date };

/**
 * What the public verify page may show for a typed code. Returns null when the code is malformed or unknown (the page
 * says the same thing for both). A withdrawn code shows only that it was withdrawn, never a name or figures.
 */
export async function lookupAttendanceCertificate(db: Db, input: unknown): Promise<CertificateView | null> {
  const code = parseCertificateCode(input);
  if (!code || code.length !== CODE_LENGTH) return null;
  const row = await db.attendanceCertificate.findUnique({
    where: { code },
    select: { role: true, holderName: true, periodLabel: true, issuedAt: true, format: true, figures: true, revokedAt: true },
  });
  if (!row) return null;
  if (row.revokedAt) return { status: "WITHDRAWN", issuedAt: row.issuedAt };
  return { status: "VALID", role: row.role, holderName: row.holderName, periodLabel: row.periodLabel, issuedAt: row.issuedAt, format: row.format, figures: readFigures(row.figures) };
}
