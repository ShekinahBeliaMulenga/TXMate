import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { takeRateLimit } from "@/lib/rate-limit";
import { readLimitedBody, BodyTooLargeError } from "@/lib/read-limited-body";
import { replyToReport } from "@/lib/student-support";
import { validateReply } from "@/lib/support-report-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 8 * 1024;
const REPLY_RATE_LIMIT = { limit: 15, windowMs: 10 * 60_000 };

const fail = (error: string, status: number, extra: HeadersInit = {}) => NextResponse.json({ error }, { status, headers: { ...NO_STORE, ...extra } });

/** POST /api/student/support/[caseId]/replies  { body }: a follow-up on the person's own open report. */
export async function POST(request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return fail("You must be signed in.", 401);
    const rate = takeRateLimit(`support-reply:${session.user.id}`, REPLY_RATE_LIMIT);
    if (!rate.allowed) return fail("You're sending messages too quickly. Please wait a moment.", 429, { "Retry-After": String(rate.retryAfterSeconds) });

    const { caseId } = await params;
    if (!caseId?.trim() || caseId.length > 100) return fail("A valid report is required.", 400);

    let input: unknown;
    try {
      input = JSON.parse(new TextDecoder().decode(await readLimitedBody(request, MAX_BODY_BYTES)));
    } catch (error) {
      return fail(error instanceof BodyTooLargeError ? "That message is too long." : "Request body must contain valid JSON.", error instanceof BodyTooLargeError ? 413 : 400);
    }
    if (typeof input !== "object" || input === null || Array.isArray(input)) return fail("Request body must be a JSON object.", 400);

    const checked = validateReply((input as { body?: unknown }).body);
    if (!checked.ok) return fail(checked.error, 400);

    const result = await replyToReport({ id: session.user.id, name: session.user.name }, caseId, checked.value);
    if (!result.ok) return fail(result.error, result.status);
    return NextResponse.json({ ok: true }, { status: 201, headers: NO_STORE });
  } catch (error) {
    console.error("POST /api/student/support/[caseId]/replies failed:", error);
    return fail("Unable to send your message.", 500);
  }
}
