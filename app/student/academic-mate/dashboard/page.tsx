"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Avatar, dateKey, dayLabel, formatClock, sessionTabOf, useNow } from "@/components/student/session-ui";
import MateProfileRequired from "@/components/student/mate-profile-required";
import { LoadingState } from "@/components/ui/spinner";
import { useUnreadMessageCount } from "@/components/student/use-unread-messages";
import { useGroupChats } from "@/app/student/messages/use-group-chats";
import { authClient } from "@/lib/auth-client";
import { sessionsForMode } from "@/lib/app-mode";
import { readJson } from "@/lib/client/read-json";
import { isMateProfileMissing } from "@/lib/client/mate-profile-missing";
import type { SessionLifecycleApiResponse, SessionLifecycleItem } from "@/lib/session-lifecycle-types";

type PendingRequest = {
  id: string;
  requestedStart: string | null;
  createdAt: string;
  student: { name: string; image: string | null };
  offering: { course: { code: string; name: string } };
};
type RequestsResponse = { requests?: PendingRequest[]; summary?: { pendingRequests: number }; error?: string };

const SESSIONS_SHOWN = 6;
const REQUESTS_SHOWN = 5;

function Section({ title, action, children }: { title: string; action?: { href: string; label: string }; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#eadfd9] bg-white shadow-[0_1px_0_rgba(125,31,42,0.04),0_12px_32px_-24px_rgba(74,30,30,0.35)]">
      <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
        <h2 className="font-heading font-semibold text-lg leading-tight text-[#282321]">{title}</h2>
        {action && <Link href={action.href} className="text-xs font-semibold text-[#7d1f2a] underline-offset-2 hover:underline">{action.label}</Link>}
      </div>
      <div className="mx-5 h-px bg-gradient-to-r from-[#d9b36a]/70 via-[#eadfd9] to-transparent" />
      {children}
    </section>
  );
}

