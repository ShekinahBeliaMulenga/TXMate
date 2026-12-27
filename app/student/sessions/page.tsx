"use client";

import { SessionListSkeleton, SessionsPageSkeleton } from "@/components/student/session-skeleton";
import { readJson } from "@/lib/client/read-json";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import GroupCard from "@/components/student/group-card";
import GroupSheetDialog from "@/components/student/group-sheet-dialog";
import SessionDetailDialog from "@/components/student/session-detail-dialog";
import SessionCard from "@/components/student/session-card";
import { Glyph, dayLabel, dateKey, isClosed, sessionTabOf, useNow, type SessionTab } from "@/components/student/session-ui";
import { INITIAL_HISTORY, buildEntries, filterEntries, historyAfterPage, historyAfterRefresh, matchesFilter, matchesSearch, membersOf, needsAnswer, type HistoryState, type SessionEntry as Entry, type SessionFilter as Filter } from "@/lib/session-list";
import type { SessionLifecycleApiResponse, SessionLifecycleItem } from "@/lib/session-lifecycle-types";
import SelectSheet from "@/components/student/select-sheet";
import { sessionsForMode } from "@/lib/app-mode";
import { useStoredMode, writeMode } from "@/lib/client/app-mode";

const TABS: { id: SessionTab; label: string }[] = [
  { id: "UPCOMING", label: "Upcoming" },
  { id: "IN_PROGRESS", label: "In progress" },
  { id: "PAST", label: "Past" },
  { id: "CANCELLED", label: "Cancelled" },
];
const FILTERS: { id: Filter; label: string }[] = [
  { id: "ALL", label: "All" },
  { id: "ACTION", label: "Needs your answer" },
  { id: "AWAITING_CONFIRMATION", label: "Awaiting confirmation" },
  { id: "NEEDS_REVIEW", label: "Needs review" },
  { id: "NO_RESPONSE", label: "No response" },
  { id: "COMPLETED", label: "Completed" },
];

function SearchIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a8e86]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.2 4.2" /></svg>;
}

