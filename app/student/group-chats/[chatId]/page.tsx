"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { io, type Socket } from "socket.io-client";
import { TypingIndicator } from "@/components/chat/typing-indicator";
import { useTyping } from "@/components/chat/use-typing";
import MessageEditForm from "@/components/chat/message-edit-form";
import ChatSendButton from "@/components/chat/chat-send-button";
import SwipeReplyRow from "@/components/chat/swipe-reply-row";
import { ReplyBar, ReplyButton, ReplyQuote } from "@/components/chat/reply-parts";
import { jumpToMessage } from "@/lib/chat/jump-to-message";
import { replyPreviewText, type ReplyRef } from "@/lib/chat/reply";
import GroupSheetDialog from "@/components/student/group-sheet-dialog";
import { AttachSheet, GroupActionsSheet, GroupAvatar, MentionBackdrop, MentionPicker, MentionText, PeopleSheet, SeenSheet, SuggestVenueSheet, type GroupPerson } from "@/components/chat/group-chat-parts";
import { CalendarIcon, MoreIcon, PinIcon, PlusIcon, Ticks } from "@/components/chat/chat-icons";
import { Avatar } from "@/components/student/session-ui";
import { Icon } from "@/components/ui/icon";
import { LoadingState } from "@/components/ui/spinner";
import { CHAT_CARD_CLASS, CHAT_ROOT_CLASS, chatRootStyle, useChatViewport } from "@/lib/chat/use-chat-viewport";
import { buildListItems, byTime } from "@/lib/chat/message-list";
import { useMessageEdit } from "@/lib/chat/use-message-edit";
import { editTimeLeftMs } from "@/lib/message-edit-rules";
import { dayKey, formatClock, formatSessionDate } from "@/lib/chat/time";
import { readJson } from "@/lib/client/read-json";
import { GROUP_MESSAGE_MAX_LENGTH, groupWritingClosedFor } from "@/lib/group-chat-rules";
import { activeMentionQuery } from "@/lib/group-chat-mentions";
import { seenByFor, type ReadMark } from "@/lib/group-chat-seen";

type Message = { id: string; chatId: string; senderUserId: string; body: string; announcement: boolean; createdAt: string; editedAt: string | null; replyTo?: ReplyRef | null };
type ChatData = {
  currentUserId: string;
  role: "ACADEMIC_MATE" | "STUDENT";
  chat: { id: string; open: boolean; studentsCanPost: boolean; course: { code: string; name: string }; scheduledStart: string; scheduledEnd: string; venue: string | null; groupId: string | null; mySessionId: string | null; mySuggestedVenue: string | null; people: GroupPerson[]; reads: ReadMark[] };
  messages: Message[];
};

const POLL_MS = 8_000;

