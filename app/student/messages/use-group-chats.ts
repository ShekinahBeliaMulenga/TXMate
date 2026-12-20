"use client";

import { useEffect, useState } from "react";
import { readJson } from "@/lib/client/read-json";

export type GroupChatItem = {
  id: string;
  course: { code: string; name: string };
  mateName: string;
  isMate: boolean;
  scheduledStart: string;
  open: boolean;
  unreadCount: number;
  /** An unread message names this person with "@". */
  mentioned: boolean;
  lastMessage: { body: string; createdAt: string; senderUserId: string; senderName: string; announcement: boolean } | null;
};

const POLL_MS = 20_000;

/** The person's group chats, refreshed while the page is visible. `loaded` is false until the first answer. */
export function useGroupChats() {
  const [chats, setChats] = useState<GroupChatItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let disposed = false;
    const controller = new AbortController();
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/student/group-chats", { cache: "no-store", signal: controller.signal });
        const body = await readJson(response) as { chats?: GroupChatItem[] };
        if (!disposed && response.ok && Array.isArray(body.chats)) { setChats(body.chats); setLoaded(true); }
      } catch { /* The list stays as it was; the next refresh tries again. */ }
    };
    // Start from a callback, not the effect body, because loading sets state.
    void Promise.resolve().then(load);
    const timer = window.setInterval(load, POLL_MS);
    return () => { disposed = true; controller.abort(); window.clearInterval(timer); };
  }, []);

  return { chats, loaded };
}
