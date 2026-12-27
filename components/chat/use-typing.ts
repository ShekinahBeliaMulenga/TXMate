"use client";

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import type { Socket } from "socket.io-client";

type TypingKind = "conversation" | "group-chat";

/** How long a "typing" signal is believed without a fresh one. The sender repeats it about every 2.5 seconds. */
const EXPIRE_MS = 5000;
const REPEAT_MS = 2500;
/** Typing stops being announced this long after the last key press. */
const IDLE_MS = 3000;

/**
 * Real-time "is typing" for a chat room. The page owns the socket and registers `onTypingEvent` on it for the
 * "typing" event. `notifyTyping` is called from the text box's change handler, and `stopTyping` when a message is
 * sent or the box is emptied. Nothing is saved: the signal only travels through the room while someone types.
 */
export function useTyping({ socketRef, kind, roomId }: { socketRef: MutableRefObject<Socket | null>; kind: TypingKind; roomId: string | undefined }) {
  const [typingUserIds, setTypingUserIds] = useState<string[]>([]);
  const expiry = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const sentAt = useRef(0);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);

  const emit = useCallback((typing: boolean) => {
    const socket = socketRef.current;
    if (!roomId || !socket?.connected) return;
    socket.emit("typing", { kind, id: roomId, typing });
  }, [socketRef, kind, roomId]);

  const clearTyping = useCallback((userId: string) => {
    const timer = expiry.current.get(userId);
    if (timer) {
      clearTimeout(timer);
      expiry.current.delete(userId);
    }
    setTypingUserIds((current) => (current.includes(userId) ? current.filter((id) => id !== userId) : current));
  }, []);

  const onTypingEvent = useCallback((event: unknown) => {
    if (typeof event !== "object" || event === null) return;
    const { kind: eventKind, id, userId, typing } = event as { kind?: unknown; id?: unknown; userId?: unknown; typing?: unknown };
    if (eventKind !== kind || id !== roomId || typeof userId !== "string" || typeof typing !== "boolean") return;
    if (!typing) {
      clearTyping(userId);
      return;
    }
    const existing = expiry.current.get(userId);
    if (existing) clearTimeout(existing);
    expiry.current.set(userId, setTimeout(() => clearTyping(userId), EXPIRE_MS));
    setTypingUserIds((current) => (current.includes(userId) ? current : [...current, userId]));
  }, [kind, roomId, clearTyping]);

  const stopTyping = useCallback(() => {
    if (idle.current) {
      clearTimeout(idle.current);
      idle.current = null;
    }
    if (sentAt.current) {
      sentAt.current = 0;
      emit(false);
    }
  }, [emit]);

  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (now - sentAt.current > REPEAT_MS) {
      sentAt.current = now;
      emit(true);
    }
    if (idle.current) clearTimeout(idle.current);
    idle.current = setTimeout(() => {
      idle.current = null;
      sentAt.current = 0;
      emit(false);
    }, IDLE_MS);
  }, [emit]);

  // Leaving the room (or the page) announces that typing has stopped and forgets everyone else's signals.
  useEffect(() => {
    const timers = expiry.current;
    return () => {
      stopTyping();
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      setTypingUserIds([]);
    };
  }, [stopTyping]);

  return { typingUserIds, notifyTyping, stopTyping, clearTyping, onTypingEvent };
}
