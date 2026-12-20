"use client";

import { Icon } from "@/components/ui/icon";
import { Bone, SkeletonRegion } from "@/components/ui/skeleton";
import type { StudentReport } from "@/lib/student-support";
import { REPORT_CATEGORIES, reportStatusLabel } from "@/lib/support-report-rules";
import { ReportChat } from "./report-chat";

const dateFormat = new Intl.DateTimeFormat("en-ZM", { day: "numeric", month: "short", timeZone: "Africa/Lusaka" });
const categoryLabel = (value: string) => REPORT_CATEGORIES.find((item) => item.value === value)?.label ?? "Something else";

/** What the latest message says, so the list reads like a list of chats. */
function preview(report: StudentReport): string {
  const last = report.notes[report.notes.length - 1];
  if (!last) return `You: ${report.description}`;
  return `${last.fromYou ? "You" : "TXMate team"}: ${last.body}`;
}

/** Placeholder rows shaped like the report list: round icon, title and date, latest message, status chip. */
function ReportsSkeleton() {
  return (
    <SkeletonRegion label="Loading your reports…">
      <ul className="space-y-2">
        {[0, 1, 2].map((row) => (
          <li key={row} className="flex items-center gap-3 rounded-xl border border-[#e8e0d9] bg-white px-3 py-3 shadow-sm">
            <Bone className="h-10 w-10 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2"><Bone className="h-4 w-40 max-w-[65%]" /><Bone className="h-3 w-10" /></div>
              <Bone className="mt-1.5 h-3.5 w-56 max-w-full" />
              <Bone className="mt-2 h-4 w-20 rounded-full" />
            </div>
          </li>
        ))}
      </ul>
    </SkeletonRegion>
  );
}

/** The person's reports as a list of chats. Opening one shows the conversation with the team. */
export function MyReports({ loading, reports, openId, onOpen, onChanged, onReport }: { loading: boolean; reports: StudentReport[]; openId: string | null; onOpen: (id: string | null) => void; onChanged: () => void; onReport: () => void }) {
  if (loading) return <ReportsSkeleton />;
  const open = reports.find((report) => report.id === openId);
  if (open) return <ReportChat report={open} onBack={() => onOpen(null)} onChanged={onChanged} />;
  // Just sent: the list is still reloading, so say so instead of showing the empty state.
  if (openId) return <p role="status" className="rounded-2xl border border-[#e8e0d9] bg-white px-4 py-6 text-center text-sm text-[#625954]">Opening your report…</p>;

  if (reports.length === 0) {
    return (
      <div className="rounded-2xl border border-[#e8e0d9] bg-white px-4 py-8 text-center">
        <p className="text-sm font-medium text-[#282321]">You have not sent a report yet.</p>
        <p className="mt-1 text-[13px] text-[#756b65]">When you report a problem, your conversation with the team appears here.</p>
        <button type="button" onClick={onReport} className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[#7d1f2a] px-4 text-sm font-semibold text-white hover:bg-[#681923] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7d1f2a]">Report a problem</button>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {reports.map((report) => {
        const last = report.notes[report.notes.length - 1];
        const teamReplied = Boolean(last && !last.fromYou);
        return (
          <li key={report.id}>
            <button type="button" onClick={() => onOpen(report.id)} className="flex w-full items-center gap-3 rounded-xl border border-[#e8e0d9] bg-white px-3 py-3 text-left shadow-sm transition hover:bg-[#fbf9f7] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#7d1f2a]">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${teamReplied && report.canReply ? "bg-[#7d1f2a] text-white" : "bg-[#f6e7e9] text-[#7d1f2a]"}`}>
                <Icon name="messages" className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-[#282321]">{report.title}</span>
                  <span className="shrink-0 text-[11px] text-[#81766f]">{dateFormat.format(new Date(last?.createdAt ?? report.createdAt))}</span>
                </span>
                <span className="mt-0.5 block truncate text-[13px] text-[#625954]">{preview(report)}</span>
                <span className="mt-1 flex items-center gap-2 text-[11px] text-[#81766f]">
                  <span className={`rounded-full px-2 py-px font-semibold ${report.canReply ? "bg-[#f5ecd9] text-[#7a5a12]" : "bg-[#e7f1ea] text-[#2f6b45]"}`}>{reportStatusLabel(report.status)}</span>
                  <span className="truncate">{categoryLabel(report.category)}</span>
                </span>
              </span>
              <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-[#7d1f2a]" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
