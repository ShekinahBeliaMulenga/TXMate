import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { chatsForUser } from "@/lib/group-chat-membership";
import { searchTokens } from "@/lib/search-text";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIN_LEN = 3;
const MAX_LEN = 100;
const MAX_WORDS = 6;
const MAX_RESULTS = 30;

/**
 * Searches the messages of the group chats the signed-in person belongs to. A message matches when it contains every
 * word of the search, in any order, ignoring case. The chats are chosen on the server from the session, so a search can
 * never reach a chat the person is not part of.
 */
export async function GET(request: Request) {
  try {
    const authSession = await auth.api.getSession({ headers: await headers() });
    const userId = authSession?.user?.id;
    if (!userId) return NextResponse.json({ error: "You must be signed in." }, { status: 401 });

    const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
    if (q.length < MIN_LEN) return NextResponse.json({ results: [] });
    if (q.length > MAX_LEN) return NextResponse.json({ error: "Search is too long." }, { status: 400 });
    // Accents are left for the database to compare as typed; words are only split and limited here.
    const words = q.toLocaleLowerCase().split(/\s+/).filter(Boolean).slice(0, MAX_WORDS);
    if (words.length === 0 || searchTokens(q).length === 0) return NextResponse.json({ results: [] });

    const chats = await prisma.groupChat.findMany({ where: chatsForUser(userId), select: { id: true }, take: 100 });
    if (chats.length === 0) return NextResponse.json({ results: [] });

    const messages = await prisma.groupMessage.findMany({
      where: {
        chatId: { in: chats.map((chat) => chat.id) },
        AND: words.map((word) => ({ body: { contains: word, mode: "insensitive" as const } })),
      },
      orderBy: { createdAt: "desc" },
      take: MAX_RESULTS,
      select: { id: true, chatId: true, senderUserId: true, body: true, announcement: true, createdAt: true, senderUser: { select: { name: true } } },
    });

    return NextResponse.json({
      results: messages.map((message) => ({
        messageId: message.id,
        chatId: message.chatId,
        fromMe: message.senderUserId === userId,
        senderName: message.senderUser.name || "Someone",
        announcement: message.announcement,
        body: message.body.length > 600 ? message.body.slice(0, 600) : message.body,
        createdAt: message.createdAt.toISOString(),
      })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET group chat search failed:", error);
    return NextResponse.json({ error: "Unable to search group messages." }, { status: 500 });
  }
}
