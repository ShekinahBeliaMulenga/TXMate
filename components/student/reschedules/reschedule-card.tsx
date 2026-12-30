import { memo } from "react";
import Link from "next/link";
import { Avatar } from "../session-ui";
import { formatDate, formatDuration, formatFull, formatTimeRange, getDeadline, type DeadlineTone } from "./format";
import type { RescheduleBox, RescheduleItem } from "./types";

const DEADLINE_STYLES: Record<DeadlineTone, string> = {
  overdue: "bg-red-50 text-red-800 ring-red-200",
  urgent: "bg-amber-50 text-amber-900 ring-amber-200",
  normal: "bg-[#f4f0ec] text-[#625954] ring-[#e8e0d9]",
};

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0 text-[#b9aea6]" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 10h12M11.5 5.5 16 10l-4.5 4.5" />
    </svg>
  );
}

/** One rescheduling proposal, from either side, kept to a few lines. `box` says whether it needs an answer or is waiting on one. */
export const RescheduleCard = memo(function RescheduleCard({ item, box, now }: { item: RescheduleItem; box: RescheduleBox; now: number }) {
  const { session } = item;
  const deadline = getDeadline(session.scheduledStart, now);
  const duration = formatDuration(session.scheduledStart, session.scheduledEnd);
  const respondBy = formatFull(session.scheduledStart);
  const incoming = box === "incoming";
  const conversation = `/student/sessions/${encodeURIComponent(item.sessionId)}/conversation`;
  const meta = [
    incoming ? `From ${item.proposedByName || item.counterpartName}` : `Waiting for ${item.counterpartName}`,
    session.meetingLocation || null,
    duration,
    session.arrangementType === "RECURRING" ? "Weekly" : null,
  ].filter(Boolean).join(" · ");

  return (
    <article className="rounded-lg border border-[#e8e0d9] bg-white px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <Avatar name={item.counterpartName} image={item.counterpartImage} size={28} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display font-normal text-[15px] leading-4">{item.counterpartName}</h3>
          <p className="truncate text-[11px] leading-4 text-[#756b65]"><span className="font-medium text-[#282321]">{session.courseCode}</span> {session.courseName}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${DEADLINE_STYLES[deadline.tone]}`} title={`${incoming ? "Answer" : "Expires"} before ${respondBy}`}>{deadline.label}</span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md bg-[#faf7f5] px-2.5 py-1.5 text-xs leading-4">
        <span className="text-[#82776f] line-through decoration-[#b9aea6]">{formatDate(session.scheduledStart)} · {formatTimeRange(session.scheduledStart, session.scheduledEnd)}</span>
        <ArrowIcon />
        <span className="font-semibold text-[#7d1f2a]">{formatDate(item.proposedStart)} · {formatTimeRange(item.proposedStart, item.proposedEnd)}</span>
      </div>

      {item.reason && <p className="mt-1.5 line-clamp-2 break-words text-[11px] leading-4 text-[#625954]"><span className="font-semibold text-[#282321]">Reason:</span> {item.reason}</p>}

      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="min-w-0 flex-1 truncate text-[11px] leading-4 text-[#82776f]" title={meta}>{meta}</p>
        <Link
          href={conversation}
          className={`inline-flex min-h-8 shrink-0 items-center justify-center rounded-md px-3 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-1 ${incoming ? "bg-[#7d1f2a] text-white hover:bg-[#681923]" : "border border-[#e1d8d0] bg-white text-[#625954] hover:bg-[#f8f5f2]"}`}
        >
          {incoming ? "Respond" : "Open chat"}
        </Link>
      </div>
    </article>
  );
});
