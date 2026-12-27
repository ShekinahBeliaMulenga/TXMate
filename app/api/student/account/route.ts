import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { deleteOwnAccount } from "@/lib/account-deletion";
import { takeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const DELETE_RATE_LIMIT = { limit: 5, windowMs: 15 * 60_000 };

/**
 * DELETE /api/student/account  { confirmEmail }
 *
 * Deletes the signed-in person's own account. Irreversible. The person types their email to confirm, and the request
 * is refused while they have sessions that have not finished.
 */
export async function DELETE(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return NextResponse.json({ error: "You must be signed in." }, { status: 401, headers: NO_STORE });

    const rate = takeRateLimit(`account-delete:${session.user.id}`, DELETE_RATE_LIMIT);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Please wait a few minutes and try again." },
        { status: 429, headers: { ...NO_STORE, "Retry-After": String(rate.retryAfterSeconds) } },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      body = null;
    }
    const confirmEmail = typeof body === "object" && body !== null ? (body as { confirmEmail?: unknown }).confirmEmail : null;
    if (typeof confirmEmail !== "string" || !confirmEmail.trim() || confirmEmail.length > 320) {
      return NextResponse.json({ error: "Type your email to confirm." }, { status: 400, headers: NO_STORE });
    }

    const result = await deleteOwnAccount({ userId: session.user.id, confirmEmail });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    console.error("DELETE /api/student/account failed:", error);
    return NextResponse.json({ error: "Could not delete your account. Please try again." }, { status: 500, headers: NO_STORE });
  }
}
