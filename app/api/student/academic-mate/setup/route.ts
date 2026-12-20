import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * The three facts the setup checklist needs, as counts: how many courses the Academic Mate offers, how many weekly
 * times are switched on, and where verification stands. Only the signed-in person's own profile is read.
 */
export async function GET() {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) return NextResponse.json({ error: "You must be signed in." }, { status: 401, headers: NO_STORE });

    const mate = await prisma.academicMateProfile.findUnique({ where: { userId: session.user.id }, select: { id: true, verificationStatus: true } });
    if (!mate) return NextResponse.json({ error: "You do not have an Academic Mate profile yet." }, { status: 404, headers: NO_STORE });

    const [activeOfferings, activeSlots] = await Promise.all([
      prisma.mateOffering.count({ where: { academicMateProfileId: mate.id, status: "ACTIVE" } }),
      prisma.mateAvailability.count({ where: { academicMateProfileId: mate.id, isActive: true, mateOffering: { is: { status: "ACTIVE" } } } }),
    ]);

    return NextResponse.json({ activeOfferings, activeSlots, verification: mate.verificationStatus }, { headers: NO_STORE });
  } catch (error) {
    console.error("GET Academic Mate setup failed:", error);
    return NextResponse.json({ error: "Unable to load your setup steps." }, { status: 500, headers: NO_STORE });
  }
}