function greeting(now: number) {
  const hour = new Date(now).getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

function Stat({ href, value, label }: { href: string; value: number; label: string }) {
  return (
    <Link href={href} className="group flex-1 px-4 py-3 text-left transition hover:bg-white/10 focus:outline-none focus-visible:bg-white/10 sm:px-6">
      <span className="block font-heading font-semibold text-2xl leading-none tabular-nums text-white">{value}</span>
      <span className="mt-1.5 block text-xs text-white/75 group-hover:text-white">{label}</span>
    </Link>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="px-4 py-6 text-center text-sm text-[#756a63]">{children}</p>;

/** The Academic Mate's home: what is coming up, who is waiting for an answer, and what is unread. */
export default function MateDashboardPage() {
  const now = useNow();
  const [sessions, setSessions] = useState<SessionLifecycleItem[] | null>(null);
  const [requests, setRequests] = useState<PendingRequest[] | null>(null);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [noMateProfile, setNoMateProfile] = useState(false);
  const [error, setError] = useState("");
  const inflight = useRef<AbortController | null>(null);
  const { data: authSession } = authClient.useSession();
  const firstName = authSession?.user?.name?.trim().split(/\s+/)[0] ?? "";
  const unreadMessages = useUnreadMessageCount();
  const { chats: groupChats } = useGroupChats();

  const load = useCallback(async () => {
    inflight.current?.abort();
    const controller = new AbortController();
    inflight.current = controller;
    try {
      const [sessionResponse, requestResponse] = await Promise.all([
        fetch("/api/student/sessions", { cache: "no-store", signal: controller.signal }),
        fetch("/api/student/academic-mate/requests?status=REQUESTED&pageSize=25", { cache: "no-store", signal: controller.signal }),
      ]);
      const requestBody = await readJson(requestResponse) as RequestsResponse;
      if (controller.signal.aborted) return;
      if (isMateProfileMissing(requestResponse.status, requestBody.error)) { setNoMateProfile(true); return; }
      const sessionBody = await readJson(sessionResponse) as SessionLifecycleApiResponse;
      if (controller.signal.aborted) return;
      if (!sessionResponse.ok || !sessionBody.sessions) throw new Error(sessionBody.error || "We couldn't load your sessions.");
      if (!requestResponse.ok) throw new Error(requestBody.error || "We couldn't load your requests.");
      setSessions(sessionBody.sessions);
      setRequests(requestBody.requests ?? []);
      setPendingTotal(requestBody.summary?.pendingRequests ?? requestBody.requests?.length ?? 0);
      setError("");
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "We couldn't load your dashboard.");
    }
  }, []);

  useEffect(() => {
    // Start from a callback, not the effect body, because loading sets state.
    void Promise.resolve().then(load);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 30_000);
    return () => { window.clearInterval(timer); inflight.current?.abort(); };
  }, [load]);

  const upcoming = useMemo(() => {
    if (!sessions) return [];
    return sessionsForMode(sessions, "MATE")
      .filter((session) => { const tab = sessionTabOf(session, now); return tab === "UPCOMING" || tab === "IN_PROGRESS"; })
      .sort((a, b) => Date.parse(a.scheduledStart) - Date.parse(b.scheduledStart))
      // Students taking the same course at the same time are one group session: one row, not one per student.
      .reduce<Array<{ session: SessionLifecycleItem; others: number }>>((rows, session) => {
        const same = rows.find((row) => row.session.course.code === session.course.code && row.session.scheduledStart === session.scheduledStart && row.session.scheduledEnd === session.scheduledEnd);
        if (same) same.others += 1; else rows.push({ session, others: 0 });
        return rows;
      }, []);
  }, [sessions, now]);

  const todayKey = dateKey(new Date(now).toISOString());
  const todayCount = upcoming.filter((row) => dateKey(row.session.scheduledStart) === todayKey).length;
  const nextRow = upcoming[0];

  if (noMateProfile) return <main className="min-h-[calc(100dvh-3.5rem)] bg-[#f9f8f6] px-4 py-10"><MateProfileRequired service="the Academic Mate dashboard" /></main>;

  const loading = !error && (sessions === null || requests === null);
  const unreadGroups = groupChats.filter((chat) => chat.unreadCount > 0);
  const unreadTotal = unreadMessages + unreadGroups.reduce((sum, chat) => sum + chat.unreadCount, 0);

  return (
    <main className="min-h-[calc(100dvh-3.5rem)] bg-[#f9f8f6] px-3 pb-10 pt-4 text-[#282321] sm:px-5 lg:pt-6">
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#4d1019] via-[#7d1f2a] to-[#9c3340] text-white shadow-[0_24px_60px_-30px_rgba(77,16,25,0.75)]">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[#d9b36a]/15 blur-2xl" />
          <div className="relative px-5 pb-5 pt-6 sm:px-8 sm:pt-8">
            <p className="text-xs font-medium text-[#e9cf9b]">Academic Mate dashboard</p>
            <h1 className="mt-1 font-heading font-semibold text-2xl leading-tight sm:text-3xl">{greeting(now)}{firstName ? `, ${firstName}` : ""}</h1>
            {!loading && !error && (
              <div className="mt-5 rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur-sm">
                {nextRow ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#e9cf9b]">Next session</p>
                      <p className="mt-0.5 truncate font-heading font-semibold text-lg">{nextRow.session.course.code} with {nextRow.session.otherParticipantName}{nextRow.others > 0 ? ` and ${nextRow.others} ${nextRow.others === 1 ? "other" : "others"}` : ""}</p>
                      <p className="mt-0.5 text-xs text-white/80">{dayLabel(nextRow.session.scheduledStart, now)}, {formatClock(nextRow.session.scheduledStart)} to {formatClock(nextRow.session.scheduledEnd)} · {nextRow.session.meetingLocation || "Venue to be confirmed"}</p>
                    </div>
                    <Link href={`/student/sessions?session=${encodeURIComponent(nextRow.session.id)}`} className="inline-flex min-h-10 shrink-0 items-center rounded-full bg-[#e9cf9b] px-4 text-sm font-semibold text-[#4d1019] transition hover:bg-[#f2dcad] focus:outline-none focus-visible:ring-2 focus-visible:ring-white">Open session</Link>
                  </div>
                ) : (
                  <p className="text-sm text-white/85">You have no sessions scheduled. New ones appear here once you accept a request.</p>
                )}
              </div>
            )}
          </div>
          {!loading && !error && (
            <div className="relative flex divide-x divide-white/15 border-t border-white/15 bg-black/10">
              <Stat href="/student/sessions" value={todayCount} label={todayCount === 1 ? "Session today" : "Sessions today"} />
              <Stat href="/student/academic-mate/requests" value={pendingTotal} label={pendingTotal === 1 ? "Request waiting" : "Requests waiting"} />
              <Stat href="/student/messages" value={unreadTotal} label="Unread messages" />
            </div>
          )}
        </header>

        {error && (
          <div role="alert" className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <span>{error}</span>
            <button type="button" onClick={() => void load()} className="shrink-0 font-semibold underline">Try again</button>
          </div>
        )}
        {loading && <LoadingState label="Loading your dashboard" />}

        {!loading && !error && (
          <>
            <Section title="Today and upcoming sessions" action={{ href: "/student/sessions", label: "All sessions" }}>
              {upcoming.length === 0 ? <Empty>No sessions are scheduled. They appear here once you accept a request.</Empty> : (
                <ul className="divide-y divide-[#f0eae5]">
                  {upcoming.slice(0, SESSIONS_SHOWN).map(({ session, others }) => (
                    <li key={session.id}>
                      <Link href={`/student/sessions?session=${encodeURIComponent(session.id)}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#faf7f5] focus:outline-none focus-visible:bg-[#faf7f5]">
                        <Avatar name={session.otherParticipantName} image={session.otherParticipantImage} size={40} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{session.otherParticipantName}{others > 0 ? ` and ${others} ${others === 1 ? "other" : "others"}` : ""}</span>
                          <span className="block truncate text-xs text-[#756a63]">{session.course.code} · {session.meetingLocation || "Venue to be confirmed"}</span>
                        </span>
                        <span className="shrink-0 text-right text-xs">
                          <span className="block font-semibold text-[#7d1f2a]">{dayLabel(session.scheduledStart, now)}</span>
                          <span className="block tabular-nums text-[#756a63]">{formatClock(session.scheduledStart)} to {formatClock(session.scheduledEnd)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {upcoming.length > SESSIONS_SHOWN && <p className="border-t border-[#f0eae5] px-4 py-2.5 text-xs text-[#756a63]">Showing {SESSIONS_SHOWN} of {upcoming.length}. <Link href="/student/sessions" className="font-semibold text-[#7d1f2a] hover:underline">See the rest</Link></p>}
            </Section>

            <Section title="Requests waiting for you" action={{ href: "/student/academic-mate/requests", label: "All requests" }}>
              {(requests ?? []).length === 0 ? <Empty>No requests are waiting for an answer.</Empty> : (
                <ul className="divide-y divide-[#f0eae5]">
                  {(requests ?? []).slice(0, REQUESTS_SHOWN).map((request) => (
                    <li key={request.id}>
                      <Link href="/student/academic-mate/requests" className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#faf7f5] focus:outline-none focus-visible:bg-[#faf7f5]">
                        <Avatar name={request.student.name} image={request.student.image} size={40} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-display font-normal text-[15px]">{request.student.name}</span>
                          <span className="block truncate text-xs text-[#756a63]">{request.offering.course.code} · {request.offering.course.name}</span>
                        </span>
                        <span className="shrink-0 text-right text-xs text-[#756a63]">{request.requestedStart ? <><span className="block font-semibold text-[#7d1f2a]">{dayLabel(request.requestedStart, now)}</span><span className="block tabular-nums">{formatClock(request.requestedStart)}</span></> : "Time not set"}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {pendingTotal > REQUESTS_SHOWN && <p className="border-t border-[#f0eae5] px-4 py-2.5 text-xs text-[#756a63]">Showing {REQUESTS_SHOWN} of {pendingTotal}. <Link href="/student/academic-mate/requests" className="font-semibold text-[#7d1f2a] hover:underline">Review all</Link></p>}
            </Section>

            <Section title="Messages" action={{ href: "/student/messages", label: "Open Messages" }}>
              {unreadTotal === 0 ? <Empty>You have no unread messages.</Empty> : (
                <ul className="divide-y divide-[#f0eae5]">
                  {unreadMessages > 0 && (
                    <li>
                      <Link href="/student/messages" className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-[#faf7f5]">
                        <span className="font-semibold">Conversations with students</span>
                        <span className="rounded-full bg-[#7d1f2a] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white">{unreadMessages} unread</span>
                      </Link>
                    </li>
                  )}
                  {unreadGroups.map((chat) => (
                    <li key={chat.id}>
                      <Link href={`/student/group-chats/${encodeURIComponent(chat.id)}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-[#faf7f5]">
                        <span className="min-w-0 truncate font-semibold">{chat.course.name} group</span>
                        <span className="shrink-0 rounded-full bg-[#7d1f2a] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white">{chat.unreadCount} unread</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </>
        )}
      </div>
    </main>
  );
}