function SessionsView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const now = useNow();
  // Which pop-up is open lives in the URL, so notification links and the back button work.
  const openSessionId = searchParams.get("session");
  const openGroupId = searchParams.get("group");
  const openPopup = useCallback((key: "session" | "group", id: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("session"); params.delete("group"); params.delete("from"); params.delete("tab"); params.set(key, id);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }, [router, pathname, searchParams]);
  // A session opened from a group's Details tab remembers that group, so closing it goes back there.
  const closePopup = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    const backToGroup = params.get("session") ? params.get("from") : null;
    params.delete("session"); params.delete("group"); params.delete("from"); params.delete("tab");
    if (backToGroup) { params.set("group", backToGroup); params.set("tab", "details"); }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [router, pathname, searchParams]);
  const [sessions, setSessions] = useState<SessionLifecycleItem[]>([]);
  const [tab, setTab] = useState<SessionTab>("UPCOMING");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<HistoryState>(INITIAL_HISTORY);
  const { cursor: historyCursor, hasMore: hasMoreHistory } = history;
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [openLimitReached, setOpenLimitReached] = useState(false);
  const pickedTab = useRef(false);
  // Only the newest refresh may update the list; an older, slower response is discarded.
  const inflight = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    inflight.current?.abort();
    const controller = new AbortController();
    inflight.current = controller;
    try {
      const response = await fetch("/api/student/sessions", { cache: "no-store", signal: controller.signal });
      const body = await readJson(response) as SessionLifecycleApiResponse;
      if (controller.signal.aborted) return;
      if (!response.ok || !body.sessions) throw new Error(body.error || "We couldn't load your sessions.");
      setSessions((current) => {
        const merged = new Map<string, SessionLifecycleItem>();
        // Keep any extra history pages already loaded; replace everything the server just sent.
        for (const item of current) if (isClosed(item)) merged.set(item.id, item);
        for (const item of body.sessions ?? []) merged.set(item.id, item);
        return [...merged.values()];
      });
      setHistory((current) => historyAfterRefresh(current, body));
      setOpenLimitReached(!!body.openLimitReached);
      setError("");
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "We couldn't load your sessions.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  const cancelLoad = useCallback(() => inflight.current?.abort(), []);
  useEffect(() => { void load(); return cancelLoad; }, [load, cancelLoad]); // eslint-disable-line react-hooks/set-state-in-effect
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") void load(); };
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [load]);

  async function loadMoreHistory() {
    if (!historyCursor || loadingHistory) return;
    setLoadingHistory(true);
    try {
      const response = await fetch(`/api/student/sessions?historyCursor=${encodeURIComponent(historyCursor)}`, { cache: "no-store" });
      const body = await readJson(response) as SessionLifecycleApiResponse;
      if (!response.ok || !body.sessions) throw new Error(body.error || "We couldn't load older sessions.");
      setSessions((current) => {
        const merged = new Map(current.map((item) => [item.id, item]));
        for (const item of body.sessions ?? []) if (isClosed(item)) merged.set(item.id, item);
        return [...merged.values()];
      });
      setHistory(historyAfterPage(body));
    } catch (err) { setError(err instanceof Error ? err.message : "We couldn't load older sessions."); }
    finally { setLoadingHistory(false); }
  }

  const search = query.trim().toLowerCase();
  // Sessions you attend and sessions you teach are shown separately, following the Student | Academic Mate switch.
  const mode = useStoredMode();
  const modeSessions = useMemo(() => sessionsForMode(sessions, mode), [sessions, mode]);
  const otherSideCount = sessions.length - modeSessions.length;
  const entries = useMemo(() => filterEntries(buildEntries(modeSessions), (s) => matchesSearch(s, search)), [modeSessions, search]);

  const tabOfEntry = useCallback((entry: Entry) => sessionTabOf(membersOf(entry)[0], now), [now]);
  const counts = useMemo(() => {
    const result: Record<SessionTab, number> = { UPCOMING: 0, IN_PROGRESS: 0, PAST: 0, CANCELLED: 0 };
    for (const entry of entries) result[tabOfEntry(entry)]++;
    return result;
  }, [entries, tabOfEntry]);

  // People who must answer something right now.
  const needAnswer = useMemo(() => filterEntries(entries, (s) => needsAnswer(s, now)), [entries, now]);

  // Open on the tab that matters: what is happening now, else what is coming up.
  useEffect(() => {
    if (loading || pickedTab.current) return;
    pickedTab.current = true;
    const live = entries.some((entry) => tabOfEntry(entry) === "IN_PROGRESS");
    const upcoming = entries.some((entry) => tabOfEntry(entry) === "UPCOMING");
    // Picks the starting tab once, after the first load.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (needAnswer.length > 0) setTab(tabOfEntry(needAnswer[0]));
    else if (live) setTab("IN_PROGRESS");
    else if (!upcoming) setTab(entries.some((entry) => tabOfEntry(entry) === "PAST") || !entries.some((entry) => tabOfEntry(entry) === "CANCELLED") ? "PAST" : "CANCELLED");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [loading, entries, needAnswer, tabOfEntry]);

  // A group card shows only the members that match the filter, not the whole group.
  const visible = useMemo(() => filterEntries(entries.filter((entry) => tabOfEntry(entry) === tab), (s) => matchesFilter(s, filter, now))
    .sort((a, b) => tab === "PAST" || tab === "CANCELLED" ? b.start - a.start : a.start - b.start), [entries, tab, filter, now, tabOfEntry]);

  const days = useMemo(() => {
    const result: { key: string; label: string; entries: Entry[] }[] = [];
    for (const entry of visible) {
      const iso = new Date(entry.start).toISOString();
      const key = dateKey(iso);
      const last = result[result.length - 1];
      if (last && last.key === key) last.entries.push(entry);
      else result.push({ key, label: dayLabel(iso, now), entries: [entry] });
    }
    return result;
  }, [visible, now]);

  function showAnswers() {
    setFilter("ACTION");
    if (needAnswer[0]) setTab(tabOfEntry(needAnswer[0]));
  }

  const empty = {
    UPCOMING: ["No upcoming sessions", "When you book a session or an Academic Mate accepts your request, it shows up here."],
    IN_PROGRESS: ["Nothing in progress", "Sessions that are happening right now appear here."],
    PAST: ["No past sessions yet", "Completed and finished sessions are kept here."],
    CANCELLED: ["No cancelled sessions", "Sessions that you or the other person cancel are listed here, and stay out of Past."],
  }[tab];

  return (
    <main className="min-h-[calc(100dvh-3.5rem)] bg-[#f9f8f6] px-3 pb-8 pt-4 text-[#282321] sm:px-5 lg:pt-6">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight text-[#282321] sm:text-2xl">{mode === "MATE" ? "Sessions you teach" : "Sessions as a student"}</h1>
            <p className="mt-1 text-sm text-[#756a63]">{mode === "MATE" ? "Sessions with your students, and anything waiting on your answer." : "Your tutoring sessions, and anything waiting on your answer."}</p>
            {otherSideCount > 0 && !loading && (
              <button type="button" onClick={() => writeMode(mode === "MATE" ? "STUDENT" : "MATE")} className="mt-1 text-xs font-semibold text-[#7d1f2a] underline-offset-2 hover:underline">
                {mode === "MATE" ? "See sessions as a student" : "See sessions as an Academic Mate"}
              </button>
            )}
          </div>
          <Link href="/student/reports" aria-label="Attendance report" title="Attendance report" className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e2d8d0] bg-white text-[#7d1f2a] transition hover:bg-[#faf7f5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /><path d="M10 12h5M10 15.5h5M10 18.5h3" /></svg>
          </Link>
        </header>

        <div className="relative mt-3">
          <label htmlFor="session-search" className="sr-only">Search by course, person or place</label>
          <SearchIcon />
          <input id="session-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by course, person or place" className="h-11 w-full rounded-xl border border-[#e2d8d0] bg-white pl-10 pr-10 text-sm outline-none placeholder:text-[#a3978f] focus:border-[#7d1f2a] focus:ring-2 focus:ring-[#7d1f2a]/10" />
          {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#81766f] hover:bg-[#f4f0ec]"><svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12" /></svg></button>}
        </div>

        {needAnswer.length > 0 && filter !== "ACTION" && (
          <button type="button" onClick={showAnswers} role="status" aria-label={`${needAnswer.length} ${needAnswer.length === 1 ? "session needs" : "sessions need"} your answer. Show`} className="mt-2 inline-flex min-h-7 items-center gap-1.5 rounded-full bg-[#f8efec] px-2.5 text-[11px] font-medium text-[#6b3b36] transition hover:bg-[#f3e4df] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#7d1f2a]" />
            {needAnswer.length} awaiting your answer
            <Glyph name="chevronRight" className="h-3 w-3 text-[#9a6a64]" />
          </button>
        )}

        <div role="tablist" aria-label="Session time" className="mt-3 grid grid-cols-4 gap-0.5 rounded-lg bg-[#efeae5] p-0.5">
          {TABS.map((item) => (
            <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)} className={`flex min-h-8 items-center justify-center gap-0.5 whitespace-nowrap rounded-md px-0.5 text-[11px] font-semibold transition sm:gap-1.5 sm:px-2 sm:text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 ${tab === item.id ? "bg-white text-[#7d1f2a] shadow-sm" : "text-[#6f655f] hover:text-[#282321]"}`}>
              {item.label}
              <span className={`rounded-full px-1.5 text-[10px] leading-4 tabular-nums ${tab === item.id ? "bg-[#f4e5e2] text-[#7d1f2a]" : "bg-[#e3dcd6] text-[#6f655f]"}`}>{counts[item.id]}{(item.id === "PAST" || item.id === "CANCELLED") && hasMoreHistory ? "+" : ""}</span>
            </button>
          ))}
        </div>

        <div className="mt-2 flex items-center gap-1.5">
          <label htmlFor="session-status-filter" className="sr-only">Filter sessions by status</label>
          <SelectSheet
            id="session-status-filter"
            label="Filter sessions by status"
            value={filter}
            onChange={setFilter}
            options={FILTERS.map((item) => ({ value: item.id, label: item.id === "ALL" ? "All statuses" : item.label }))}
            className={`w-48 shrink-0 rounded-full border py-1.5 pl-3 pr-2.5 text-xs font-semibold transition focus:border-[#7d1f2a] focus:outline-none focus:ring-4 focus:ring-[#7d1f2a]/10 ${filter !== "ALL" ? "border-[#7d1f2a] bg-[#fdf6f3] text-[#7d1f2a]" : "border-[#e4dbd3] bg-white text-[#625954]"}`}
          />
          {filter !== "ALL" && <button type="button" onClick={() => setFilter("ALL")} className="min-h-8 rounded-full px-2.5 text-xs font-semibold text-[#7d1f2a] hover:bg-[#f4eceb] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">Clear</button>}
        </div>

        {error && <div role="alert" className="mt-3 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800"><span>{error}</span><button type="button" onClick={() => void load()} className="shrink-0 font-semibold underline">Try again</button></div>}

        <div className="mt-4">
          {loading ? (
            <SessionListSkeleton />
          ) : visible.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d9cec5] bg-white px-4 py-7 text-center">
              <h2 className="text-[13px] font-semibold">{search || filter !== "ALL" ? "No sessions match" : empty[0]}</h2>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-[#81766f]">{search || filter !== "ALL" ? "Try a different search, or clear the filter to see everything in this tab." : empty[1]}</p>
              {(search || filter !== "ALL") && <button type="button" onClick={() => { setQuery(""); setFilter("ALL"); }} className="mt-3 min-h-8 rounded-lg border border-[#ded4cd] bg-white px-3 text-xs font-semibold text-[#584c45] hover:bg-[#faf7f5]">Clear search and filter</button>}
              {!search && filter === "ALL" && tab === "UPCOMING" && <Link href="/student/find-academic-mate" className="mt-3 inline-flex min-h-8 items-center rounded-lg bg-[#7d1f2a] px-3 text-xs font-semibold text-white hover:bg-[#681923]">Find an Academic Mate</Link>}
            </div>
          ) : (
            <div className="space-y-4">
              {days.map((day) => (
                <section key={day.key} aria-label={day.label}>
                  <h2 className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8a7d74]">{day.label}</h2>
                  <div className="space-y-2">
                    {day.entries.map((entry) => entry.kind === "group"
                      ? <GroupCard key={entry.key} groupId={entry.groupId} sessions={entry.sessions} now={now} onOpen={(id) => openPopup("group", id)} />
                      : <SessionCard key={entry.key} session={entry.session} now={now} onOpen={(id) => openPopup("session", id)} onChanged={() => load()} />)}
                  </div>
                </section>
              ))}
            </div>
          )}

          {(tab === "PAST" || tab === "CANCELLED") && hasMoreHistory && <button type="button" onClick={() => void loadMoreHistory()} disabled={loadingHistory} className="mt-4 min-h-9 w-full rounded-lg border border-[#e2d8d0] bg-white px-4 text-xs font-semibold text-[#625954] hover:bg-[#faf7f5] disabled:opacity-50">{loadingHistory ? "Loading…" : "Show older sessions"}</button>}
          {openLimitReached && <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs leading-5 text-amber-900">You have a lot of active sessions, so only the next 250 are shown. Use search to find a specific one.</p>}
        </div>
      </div>
      {openGroupId ? <GroupSheetDialog key={openGroupId} groupId={openGroupId} initialTab={searchParams.get("tab") === "details" ? "details" : undefined} onClose={closePopup} onChanged={() => load()} />
        : openSessionId ? <SessionDetailDialog key={openSessionId} sessionId={openSessionId} onClose={closePopup} onChanged={() => load()} /> : null}
    </main>
  );
}

export default function SessionsPage() {
  return <Suspense fallback={<SessionsPageSkeleton />}><SessionsView /></Suspense>;
}