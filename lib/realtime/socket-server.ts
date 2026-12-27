import type { Server as HttpServer } from "node:http";
import { Server as SocketIOServer, type Socket } from "socket.io";

import { auth } from "../auth";
import { prisma } from "../prisma";
import type { ReplyRef } from "../chat/reply";

type ChatMessageEvent = {
  id: string;
  conversationId: string;
  senderUserId: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  replyTo?: ReplyRef | null;
};

type JoinResponse = { ok: true } | { ok: false; error: string };
type RealtimeGlobal = typeof globalThis & { txmateSocketServer?: SocketIOServer };

const realtimeGlobal = globalThis as RealtimeGlobal;

function conversationRoom(conversationId: string) {
  return `conversation:${conversationId}`;
}

function groupChatRoom(chatId: string) {
  return `group-chat:${chatId}`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function authenticateSocket(socket: Socket) {
  const origin = socket.handshake.headers.origin;
  const host = socket.handshake.headers.host;

  // Browser clients connect to the same origin as the app. Reject cross-origin
  // browser handshakes before trusting the session cookie.
  if (origin) {
    try {
      if (!host || new URL(origin).host.toLowerCase() !== host.toLowerCase()) {
        throw new Error("Invalid socket origin.");
      }
    } catch {
      throw new Error("Invalid socket origin.");
    }
  }

  const cookie = socket.handshake.headers.cookie;
  if (!cookie) throw new Error("Authentication required.");

  const session = await auth.api.getSession({
    headers: new Headers({ cookie }),
  });

  if (!session?.user?.id) throw new Error("Authentication required.");
  socket.data.userId = session.user.id;
}

async function joinConversation(socket: Socket, conversationId: string) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      request: {
        select: {
          studentProfile: { select: { userId: true } },
          offering: {
            select: {
              academicMateProfile: { select: { userId: true } },
            },
          },
        },
      },
    },
  });

  if (!conversation) return false;

  const studentUserId = conversation.request.studentProfile.userId;
  const academicMateUserId =
    conversation.request.offering.academicMateProfile.userId;
  const userId = socket.data.userId as string | undefined;

  if (userId !== studentUserId && userId !== academicMateUserId) return false;

  await socket.join(conversationRoom(conversationId));
  return true;
}

/** Joins a group chat room, but only for the Academic Mate or a student whose session in the group is still on. */
async function joinGroupChat(socket: Socket, chatId: string) {
  const userId = socket.data.userId as string | undefined;
  if (!userId) return false;
  const chat = await prisma.groupChat.findUnique({
    where: { id: chatId },
    select: {
      group: {
        select: {
          offering: { select: { academicMateProfile: { select: { userId: true } } } },
          sessions: { where: { status: { not: "CANCELLED" }, request: { studentProfile: { userId } } }, take: 1, select: { id: true } },
        },
      },
    },
  });
  if (!chat) return false;
  if (chat.group.offering.academicMateProfile.userId !== userId && chat.group.sessions.length === 0) return false;
  await socket.join(groupChatRoom(chatId));
  return true;
}

