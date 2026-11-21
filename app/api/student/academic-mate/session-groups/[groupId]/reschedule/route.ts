import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { listGroupRescheduleSlots, proposeGroupReschedule } from "@/lib/group-reschedule-service";
import { BodyTooLargeError, readLimitedJson } from "@/lib/read-limited-body";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ groupId: string }> };

/** Times the Academic Mate could move this group session to. */
export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const authSession = await auth.api.getSession({ headers: await headers() });
    if (!authSession?.user) return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
    const { groupId } = await params;
    if (!groupId?.trim() || groupId.length > 100) return NextResponse.json({ error: "A valid session ID is required." }, { status: 400 });
    const slots = await listGroupRescheduleSlots(groupId, authSession.user.id);
    if (!slots) return NextResponse.json({ error: "Session group not found." }, { status: 404 });
    return NextResponse.json({ slots });
  } catch (error) {
    console.error("GET group reschedule slots failed:", error);
    return NextResponse.json({ error: "Unable to load available times." }, { status: 500 });
  }
}

/** An Academic Mate proposes one new time to several students of a group session at once. */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const authSession = await auth.api.getSession({ headers: await headers() });
    if (!authSession?.user) return NextResponse.json({ error: "You must be signed in." }, { status: 401 });

    const { groupId } = await params;
    if (!groupId?.trim() || groupId.length > 100) return NextResponse.json({ error: "A valid session ID is required." }, { status: 400 });

    let body: unknown;
    try {
      body = await readLimitedJson(request, 16 * 1024);
    } catch (error) {
      if (error instanceof BodyTooLargeError) return NextResponse.json({ error: "The request is too large." }, { status: 413 });
      return NextResponse.json({ error: "Request body must contain valid JSON." }, { status: 400 });
    }

    const record = typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
    if (
      !record ||
      Object.keys(record).some((key) => key !== "sessionIds" && key !== "proposedStart" && key !== "reason") ||
      !Array.isArray(record.sessionIds) ||
      !record.sessionIds.every((id) => typeof id === "string" && id.length > 0 && id.length <= 100) ||
      typeof record.proposedStart !== "string" ||
      (record.reason !== undefined && typeof record.reason !== "string")
    ) {
      return NextResponse.json({ error: 'Provide "sessionIds", "proposedStart" as an ISO timestamp, and optionally "reason".' }, { status: 400 });
    }

    const proposedStart = new Date(record.proposedStart);
    if (Number.isNaN(proposedStart.getTime()) || !record.proposedStart.includes("T")) return NextResponse.json({ error: "A valid ISO timestamp is required." }, { status: 400 });
    const reason = typeof record.reason === "string" ? record.reason.trim() : "";
    if (reason.length > 500) return NextResponse.json({ error: "The reason cannot exceed 500 characters." }, { status: 400 });

    const result = await proposeGroupReschedule({
      groupId,
      userId: authSession.user.id,
      mateName: authSession.user.name ?? "",
      sessionIds: record.sessionIds as string[],
      proposedStart,
      reason,
    });
    if (!result.ok) return NextResponse.json({ error: result.error, skipped: result.skipped ?? [] }, { status: result.status });
    return NextResponse.json({ message: result.message, created: result.created, skipped: result.skipped }, { status: 201 });
  } catch (error) {
    console.error("POST group reschedule proposal failed:", error);
    return NextResponse.json({ error: "Unable to submit the rescheduling proposals." }, { status: 500 });
  }
}
