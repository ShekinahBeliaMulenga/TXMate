"use client";

import Link from "next/link";
import { GroupAvatar } from "@/components/chat/group-chat-parts";
import { LoadingState } from "@/components/ui/spinner";
import { TIME_ZONE } from "@/lib/chat/time";
import { matchScore, searchTokens } from "@/lib/search-text";
import { Highlighted, hitDateFmt, hitHref, snippetAround } from "./MessageHits";
import type { GroupChatItem } from "./use-group-chats";

const clockFmt = new Intl.DateTimeFormat("en-ZM", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
const dateFmt = new Intl.DateTimeFormat("en-ZM", { weekday: "short", day: "numeric", month: "short", timeZone: TIME_ZONE });
const dayFmt = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TIME_ZONE });

function stamp(value: string, nowMs: number) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return dayFmt.format(date) === dayFmt.format(new Date(nowMs)) ? clockFmt.format(date) : dateFmt.format(date);
}

export type GroupMessageHit = { messageId: string; chatId: string; fromMe: boolean; senderName: string; announcement: boolean; body: string; createdAt: string };

const groupName = (chat: GroupChatItem) => `${chat.course.name} group`;

/** Groups whose name, course code, Academic Mate or latest message match every word of the search, best match first. */
export function filterGroups(chats: GroupChatItem[], query: string): GroupChatItem[] {
  const tokens = searchTokens(query);
  if (tokens.length === 0) return chats;
  return chats
    .map((chat) => ({ chat, score: matchScore(`${groupName(chat)} ${chat.course.code} ${chat.mateName} ${chat.lastMessage?.body ?? ""}`, tokens) + matchScore(groupName(chat), tokens) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.chat);
}

function GroupRow({ chat, nowMs }: { chat: GroupChatItem; nowMs: number }) {
  const preview = chat.lastMessage
    ? `${chat.lastMessage.announcement ? "Announcement \u00b7 " : ""}${chat.lastMessage.senderName}: ${chat.lastMessage.body}`
    : chat.isMate ? "No messages yet." : `${chat.mateName} started this chat.`;
  const when = chat.lastMessage ? stamp(chat.lastMessage.createdAt, nowMs) : "";
  return (
    <Link href={`/student/group-chats/${encodeURIComponent(chat.id)}`} className="flex items-center gap-3 px-3.5 py-3 transition hover:bg-[#faf7f5] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7d1f2a]/40 sm:px-4">
      <GroupAvatar size={48} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="truncate font-display text-[17px] font-normal leading-tight text-[#282321]">{groupName(chat)}</h2>
          {when && <time className={`shrink-0 text-[11px] tabular-nums ${chat.unreadCount > 0 ? "font-semibold text-[#7d1f2a]" : "text-[#94877e]"}`}>{when}</time>}
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <p className={`min-w-0 flex-1 truncate text-xs ${chat.unreadCount > 0 ? "font-semibold text-[#282321]" : "text-[#6d6260]"}`}>{preview}</p>
          {chat.mentioned && (
            <span title="You were mentioned" className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7d1f2a] text-[11px] font-bold leading-none text-white">
              <span aria-hidden="true">@</span>
              <span className="sr-only">You were mentioned</span>
            </span>
          )}
          {chat.unreadCount > 0 && (
            <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#7d1f2a] px-1.5 text-[11px] font-semibold leading-none tabular-nums text-white">
              <span aria-hidden="true">{chat.unreadCount > 99 ? "99+" : chat.unreadCount}</span>
              <span className="sr-only">{chat.unreadCount} unread {chat.unreadCount === 1 ? "message" : "messages"}</span>
            </span>
          )}
        </div>
        <p className="mt-1 text-[11px] text-[#94877e]">{chat.course.code}{" \u00b7 "}{dateFmt.format(new Date(chat.scheduledStart))}{chat.open ? "" : " \u00b7 Closed"}</p>
      </div>
    </Link>
  );
}

const Shell = ({ children }: { children: React.ReactNode }) => <div className="overflow-hidden rounded-2xl border border-[#eee5df] bg-white shadow-sm">{children}</div>;

/** The person's group chats, or, while searching, the groups and group messages that match. */
export default function GroupChatList({ chats, loaded, nowMs, query = "", hits = null, searching = false, failed = false }: {
  chats: GroupChatItem[];
  loaded: boolean;
  nowMs: number;
  query?: string;
  /** Group messages that match the search, or null when no message search is running. */
  hits?: GroupMessageHit[] | null;
  searching?: boolean;
  failed?: boolean;
}) {
  if (!loaded) return <Shell><LoadingState label="Loading group chats" /></Shell>;
  const q = query.trim();
  if (q) {
    const groups = filterGroups(chats, q);
    const byId = new Map(chats.map((chat) => [chat.id, chat]));
    const rows = (hits ?? []).flatMap((hit) => { const chat = byId.get(hit.chatId); return chat ? [{ hit, chat }] : []; });
    if (groups.length === 0 && rows.length === 0) {
      return <Shell><p className="px-6 py-12 text-center text-sm font-semibold text-[#282321]" aria-live="polite">{searching ? "Searching..." : failed ? "Search is unavailable right now. Try again in a moment." : `No groups or group messages match \u201C${q}\u201D`}</p></Shell>;
    }
    return (
      <Shell>
        {groups.length > 0 && (
          <section>
            <p className="border-b border-[#f0eae5] px-5 py-2.5 text-xs font-semibold text-[#756a63]">Groups</p>
            <ul className="divide-y divide-[#f0eae5]">{groups.map((chat) => <li key={chat.id}><GroupRow chat={chat} nowMs={nowMs} /></li>)}</ul>
          </section>
        )}
        {rows.length > 0 && (
          <section aria-busy={searching} className={`${groups.length > 0 ? "border-t border-[#f0eae5]" : ""} ${searching ? "opacity-60 transition-opacity" : ""}`}>
            <p className="border-b border-[#f0eae5] px-5 py-2.5 text-xs font-semibold text-[#756a63]">{rows.length} {rows.length === 1 ? "group message" : "group messages"} found</p>
            <ul className="divide-y divide-[#f0eae5]">
              {rows.map(({ hit, chat }) => (
                <li key={hit.messageId}>
                  <Link href={hitHref(`/student/group-chats/${encodeURIComponent(chat.id)}`, hit.messageId)} className="flex items-start gap-3 px-4 py-4 transition hover:bg-[#fbf8f6] focus:outline-none focus-visible:bg-[#fbf8f6] sm:px-5">
                    <GroupAvatar size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <h2 className="truncate font-display text-[17px] font-normal leading-tight text-[#282321]">{groupName(chat)}</h2>
                        <time dateTime={hit.createdAt} className="shrink-0 text-xs tabular-nums text-[#94877e]">{hitDateFmt.format(new Date(hit.createdAt))}</time>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-sm leading-6 text-[#6d6260]">
                        <span className="text-[#94877e]">{hit.fromMe ? "You" : hit.senderName}: </span>
                        <Highlighted text={snippetAround(hit.body, q)} query={q} />
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Shell>
    );
  }
  if (chats.length === 0) {
    return (
      <div className="rounded-2xl border border-[#eee5df] bg-white px-6 py-14 text-center shadow-sm">
        <span className="mx-auto flex w-fit"><GroupAvatar size={56} /></span>
        <h2 className="mt-4 font-semibold text-[#282321]">No group chats yet</h2>
        <p className="mx-auto mt-1.5 max-w-xs text-sm leading-6 text-[#756a63]">When an Academic Mate starts a group chat for a session you attend, it appears here.</p>
      </div>
    );
  }
  return (
    <section aria-label="Group chats" className="overflow-hidden rounded-2xl border border-[#eee5df] bg-white shadow-sm">
      <ul className="divide-y divide-[#f0eae5]">{chats.map((chat) => <li key={chat.id}><GroupRow chat={chat} nowMs={nowMs} /></li>)}</ul>
    </section>
  );
}
