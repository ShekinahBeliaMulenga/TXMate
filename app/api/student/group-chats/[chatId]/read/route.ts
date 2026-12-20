import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loadChatAccess } from "@/lib/group-chat-service";
import { emitGroupChatRead } from "@/lib/realtime/socket-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ chatId: string }> };

/** Marks the chat as read up to now for the signed-in person. */
export async function POST(_request: Request, context: RouteContext) {
  try {
    const authSession = await auth.api.getSession({ headers: await headers() });
    const userId = authSession?.user?.id;
    if (!userId) return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
    const { chatId } = await context.params;
    if (!chatId?.trim() || chatId.length > 100) return NextResponse.json({ error: "Chat not found." }, { status: 404 });
    const access = await loadChatAccess(chatId, userId);
    if (!access) return NextResponse.json({ error: "Chat not found." }, { status: 404 });
    const readAt = new Date();
    await prisma.groupChatRead.upsert({
      where: { chatId_userId: { chatId, userId } },
      create: { chatId, userId, lastReadAt: readAt },
      update: { lastReadAt: readAt },
    });
    try { emitGroupChatRead({ chatId, userId, readAt: readAt.toISOString() }); } catch (error) { console.error("Unable to broadcast group chat read:", error); }
    return NextResponse.json({ success: true, readAt: readAt.toISOString() });
  } catch (error) {
    console.error("POST group chat read failed:", error);
    return NextResponse.json({ error: "Unable to mark this chat as read." }, { status: 500 });
  }
}
