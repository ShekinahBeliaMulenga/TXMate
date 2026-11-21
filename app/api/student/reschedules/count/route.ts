import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rescheduleWhere } from "@/lib/reschedule-list";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** How many rescheduling proposals are waiting for the signed-in student or Academic Mate to answer. */
export async function GET() {
  try {
    const authSession = await auth.api.getSession({ headers: await headers() });
    if (!authSession?.user) return NextResponse.json({ count: 0 }, { status: 401 });
    const count = await prisma.sessionRescheduleRequest.count({ where: rescheduleWhere(authSession.user.id, "incoming", new Date()) });
    return NextResponse.json({ count });
  } catch (error) {
    console.error("GET reschedule count failed:", error);
    return NextResponse.json({ error: "Unable to load the proposal count." }, { status: 500 });
  }
}
