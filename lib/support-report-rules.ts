/**
 * Rules for the problem reports students send from the Help page. Pure functions, so the routes, the page and the
 * tests share one definition.
 */

/** What a student can pick. These are the same categories the admin Support area already uses. */
export const REPORT_CATEGORIES = [
  { value: "TUTORING", label: "A session or an Academic Mate" },
  { value: "ACCOUNT", label: "My account or sign-in" },
  { value: "TECHNICAL", label: "Something is not working" },
  { value: "CONDUCT", label: "Someone's behaviour" },
  { value: "OTHER", label: "Something else" },
] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number]["value"];

export const REPORT_TITLE_MIN = 3;
export const REPORT_TITLE_MAX = 150;
export const REPORT_TEXT_MIN = 10;
export const REPORT_TEXT_MAX = 4000;
export const REPLY_MAX = 2000;
/** How many reports one person can have open at once, so the queue cannot be flooded. */
export const MAX_OPEN_REPORTS = 5;

export const isReportCategory = (value: unknown): value is ReportCategory =>
  REPORT_CATEGORIES.some((category) => category.value === value);

export type ReportInput = { category: ReportCategory; title: string; description: string };

/** Checks a new report. The title is tidied (spaces collapsed); the description keeps its line breaks. */
export function validateReport(input: { category?: unknown; title?: unknown; description?: unknown }): { ok: true; value: ReportInput } | { ok: false; error: string } {
  if (!isReportCategory(input.category)) return { ok: false, error: "Choose what the problem is about." };
  if (typeof input.title !== "string" || typeof input.description !== "string") return { ok: false, error: "Add a short title and describe the problem." };
  const title = input.title.replace(/\s+/g, " ").trim();
  const description = input.description.replace(/\r\n/g, "\n").trim();
  if (title.length < REPORT_TITLE_MIN || title.length > REPORT_TITLE_MAX) return { ok: false, error: `The title must be ${REPORT_TITLE_MIN} to ${REPORT_TITLE_MAX} characters.` };
  if (description.length < REPORT_TEXT_MIN || description.length > REPORT_TEXT_MAX) return { ok: false, error: `Describe the problem in ${REPORT_TEXT_MIN} to ${REPORT_TEXT_MAX} characters.` };
  return { ok: true, value: { category: input.category, title, description } };
}

export function validateReply(body: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof body !== "string") return { ok: false, error: "Write your message." };
  const text = body.replace(/\r\n/g, "\n").trim();
  if (text.length < 1) return { ok: false, error: "Write your message." };
  if (text.length > REPLY_MAX) return { ok: false, error: `Messages must be ${REPLY_MAX} characters or fewer.` };
  return { ok: true, value: text };
}

/** A reporter can keep writing while the team is still working on it; once it is resolved or closed they send a new report. */
export const canReplyToReport = (status: string) => status === "OPEN" || status === "IN_PROGRESS";

/** The words a student sees for each case status. */
export function reportStatusLabel(status: string): string {
  switch (status) {
    case "OPEN": return "Received";
    case "IN_PROGRESS": return "Being looked at";
    case "RESOLVED": return "Resolved";
    case "CLOSED": return "Closed";
    default: return "Received";
  }
}