/** Attach Socket.IO to the same HTTP server that serves the Next.js app. */
export function attachSocketServer(httpServer: HttpServer) {
  const io = new SocketIOServer(httpServer, {
    path: "/socket.io",
    serveClient: false,
  });

  // The custom server and bundled Next route handlers may load this module in
  // separate module contexts, so the live server is stored on process globalThis.
  realtimeGlobal.txmateSocketServer = io;

  io.use((socket, next) => {
    void authenticateSocket(socket).then(
      () => next(),
      (error: unknown) => {
        console.warn("Socket.IO authentication rejected:", error instanceof Error ? error.message : "unknown error");
        next(new Error("Authentication required."));
      },
    );
  });

  io.on("connection", (socket) => {
    socket.on(
      "conversation:join",
      async (
        payload: unknown,
        acknowledge?: (response: JoinResponse) => void,
      ) => {
        if (
          !isPlainObject(payload) ||
          typeof payload.conversationId !== "string" ||
          !payload.conversationId.trim() ||
          payload.conversationId.length > 100
        ) {
          acknowledge?.({ ok: false, error: "A valid conversation ID is required." });
          return;
        }

        try {
          const allowed = await joinConversation(socket, payload.conversationId);
          acknowledge?.(
            allowed
              ? { ok: true }
              : { ok: false, error: "You are not authorised to join this conversation." },
          );
        } catch (error) {
          console.error("Socket.IO conversation join failed:", error);
          acknowledge?.({ ok: false, error: "Unable to join this conversation." });
        }
      },
    );

    socket.on("group-chat:join", async (payload: unknown, acknowledge?: (response: JoinResponse) => void) => {
      if (!isPlainObject(payload) || typeof payload.chatId !== "string" || !payload.chatId.trim() || payload.chatId.length > 100) {
        acknowledge?.({ ok: false, error: "A valid chat ID is required." });
        return;
      }
      try {
        const allowed = await joinGroupChat(socket, payload.chatId);
        acknowledge?.(allowed ? { ok: true } : { ok: false, error: "You are not authorised to join this chat." });
      } catch (error) {
        console.error("Socket.IO group chat join failed:", error);
        acknowledge?.({ ok: false, error: "Unable to join this chat." });
      }
    });

    socket.on("group-chat:leave", (payload: unknown) => {
      if (isPlainObject(payload) && typeof payload.chatId === "string" && payload.chatId.length <= 100) void socket.leave(groupChatRoom(payload.chatId));
    });

    /**
     * "Someone is typing" signal. Nothing is stored. It is passed only to the other members of a room this socket has
     * already joined (which is the permission check), carries the server's own idea of who is typing rather than a
     * name the client claims, and a burst of "typing" signals from one socket is dropped to about one a second.
     */
    socket.on("typing", (payload: unknown) => {
      if (!isPlainObject(payload) || typeof payload.id !== "string" || payload.id.length > 100 || typeof payload.typing !== "boolean") return;
      const kind = payload.kind;
      if (kind !== "conversation" && kind !== "group-chat") return;
      const room = kind === "conversation" ? conversationRoom(payload.id) : groupChatRoom(payload.id);
      if (!socket.rooms.has(room)) return;
      const now = Date.now();
      const last = typeof socket.data.typingAt === "number" ? socket.data.typingAt : 0;
      if (payload.typing) {
        if (now - last < 1000) return;
        socket.data.typingAt = now;
      } else {
        socket.data.typingAt = 0;
      }
      socket.to(room).emit("typing", { kind, id: payload.id, userId: socket.data.userId, typing: payload.typing });
    });

    socket.on("conversation:leave", (payload: unknown) => {
      if (
        isPlainObject(payload) &&
        typeof payload.conversationId === "string" &&
        payload.conversationId.length <= 100
      ) {
        void socket.leave(conversationRoom(payload.conversationId));
      }
    });
  });

  return io;
}

/** Broadcast only after the message and its notification have committed. */
export function emitConversationMessage(message: ChatMessageEvent) {
  realtimeGlobal.txmateSocketServer
    ?.to(conversationRoom(message.conversationId))
    .emit("message:new", message);
}



type ConversationReadReceiptEvent = {
  conversationId: string;
  readerUserId: string;
  messageIds: string[];
  readAt: string;
};

/** Broadcast persisted read receipts to both participants in the conversation room. */
export function emitConversationReadReceipt(receipt: ConversationReadReceiptEvent) {
  realtimeGlobal.txmateSocketServer
    ?.to(conversationRoom(receipt.conversationId))
    .emit("messages:read", receipt);
}

type ConversationMessageEditedEvent = {
  id: string;
  conversationId: string;
  body: string;
  editedAt: string;
};

/** Tells both participants that a message's text changed, so an open conversation updates without a reload. */
export function emitConversationMessageEdited(event: ConversationMessageEditedEvent) {
  realtimeGlobal.txmateSocketServer
    ?.to(conversationRoom(event.conversationId))
    .emit("message:edited", event);
}

type GroupMessageEvent = { id: string; chatId: string; senderUserId: string; body: string; announcement: boolean; createdAt: string; editedAt: string | null; replyTo?: ReplyRef | null };

/** Broadcast only after the message has been saved. */
export function emitGroupChatMessage(message: GroupMessageEvent) {
  realtimeGlobal.txmateSocketServer?.to(groupChatRoom(message.chatId)).emit("group-message:new", message);
}

/** Tells everyone in the chat that the Academic Mate changed who may post. */
export function emitGroupChatSettings(event: { chatId: string; studentsCanPost: boolean }) {
  realtimeGlobal.txmateSocketServer?.to(groupChatRoom(event.chatId)).emit("group-chat:settings", event);
}

/** Broadcast after an edit has been saved. */
export function emitGroupChatMessageEdited(event: { id: string; chatId: string; body: string; editedAt: string }) {
  realtimeGlobal.txmateSocketServer?.to(groupChatRoom(event.chatId)).emit("group-message:edited", event);
}

/** Tells everyone in the chat that someone has opened it, so "Seen" can update without a reload. */
export function emitGroupChatRead(event: { chatId: string; userId: string; readAt: string }) {
  realtimeGlobal.txmateSocketServer?.to(groupChatRoom(event.chatId)).emit("group-chat:read", event);
}
