"use client";

import { RescheduleCard } from "@/components/student/reschedules/reschedule-card";
import { useReschedules } from "@/components/student/reschedules/use-reschedules";
import type { RescheduleBox } from "@/components/student/reschedules/types";
import { useNow } from "@/components/student/session-ui";
import { Spinner } from "@/components/ui/spinner";

function RefreshIcon({ spinning }: { spinning: boolean }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={`h-3.5 w-3.5 ${spinning ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true">
      <path d="M16.5 10a6.5 6.5 0 1 1-1.9-4.6" />
      <path d="M16.5 3.5v3.2h-3.2" />
    </svg>
  );
}

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-lg border border-[#e8e0d9] bg-white px-3 py-2.5 motion-reduce:animate-none">
      <div className="flex items-center gap-3">
        <div className="h-7 w-7 rounded-full bg-[#efe9e3]" />
        <div className="flex-1 space-y-2"><div className="h-3 w-1/3 rounded bg-[#efe9e3]" /><div className="h-2.5 w-1/2 rounded bg-[#f4f0ec]" /></div>
      </div>
      <div className="mt-2 h-8 rounded-md bg-[#f8f5f2]" />
      <div className="mt-2 flex items-center justify-between gap-2"><div className="h-2.5 w-1/2 rounded bg-[#f4f0ec]" /><div className="h-8 w-20 rounded-md bg-[#efe9e3]" /></div>
    </div>
  );
}

const TABS: { box: RescheduleBox; label: string }[] = [
  { box: "incoming", label: "Needs your response" },
  { box: "sent", label: "Waiting on others" },
];

const EMPTY: Record<RescheduleBox, { title: string; text: string }> = {
  incoming: { title: "You’re all caught up", text: "When someone proposes a new time for one of your sessions, it shows up here so you can accept or decline it." },
  sent: { title: "Nothing waiting", text: "Time changes you propose appear here until the other person answers. To suggest a new time, open a session and choose Reschedule." },
};

/** Rescheduling proposals for students and Academic Mates alike: ones to answer, and ones sent. */
export default function ReschedulesPage() {
  const { box, setBox, items, incomingCount, sentCount, hasMore, phase, error, refresh, loadMore } = useReschedules();
  const now = useNow(60_000);
  const busy = phase !== "idle";
  const initial = phase === "initial";
  const counts: Record<RescheduleBox, number> = { incoming: incomingCount, sent: sentCount };

  return (
    <main className="min-h-screen bg-[#f4f1ed] text-[#282321]">
      <header className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight text-[#282321] sm:text-2xl">Reschedules</h1>
            <p className="mt-1.5 hidden text-sm leading-5 text-[#6d6260] sm:block">Answer time changes for your sessions, and see the ones you are waiting on.</p>
          </div>
          <button type="button" onClick={refresh} disabled={busy} aria-label="Refresh reschedules" title="Refresh" className="inline-flex shrink-0 items-center justify-center rounded-md p-2 text-[#625954] transition hover:bg-[#f8f5f2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 disabled:opacity-50">
            <RefreshIcon spinning={phase === "refreshing"} />
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-5 sm:px-6 lg:px-8">
        <div role="tablist" aria-label="Reschedules" className="flex gap-1 rounded-xl bg-[#eae3dc] p-1">
          {TABS.map((tab) => {
            const selected = box === tab.box;
            return (
              <button
                key={tab.box}
                type="button"
                role="tab"
                id={`reschedules-tab-${tab.box}`}
                aria-selected={selected}
                aria-controls="reschedules-panel"
                onClick={() => setBox(tab.box)}
                className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 sm:text-[13px] ${selected ? "bg-white text-[#282321] shadow-sm" : "text-[#756b65] hover:text-[#282321]"}`}
              >
                {tab.label}
                {counts[tab.box] > 0 && <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${tab.box === "incoming" ? "bg-[#7d1f2a] text-white" : "bg-[#d9cfc6] text-[#584c45]"}`}>{counts[tab.box]}</span>}
              </button>
            );
          })}
        </div>

        <section id="reschedules-panel" role="tabpanel" aria-labelledby={`reschedules-tab-${box}`} className="mt-4">
          {error && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
              <span>{error}</span>
              <button type="button" onClick={refresh} disabled={busy} className="rounded-md border border-red-200 bg-white px-2 py-1 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50">Try again</button>
            </div>
          )}

          {initial && (
            <div className="space-y-2" role="status" aria-busy="true">
              <span className="sr-only">Loading reschedules…</span>
              <SkeletonCard /><SkeletonCard />
            </div>
          )}

          {!busy && !error && items.length === 0 && (
            <div className="rounded-lg border border-dashed border-[#dcd1c8] bg-white px-5 py-10 text-center">
              <h2 className="text-[13px] font-semibold">{EMPTY[box].title}</h2>
              <p className="mx-auto mt-1.5 max-w-sm text-xs leading-5 text-[#756b65]">{EMPTY[box].text}</p>
            </div>
          )}

          {items.length > 0 && (
            <div className="space-y-2">
              {items.map((item) => <RescheduleCard key={item.id} item={item} box={box} now={now} />)}
              {hasMore && (
                <div className="flex justify-center pt-1">
                  <button type="button" disabled={busy} onClick={loadMore} className="rounded-md border border-[#e1d8d0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#625954] hover:bg-[#f8f5f2] disabled:opacity-50">
                    {phase === "more" ? <span className="inline-flex items-center gap-2"><Spinner size={14} />Loading</span> : "Load more"}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