export default function GroupChatPage() {
  const params = useParams<{ chatId: string }>();
  const chatId = params.chatId;
  // A search result links here with ?m=<message id>, so the chat opens at that message.
  const targetMessageId = useSearchParams().get("m");
  const jumpedRef = useRef(false);
  const rootRef = useRef<HTMLElement | null>(null);
  const viewport = useChatViewport(rootRef);
  const [data, setData] = useState<ChatData | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [reads, setReads] = useState<ReadMark[]>([]);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [draft, setDraft] = useState("");
  const [announce, setAnnounce] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [showPeople, setShowPeople] = useState(false);
  const [showAttach, setShowAttach] = useState(false);
  const [seenFor, setSeenFor] = useState<string | null>(null);
  const [groupAction, setGroupAction] = useState<"venue" | "reschedule" | null>(null);
  const [showSuggest, setShowSuggest] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [writeBusy, setWriteBusy] = useState(false);
  const [writeError, setWriteError] = useState("");
  const [mention, setMention] = useState<{ start: number; query: string } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<number | null>(null);
  const [caretTick, setCaretTick] = useState(0);
  useLayoutEffect(() => {
    const position = caretRef.current;
    const element = textareaRef.current;
    if (position === null || !element) return;
    caretRef.current = null;
    element.focus();
    element.setSelectionRange(position, position);
  }, [caretTick]);
  const lastReadRef = useRef(0);

  const markRead = useCallback(() => {
    // At most once every few seconds, and only while the chat is on screen.
    if (document.visibilityState !== "visible" || Date.now() - lastReadRef.current < 3_000) return;
    lastReadRef.current = Date.now();
    void fetch(`/api/student/group-chats/${encodeURIComponent(chatId)}/read`, { method: "POST" }).catch(() => undefined);
  }, [chatId]);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(`/api/student/group-chats/${encodeURIComponent(chatId)}`, { cache: "no-store", signal });
      if (response.status === 404) { setNotFound(true); return; }
      const body = await readJson(response) as ChatData & { error?: string };
      if (!response.ok) throw new Error(body.error || "We couldn't load this chat.");
      setData(body);
      setReads(body.chat.reads);
      // Keep any message that arrived live and is not in this load yet.
      setMessages((current) => {
        const known = new Map(body.messages.map((message) => [message.id, message]));
        for (const message of current) if (!known.has(message.id)) known.set(message.id, message);
        return [...known.values()].sort(byTime);
      });
      setError("");
      markRead();
    } catch (err) {
      if (signal?.aborted) return;
      setError(err instanceof Error ? err.message : "We couldn't load this chat.");
    }
  }, [chatId, markRead]);

  // Load, then refresh now and then. The refresh also covers a dropped live connection.
  useEffect(() => {
    const controller = new AbortController();
    // The first load starts from a callback, not from the effect body: it sets state once the answer arrives.
    void Promise.resolve().then(() => load(controller.signal));
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(controller.signal); }, POLL_MS);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [load]);

  // Live updates.
  const socketRef = useRef<Socket | null>(null);
  const { typingUserIds, notifyTyping, stopTyping, clearTyping, onTypingEvent } = useTyping({ socketRef, kind: "group-chat", roomId: chatId });
  useEffect(() => {
    const socket = io({ path: "/socket.io", withCredentials: true, reconnection: true, reconnectionAttempts: Infinity });
    socketRef.current = socket;
    const join = () => socket.emit("group-chat:join", { chatId }, () => undefined);
    const onMessage = (message: Message) => {
      if (!message || message.chatId !== chatId) return;
      if (typeof message.senderUserId === "string") clearTyping(message.senderUserId);
      setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message].sort(byTime)));
      markRead();
    };
    const onEdited = (event: { id: string; chatId: string; body: string; editedAt: string }) => {
      if (!event || event.chatId !== chatId || typeof event.body !== "string") return;
      setMessages((current) => current.map((message) => (message.id === event.id ? { ...message, body: event.body, editedAt: event.editedAt } : message)));
    };
    const onSettings = (event: { chatId: string; studentsCanPost: boolean }) => {
      if (event?.chatId !== chatId) return;
      setData((current) => (current ? { ...current, chat: { ...current.chat, studentsCanPost: event.studentsCanPost } } : current));
    };
    const onRead = (event: { chatId: string; userId: string; readAt: string }) => {
      if (!event || event.chatId !== chatId || typeof event.userId !== "string" || typeof event.readAt !== "string") return;
      setReads((current) => [...current.filter((mark) => mark.userId !== event.userId), { userId: event.userId, lastReadAt: event.readAt }]);
    };
    socket.on("connect", join);
    socket.on("group-message:new", onMessage);
    socket.on("group-message:edited", onEdited);
    socket.on("group-chat:settings", onSettings);
    socket.on("group-chat:read", onRead);
    socket.on("typing", onTypingEvent);
    return () => { socket.off("typing", onTypingEvent); if (socketRef.current === socket) socketRef.current = null; socket.off("connect", join); socket.off("group-message:new", onMessage); socket.off("group-message:edited", onEdited); socket.off("group-chat:settings", onSettings); socket.off("group-chat:read", onRead); socket.emit("group-chat:leave", { chatId }); socket.disconnect(); };
  }, [chatId, markRead, clearTyping, onTypingEvent]);

  const lastId = messages[messages.length - 1]?.id;
  useEffect(() => {
    if (targetMessageId && !jumpedRef.current) {
      const target = document.getElementById(`gm-${targetMessageId}`);
      if (target) {
        jumpedRef.current = true;
        target.scrollIntoView({ block: "center" });
        target.classList.add("rounded-2xl", "bg-amber-100/70");
        window.setTimeout(() => target.classList.remove("rounded-2xl", "bg-amber-100/70"), 2_000);
        return;
      }
    }
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lastId, targetMessageId]);

  const people = useMemo(() => data?.chat.people ?? [], [data]);
  const byId = useMemo(() => new Map(people.map((person) => [person.userId, person])), [people]);
  const names = useMemo(() => people.map((person) => person.name), [people]);
  const mentionNames = useMemo(() => people.filter((person) => person.userId !== data?.currentUserId).map((person) => person.name), [people, data?.currentUserId]);
  const mentionable = useMemo(() => people.filter((person) => person.userId !== data?.currentUserId), [people, data?.currentUserId]);

  const canWrite = data ? !groupWritingClosedFor({ role: data.role, open: data.chat.open, studentsCanPost: data.chat.studentsCanPost }) : false;
  const blockedNote = !data ? "" : !data.chat.open ? "The sessions are over, so this chat is closed. You can still read it." : !canWrite ? "The Academic Mate has limited this chat to announcements. You can still read it." : "";

  // Editing uses the same window and rules as one-to-one chats (lib/message-edit-rules).
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNowMs(Date.now()), 30_000); return () => window.clearInterval(timer); }, []);
  const editing = useMessageEdit<Message>(async (message, text) => {
    const response = await fetch(`/api/student/group-chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(message.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ body: text }),
    });
    const result = await readJson(response).catch(() => ({})) as { message?: { body: string; editedAt: string | null }; error?: string };
    if (!response.ok || !result.message) throw new Error(result.error || "Unable to edit this message.");
    const saved = result.message;
    if (saved.editedAt) setMessages((current) => current.map((item) => (item.id === message.id ? { ...item, body: saved.body, editedAt: saved.editedAt } : item)));
  });

  function startReply(message: Message) {
    if (!canWrite) return;
    setReplyTo(message);
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }
  const nameOf = (userId: string) => (userId === data?.currentUserId ? "You" : byId.get(userId)?.name ?? "Former member");

  async function toggleStudentsCanPost() {
    if (!data || writeBusy) return;
    setWriteBusy(true); setWriteError("");
    try {
      const response = await fetch(`/api/student/group-chats/${encodeURIComponent(chatId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ studentsCanPost: !data.chat.studentsCanPost }),
      });
      const body = await readJson(response).catch(() => ({})) as { studentsCanPost?: boolean; error?: string };
      if (!response.ok || typeof body.studentsCanPost !== "boolean") { setWriteError(body.error || "We couldn't change that. Try again."); return; }
      const next = body.studentsCanPost;
      setData((current) => (current ? { ...current, chat: { ...current.chat, studentsCanPost: next } } : current));
    } catch {
      setWriteError("Couldn't reach TXMate. Check your connection and try again.");
    } finally {
      setWriteBusy(false);
    }
  }

  async function send() {
    const body = draft.trim();
    if (!body || sending || !canWrite) return;
    stopTyping();
    setSending(true); setSendError("");
    try {
      const response = await fetch(`/api/student/group-chats/${encodeURIComponent(chatId)}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ body, ...(data?.role === "ACADEMIC_MATE" && announce ? { announcement: true } : {}), ...(replyTo ? { replyToId: replyTo.id } : {}) }),
      });
      const result = await readJson(response) as { message?: Message; error?: string };
      if (!response.ok || !result.message) { setSendError(result.error || "We couldn't send that. Try again."); return; }
      const sent = result.message;
      setMessages((current) => (current.some((item) => item.id === sent.id) ? current : [...current, sent].sort(byTime)));
      setDraft(""); setAnnounce(false); setMention(null); setReplyTo(null);
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    } catch {
      setSendError("Couldn't reach TXMate. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }
  const onSubmit = (event: FormEvent) => { event.preventDefault(); void send(); };
  const onChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const element = event.target;
    setDraft(element.value);
    if (element.value.trim()) notifyTyping(); else stopTyping();
    setMention(activeMentionQuery(element.value, element.selectionStart ?? element.value.length));
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 128)}px`;
  };
  // Moving the cursor into or out of an "@name" opens or closes the list, not only typing.
  const syncMention = () => {
    const element = textareaRef.current;
    if (element) setMention(activeMentionQuery(element.value, element.selectionStart ?? element.value.length));
  };
  // Enter sends on a keyboard; Shift+Enter adds a line. Phones keep Enter as a new line through the send button.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape" && mention) { setMention(null); return; }
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) { event.preventDefault(); void send(); }
  };

  // Puts the caret (never a selection) at `position` once React has written the new text into the field,
  // so a picked name is not left highlighted.
  function placeCaret(position: number) {
    caretRef.current = position;
    setCaretTick((tick) => tick + 1);
  }
  function pickMention(person: GroupPerson) {
    const element = textareaRef.current;
    const cursor = element?.selectionStart ?? draft.length;
    const start = mention?.start ?? cursor;
    const inserted = `@${person.name} `;
    setDraft(`${draft.slice(0, start)}${inserted}${draft.slice(cursor)}`);
    setMention(null);
    const position = start + inserted.length;
    placeCaret(position);
  }
  function startMention() {
    setShowAttach(false);
    const element = textareaRef.current;
    const cursor = element?.selectionStart ?? draft.length;
    const needsSpace = cursor > 0 && !/\s/.test(draft[cursor - 1] ?? "");
    const insert = needsSpace ? " @" : "@";
    setDraft(`${draft.slice(0, cursor)}${insert}${draft.slice(cursor)}`);
    setMention({ start: cursor + insert.length - 1, query: "" });
    placeCaret(cursor + insert.length);
  }

  if (notFound) {
    return (
      <main className="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center">
        <p className="text-base font-semibold text-[#282321]">This chat isn&apos;t available to you.</p>
        <p className="mt-1 text-sm text-[#756a63]">You can open group chats from the Messages list.</p>
        <Link href="/student/messages" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[#7d1f2a] px-4 text-sm font-semibold text-white">Back to Messages</Link>
      </main>
    );
  }

  const todayKey = dayKey(new Date(nowMs));
  const yesterdayKey = dayKey(new Date(nowMs - 86_400_000));
  const items = buildListItems(messages, data?.currentUserId ?? "", todayKey, yesterdayKey);
  const seenMessage = seenFor ? messages.find((message) => message.id === seenFor) : undefined;
  const seenSplit = seenMessage ? seenByFor(seenMessage, people, reads) : null;
  const toPeople = (ids: string[]) => ids.map((id) => byId.get(id)).filter((person): person is GroupPerson => Boolean(person));

  return (
    <main ref={rootRef} style={chatRootStyle(viewport)} className={CHAT_ROOT_CLASS}>
      <div className={CHAT_CARD_CLASS}>
        {/* ---------- header ---------- */}
        <header className="flex shrink-0 items-center gap-3 border-b border-[#eee5e0] bg-white px-2.5 pb-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:px-6 sm:py-5">
          <Link href="/student/messages" aria-label="Back to Messages" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 focus-visible:outline-2 focus-visible:outline-[#7d1f2a] active:scale-95">
            <Icon name="arrowLeft" className="h-5 w-5" />
          </Link>
          <button type="button" disabled={!data} onClick={() => setShowPeople(true)} aria-label="Show people in this chat" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[#7d1f2a]">
            <GroupAvatar size={48} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-heading font-semibold text-lg leading-tight text-stone-900 sm:text-lg">{data ? `${data.chat.course.name} group` : "Group chat"}</span>
              <span className="block truncate text-xs font-medium text-stone-500 sm:text-[13px]">{data ? `${data.chat.course.code} · ${people.length} people · ${data.chat.open ? "Chat open" : "Chat closed"}` : "Loading"}</span>
            </span>
          </button>
          <button type="button" disabled={!data} onClick={() => setShowPeople(true)} className="inline-flex min-h-10 shrink-0 items-center rounded-full px-3.5 text-xs font-semibold text-[#7d1f2a] transition-colors hover:bg-[#f4e5e2] focus-visible:outline-2 focus-visible:outline-[#7d1f2a] active:scale-95 disabled:opacity-40">People</button>
          {data?.role === "ACADEMIC_MATE" && data.chat.open && (
            <button type="button" onClick={() => setShowActions(true)} aria-label="Group options" title="Group options" className="-ml-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 focus-visible:outline-2 focus-visible:outline-[#7d1f2a] active:scale-95">
              <MoreIcon />
            </button>
          )}
        </header>

        {/* ---------- session strip ---------- */}
        {data && (
          <div className="shrink-0 border-b border-[#eee5e0] bg-[#fbf8f6]">
            <div className="flex items-center gap-3 px-4 pb-2 pt-3 text-xs text-stone-600 sm:px-6">
              <span className="text-[#7d1f2a]"><CalendarIcon /></span>
              <p className="min-w-0 flex-1 truncate text-[11px] sm:text-xs">
                <span className="font-semibold text-stone-800">{formatSessionDate(data.chat.scheduledStart)}</span>
                <span className="text-stone-500"> · ends {formatClock(data.chat.scheduledEnd)}</span>
              </p>
              {!data.chat.open && <span className="shrink-0 rounded-full bg-stone-200/70 px-2 py-0.5 text-[10px] font-semibold text-stone-600">Closed</span>}
            </div>
            <div className="flex items-center gap-3 px-4 pb-3 text-xs text-stone-600 sm:px-6">
              <span className="text-[#7d1f2a]"><PinIcon /></span>
              <p className="min-w-0 truncate text-[11px] sm:text-xs">{data.chat.venue ?? "Venue to be confirmed"}</p>
              {data.chat.open && data.role === "ACADEMIC_MATE" && (
                <button type="button" onClick={() => setGroupAction("venue")} className="shrink-0 rounded px-1 text-[11px] font-semibold text-[#7d1f2a] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 sm:text-xs">{data.chat.venue ? "Change" : "Set venue"}</button>
              )}
              {data.chat.open && data.role === "STUDENT" && data.chat.mySessionId && (
                <button type="button" onClick={() => setShowSuggest(true)} className="shrink-0 rounded px-1 text-[11px] font-semibold text-[#7d1f2a] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 sm:text-xs">{data.chat.mySuggestedVenue ? "Change suggestion" : "Suggest"}</button>
              )}
            </div>
          </div>
        )}

        {/* ---------- messages ---------- */}
        <div className="relative min-h-0 flex-1 bg-stone-50/50">
          <div role="log" aria-live="polite" aria-label="Group messages" className="h-full space-y-1 overflow-y-auto overscroll-contain px-3 py-4 [-webkit-overflow-scrolling:touch] sm:px-6 sm:py-6">
            {error && !data && <p role="alert" className="py-10 text-center text-sm font-semibold text-red-700">{error}</p>}
            {!data && !error && <LoadingState label="Loading chat" />}
            {data && messages.length === 0 && (
              <div className="flex h-full min-h-48 flex-col items-center justify-center px-4 text-center">
                <GroupAvatar size={48} />
                <p className="mt-3 text-xs font-bold text-stone-800 sm:text-sm">No messages yet</p>
                <p className="mt-0.5 max-w-xs text-[11px] leading-relaxed text-stone-500 sm:text-xs">{data.role === "ACADEMIC_MATE" ? "Start the group with a short message about the session." : "Messages from your group will appear here."}</p>
              </div>
            )}
            {items.map((item) => {
              if (item.kind === "day") {
                return (
                  <div key={item.key} className="my-4 flex justify-center first:mt-0">
                    <span className="rounded-full border border-[#eee5e0] bg-white px-3 py-1 text-[11px] font-semibold text-stone-500 shadow-sm">{item.label}</span>
                  </div>
                );
              }
              const { message, own, startsGroup, endsGroup } = item;
              const sender = byId.get(message.senderUserId);
              const split = own ? seenByFor(message, people, reads) : null;
              const total = split ? split.seen.length + split.unseen.length : 0;
              const seenCount = split?.seen.length ?? 0;
              const everyoneSaw = total > 0 && seenCount === total;
              const someoneSaw = seenCount > 0;
              const seenLabel = everyoneSaw ? "Seen" : someoneSaw ? `Seen by ${seenCount}` : "Sent";
              const bubble = message.announcement
                ? "border border-[#ecd7a6] bg-[#fbf1dc] text-[#3b2a07]"
                : own ? "bg-[#7d1f2a] text-white" : "border border-stone-200/80 bg-white text-stone-900";
              const corner = own ? (endsGroup ? "rounded-2xl rounded-br-md" : "rounded-2xl") : (endsGroup ? "rounded-2xl rounded-bl-md" : "rounded-2xl");
              const muted = message.announcement ? "text-[#8f6b2a]" : own ? "text-white/70" : "text-stone-400";
              return (
                <SwipeReplyRow key={message.id} id={`gm-${message.id}`} className={startsGroup ? "mt-3 first:mt-0" : "mt-1"} rowClassName={`flex items-end gap-1 ${own ? "justify-end" : "justify-start"}`} disabled={!canWrite || editing.editingId === message.id} onReply={() => startReply(message)}>
                  {own && canWrite && editing.editingId !== message.id && <ReplyButton onClick={() => startReply(message)} />}
                  {own && canWrite && editing.editingId !== message.id && editTimeLeftMs(message.createdAt, nowMs) > 0 && (
                    <button type="button" onClick={() => editing.start(message)} aria-label="Edit this message" title="Edit (for 15 minutes after sending)" className="mb-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-400 transition hover:bg-stone-200/70 hover:text-[#7d1f2a] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#7d1f2a]">
                      <Icon name="pencil" className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {!own && (
                    <span className="mb-0.5 flex h-6 w-6 shrink-0 items-end">
                      {endsGroup && (
                        sender?.profileHref ? (
                          <Link href={sender.profileHref} aria-label={`View ${sender.name}'s profile`} title={`View ${sender.name}'s profile`} className="rounded-full focus-visible:outline-2 focus-visible:outline-[#7d1f2a]"><Avatar name={sender.name} image={sender.image} size={24} /></Link>
                        ) : (
                          <Avatar name={sender?.name ?? "Former member"} image={sender?.image ?? null} size={24} />
                        )
                      )}
                    </span>
                  )}
                  <div className={`max-w-[80%] px-3 py-1.5 shadow-sm sm:max-w-[70%] sm:px-3.5 sm:py-2 ${bubble} ${corner}`}>
                    {!own && startsGroup && (
                      <p className="text-[11px] font-semibold text-[#7d1f2a]">
                        {sender?.chatHref ? <Link href={sender.chatHref} title={`Message ${sender.name}`} className="hover:underline focus-visible:outline-2 focus-visible:outline-[#7d1f2a]">{sender.name}</Link> : (sender?.name ?? "Former member")}
                        {sender?.role === "ACADEMIC_MATE" ? " · Academic Mate" : ""}
                      </p>
                    )}
                    {message.announcement && <p className="text-[11px] font-semibold text-[#8f4e00]">Announcement</p>}
                    {message.replyTo && <ReplyQuote name={nameOf(message.replyTo.senderUserId)} text={message.replyTo.body} tone={message.announcement ? "announcement" : own ? "own" : "other"} onJump={() => { jumpToMessage(`gm-${message.replyTo?.id}`); }} />}
                    {editing.editingId === message.id ? (
                      <MessageEditForm draft={editing.draft} onDraft={editing.setDraft} error={editing.error} busy={editing.busy} maxLength={GROUP_MESSAGE_MAX_LENGTH} tone={message.announcement ? "light" : own ? "dark" : "light"} onSave={() => void editing.submit(message)} onCancel={editing.cancel} onKeyDown={(event) => editing.onKeyDown(event, message)} />
                    ) : (
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed"><MentionText body={message.body} names={names} tone={own && !message.announcement ? "own" : "other"} /></p>
                    )}
                    <div className="mt-1 flex items-center justify-end gap-1.5">
                      {message.editedAt && <span title={`Edited ${formatClock(message.editedAt)}`} className={`text-[9.5px] italic ${muted}`}>edited</span>}
                      <time dateTime={message.createdAt} className={`text-[9.5px] tabular-nums ${muted}`}>{formatClock(message.createdAt)}</time>
                      {own && total > 0 && (
                        <button type="button" onClick={() => setSeenFor(message.id)} aria-label={`${seenLabel}. Show who has seen this message`} title="Who has seen this. The ticks turn blue once everyone has seen it." className={`inline-flex items-center gap-0.5 rounded text-[9px] font-medium focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current ${everyoneSaw ? (message.announcement ? "text-sky-600" : "text-[#5cc8ff]") : muted}`}>
                          <Ticks seen={someoneSaw} />
                          <span>{seenLabel}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {!own && canWrite && <ReplyButton onClick={() => startReply(message)} />}
                </SwipeReplyRow>
              );
            })}
            <div ref={endRef} />
          </div>
        </div>

        {!blockedNote && <TypingIndicator names={typingUserIds.map(nameOf)} />}

        {/* ---------- composer ---------- */}
        <form onSubmit={onSubmit} className="shrink-0 border-t border-[#eee5e0] bg-white px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-3 sm:pt-3">
          {blockedNote ? (
            <p className="py-2 text-center text-xs text-[#756a63]">{blockedNote}</p>
          ) : (
            <>
              {announce && (
                <div className="mb-2 flex w-fit items-center gap-1.5 rounded-full bg-[#fbf1dc] py-1 pl-3 pr-1 text-xs font-semibold text-[#8f4e00]">
                  Sending as an announcement
                  <button type="button" onClick={() => setAnnounce(false)} aria-label="Send as an ordinary message instead" className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[#f3e2b9] focus-visible:outline-2 focus-visible:outline-[#8f4e00]"><Icon name="close" className="h-3.5 w-3.5" /></button>
                </div>
              )}
              {replyTo && <ReplyBar name={nameOf(replyTo.senderUserId)} text={replyPreviewText(replyTo.body)} onCancel={() => setReplyTo(null)} />}
              {mention && <MentionPicker people={mentionable} query={mention.query} onPick={pickMention} />}
              <div className="flex items-end gap-2">
                <button type="button" onClick={() => setShowAttach(true)} aria-label="Add to your message" disabled={!data} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-600 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7d1f2a] active:scale-95 disabled:opacity-40"><PlusIcon /></button>
                <label htmlFor="group-message" className="sr-only">Write a message</label>
                <div className="relative min-w-0 flex-1 rounded-2xl bg-[#faf8f7] focus-within:bg-white">
                <MentionBackdrop ref={backdropRef} text={draft} names={mentionNames} />
                <textarea
                  ref={textareaRef}
                  id="group-message"
                  value={draft}
                  onChange={onChange}
                  onKeyDown={onKeyDown}
                  onKeyUp={(event) => { if (event.key.startsWith("Arrow") || event.key === "Home" || event.key === "End") syncMention(); }}
                  onClick={syncMention}
                  onScroll={(event) => { if (backdropRef.current) backdropRef.current.scrollTop = event.currentTarget.scrollTop; }}
                  rows={1}
                  maxLength={GROUP_MESSAGE_MAX_LENGTH}
                  placeholder={announce ? "Write an announcement..." : "Type a message..."}
                  readOnly={sending}
                  disabled={!data}
                  enterKeyHint="send"
                  autoComplete="off"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                  className="relative block max-h-32 min-h-11 w-full resize-none rounded-2xl border border-stone-300 bg-transparent px-3.5 py-2.5 text-base leading-5 text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#7d1f2a] focus:ring-2 focus:ring-[#7d1f2a]/10 disabled:cursor-not-allowed disabled:bg-stone-100 sm:text-sm [&::-webkit-scrollbar]:hidden"
                />
                </div>
                <ChatSendButton sending={sending} disabled={sending || !data || !draft.trim()} />
              </div>
              <div className="mt-1.5 hidden min-h-4 items-center justify-between gap-2 px-1 text-[11px] text-stone-400 sm:flex">
                <span>Enter to send &middot; Shift + Enter for newline</span>
                {draft.length > GROUP_MESSAGE_MAX_LENGTH - 500 && <span className={`ml-auto font-medium tabular-nums ${draft.length >= GROUP_MESSAGE_MAX_LENGTH ? "text-red-600" : "text-stone-400"}`}>{draft.length}/{GROUP_MESSAGE_MAX_LENGTH}</span>}
              </div>
              {sendError && <p role="alert" className="mt-1.5 text-xs text-red-700">{sendError}</p>}
            </>
          )}
        </form>
      </div>

      {showPeople && data && <PeopleSheet people={people} currentUserId={data.currentUserId} onClose={() => setShowPeople(false)} />}
      {showAttach && data && (
        <AttachSheet
          canAnnounce={data.role === "ACADEMIC_MATE"}
          onAnnouncement={() => { setAnnounce(true); setShowAttach(false); window.requestAnimationFrame(() => textareaRef.current?.focus()); }}
          onMention={startMention}
          onClose={() => setShowAttach(false)}
        />
      )}
      {groupAction && data?.chat.groupId && <GroupSheetDialog groupId={data.chat.groupId} initialTab="details" initialAction={groupAction} onClose={() => setGroupAction(null)} onChanged={() => load()} />}
      {showActions && data?.role === "ACADEMIC_MATE" && (
        <GroupActionsSheet
          studentsCanPost={data.chat.studentsCanPost}
          busy={writeBusy}
          error={writeError}
          onToggleWriting={() => void toggleStudentsCanPost()}
          onReschedule={() => { setShowActions(false); setGroupAction("reschedule"); }}
          onClose={() => { setShowActions(false); setWriteError(""); }}
        />
      )}
      {showSuggest && data?.chat.mySessionId && <SuggestVenueSheet sessionId={data.chat.mySessionId} current={data.chat.mySuggestedVenue} onSaved={() => load()} onClose={() => setShowSuggest(false)} />}
      {seenSplit && <SeenSheet seen={toPeople(seenSplit.seen)} unseen={toPeople(seenSplit.unseen)} onClose={() => setSeenFor(null)} />}
    </main>
  );
}
