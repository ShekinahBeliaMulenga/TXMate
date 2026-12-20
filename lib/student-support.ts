import { prisma } from "@/lib/prisma";
import { MAX_OPEN_REPORTS, canReplyToReport, type ReportInput } from "@/lib/support-report-rules";

/** Most follow-ups one person can add to a single report, so a thread cannot be used to flood the admins. */
const MAX_FOLLOW_UPS = 30;
const LIST_LIMIT = 50;

export type ReportThreadNote = { id: string; body: string; fromYou: boolean; createdAt: string };
export type StudentReport = {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  createdAt: string;
  canReply: boolean;
  notes: ReportThreadNote[];
};

type Fail = { ok: false; status: 400 | 404 | 409; error: string };
const fail = (status: Fail["status"], error: string): Fail => ({ ok: false, status, error });

/** The person's own reports with the replies meant for them. Internal admin notes are never selected. */
export async function listReports(userId: string): Promise<StudentReport[]> {
  const rows = await prisma.supportCase.findMany({
    where: { reporterUserId: userId },
    orderBy: { createdAt: "desc" },
    take: LIST_LIMIT,
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      status: true,
      createdAt: true,
      notes: { where: { visibleToReporter: true }, orderBy: { createdAt: "asc" }, select: { id: true, body: true, fromReporter: true, createdAt: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    canReply: canReplyToReport(row.status),
    notes: row.notes.map((note) => ({ id: note.id, body: note.body, fromYou: note.fromReporter, createdAt: note.createdAt.toISOString() })),
  }));
}

export async function createReport(user: { id: string; name: string }, input: ReportInput): Promise<{ ok: true; id: string } | Fail> {
  const open = await prisma.supportCase.count({ where: { reporterUserId: user.id, status: { in: ["OPEN", "IN_PROGRESS"] } } });
  if (open >= MAX_OPEN_REPORTS) return fail(409, `You already have ${MAX_OPEN_REPORTS} reports being handled. Wait for a reply, or add to one of them.`);

  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: { studentProfile: { select: { universityId: true } }, academicMate: { select: { universityId: true } } },
  });
  const universityId = profile?.studentProfile?.universityId ?? profile?.academicMate?.universityId ?? null;

  const created = await prisma.supportCase.create({
    data: {
      title: input.title,
      description: input.description,
      category: input.category,
      universityId,
      // The admin screens show who a case is about; for a self-report that is the person who sent it.
      subjectUserId: user.id,
      reporterUserId: user.id,
      awaitingAdminReply: true,
      createdByName: user.name,
    },
    select: { id: true },
  });
  return { ok: true, id: created.id };
}

/** Adds a follow-up to the person's own report, while it is still open. */
export async function replyToReport(user: { id: string; name: string }, caseId: string, body: string): Promise<{ ok: true } | Fail> {
  const report = await prisma.supportCase.findFirst({ where: { id: caseId, reporterUserId: user.id }, select: { id: true, status: true } });
  if (!report) return fail(404, "Report not found.");
  if (!canReplyToReport(report.status)) return fail(409, "This report is resolved. If the problem is still happening, send a new report.");
  const sent = await prisma.supportCaseNote.count({ where: { caseId: report.id, fromReporter: true } });
  if (sent >= MAX_FOLLOW_UPS) return fail(409, "This report has reached its message limit. Please send a new report.");

  await prisma.$transaction([
    prisma.supportCaseNote.create({ data: { caseId: report.id, authorName: user.name, body, visibleToReporter: true, fromReporter: true } }),
    prisma.supportCase.update({ where: { id: report.id }, data: { updatedAt: new Date(), awaitingAdminReply: true } }),
  ]);
  return { ok: true };
}
