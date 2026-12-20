"use client";

import Link from "next/link";
import { useState } from "react";
import { readJson } from "@/lib/client/read-json";
import { Glyph } from "./session-ui";
import type { GroupSheet } from "@/lib/session-lifecycle-types";

/**
 * The Academic Mate's group chat controls, shown in the group's details. The platform only suggests a chat; the
 * Academic Mate starts it, and chooses whether students can write or only read announcements.
 */
export default function GroupChatPanel({ groupId, chat, onChanged }: { groupId: string; chat: GroupSheet["chat"]; onChanged: () => void | Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function call(url: string, init: RequestInit) {
    setBusy(true); setError("");
    try {
      const response = await fetch(url, { ...init, headers: { "Content-Type": "application/json", Accept: "application/json" } });
      const body = await readJson(response) as { error?: string };
      if (!response.ok) { setError(body.error || "Something went wrong. Please try again."); return; }
      await onChanged();
    } catch {
      setError("Couldn't reach TXMate. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!chat.id) {
    // Nothing to offer once the sessions are over or while the group has a single student.
    if (!chat.suggested) return null;
    return (
      <section aria-label="Group chat" className="mt-3 rounded-2xl bg-white p-3 ring-1 ring-[#e8e0d9]">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold"><Glyph name="users" className="h-4 w-4 text-[#7d1f2a]" />Group chat</h3>
        <p className="mt-1 text-xs leading-5 text-[#756b65]">{chat.liveStudents} students are in this session. A group chat lets you send them announcements and lets them talk to each other. Everyone in it sees each other&apos;s names. It closes when the sessions are over.</p>
        <button type="button" disabled={busy} onClick={() => call(`/api/student/academic-mate/session-groups/${encodeURIComponent(groupId)}/chat`, { method: "POST" })} className="mt-2.5 inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-[#7d1f2a] px-4 text-[13px] font-semibold text-white transition hover:bg-[#6a1a24] disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">{busy ? "Starting…" : "Start group chat"}</button>
        {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
      </section>
    );
  }

  const href = `/student/group-chats/${encodeURIComponent(chat.id)}`;
  const chatId = chat.id;
  return (
    <section aria-label="Group chat" className="mt-3 rounded-2xl bg-white p-3 ring-1 ring-[#e8e0d9]">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold"><Glyph name="users" className="h-4 w-4 text-[#7d1f2a]" />Group chat</h3>
        <Link href={href} className="inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold text-[#7d1f2a] hover:bg-[#f4e5e2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">{chat.open ? "Open chat" : "Read chat"}</Link>
      </div>
      {chat.open ? (
        <div className="mt-2 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p id="students-write-label" className="text-[13px] font-medium">Students can write</p>
            <p className="text-[11px] leading-4 text-[#9a8e86]">{chat.studentsCanPost ? "Students can reply and talk to each other." : "Only you can post. Students can read."}</p>
          </div>
          <button type="button" role="switch" aria-checked={chat.studentsCanPost} aria-labelledby="students-write-label" disabled={busy} onClick={() => call(`/api/student/group-chats/${encodeURIComponent(chatId)}`, { method: "PATCH", body: JSON.stringify({ studentsCanPost: !chat.studentsCanPost }) })} className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 ${chat.studentsCanPost ? "bg-[#7d1f2a]" : "bg-[#d8cdc5]"}`}>
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${chat.studentsCanPost ? "left-[22px]" : "left-0.5"}`} />
          </button>
        </div>
      ) : (
        <p className="mt-1 text-xs leading-5 text-[#756b65]">The sessions are over, so the chat is closed. It stays readable.</p>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </section>
  );
}
