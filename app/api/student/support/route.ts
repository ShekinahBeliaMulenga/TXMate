import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { takeRateLimit } from "@/lib/rate-limit";
import { readLimitedBody, BodyTooLargeError } from "@/lib/read-limited-body";
import { createReport, listReports } from "@/lib/student-support";
import { validateReport } from "@/lib/support-report-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 16 * 1024;
const CREATE_RATE_LIMIT = { limit: 5, windowMs: 60 * 60_000 };
const LIST_RATE_LIMIT = { limit: 60, windowMs: 60_000 };

const fail = (error: string, status: number, extra: HeadersInit = {}) => NextResponse.json({ error }, { status, headers: { ...NO_STORE, ...extra } });

/** GET /api/student/support: the signed-in person's own problem reports, with the replies meant for them. */
export async function GET() {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return fail("You must be signed in.", 401);
    const rate = takeRateLimit(`support-list:${session.user.id}`, LIST_RATE_LIMIT);
    if (!rate.allowed) return fail("Too many requests. Please wait a moment.", 429, { "Retry-After": String(rate.retryAfterSeconds) });
    return NextResponse.json({ reports: await listReports(session.user.id) }, { headers: NO_STORE });
  } catch (error) {
    console.error("GET /api/student/support failed:", error);
    return fail("Unable to load your reports.", 500);
  }
}

/** POST /api/student/support  { category, title, description } */
export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return fail("You must be signed in.", 401);
    const rate = takeRateLimit(`support-create:${session.user.id}`, CREATE_RATE_LIMIT);
    if (!rate.allowed) return fail("You have sent several reports recently. Please wait before sending another.", 429, { "Retry-After": String(rate.retryAfterSeconds) });

    let input: unknown;
    try {
      input = JSON.parse(new TextDecoder().decode(await readLimitedBody(request, MAX_BODY_BYTES)));
    } catch (error) {
      return fail(error instanceof BodyTooLargeError ? "That report is too long." : "Request body must contain valid JSON.", error instanceof BodyTooLargeError ? 413 : 400);
    }
    if (typeof input !== "object" || input === null || Array.isArray(input)) return fail("Request body must be a JSON object.", 400);

    const checked = validateReport(input as Record<string, unknown>);
    if (!checked.ok) return fail(checked.error, 400);

    const result = await createReport({ id: session.user.id, name: session.user.name }, checked.value);
    if (!result.ok) return fail(result.error, result.status);
    return NextResponse.json({ id: result.id }, { status: 201, headers: NO_STORE });
  } catch (error) {
    console.error("POST /api/student/support failed:", error);
    return fail("Unable to send your report.", 500);
  }
}
