import Link from "next/link";
import { requestDestination, requestStatusLabel } from "@/lib/mate-request-options";
import { formatStatus, offeringPriceLabel } from "./format";
import { FOCUS, Icon, Surface } from "./profile-ui";
import type { Offering, RequestsByOffering, Viewer } from "./types";

type Props = {
  offerings: readonly Offering[];
  requestsByOffering: RequestsByOffering;
  viewer: Viewer;
  busyOfferingId: string | null;
  onCancel: (offering: Offering) => void;
  /** Shown to the owner of the profile: a link to the page where courses are added and changed. */
  manage?: { href: string; label: string };
};

function OfferingCard({ offering, request, canRequest, busy, onCancel }: {
  offering: Offering;
  request: RequestsByOffering[string] | undefined;
  canRequest: boolean;
  busy: boolean;
  onCancel: () => void;
}) {
  const topics = offering.topics.slice(0, 4).map((topic) => topic.name).join(", ");

  return (
    <li className="rounded-xl border border-[#e2d9d0] bg-white p-5 shadow-sm">
      {/* Course */}
      <div className="min-w-0">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-[#7d1f2a]">{offering.course.code}</span>
          <h3 className="truncate text-sm font-semibold text-[#241f1c]">{offering.course.name}</h3>
        </div>
        {offering.title ? <p className="mt-0.5 truncate text-xs text-[#6b625c]">{offering.title}</p> : null}
      </div>

      {offering.description ? <p className="mt-1.5 line-clamp-2 text-[13px] leading-5 text-[#625b55]">{offering.description}</p> : null}
      {topics ? <p className="mt-1.5 text-xs leading-4 text-[#6b625c]">Topics: {topics}</p> : null}

      {/* Details: icon + plain text, no labels */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-[#4e4742]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#241f1c]">
          {offeringPriceLabel(offering)}
        </span>
        <span className="inline-flex items-center gap-1.5"><Icon name="clock" className="h-3.5 w-3.5 text-[#8a817a]" />{offering.sessionDurationMinutes} min session</span>
        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{formatStatus(offering.status)}</span>
      </div>

      {offering.rateType === "CUSTOM" && offering.rateDetails ? (
        <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-4 text-[#6b625c]">
          <Icon name="info" className="mt-0.5 h-3 w-3 shrink-0 text-[#8a817a]" />
          <span>{offering.rateDetails}</span>
        </p>
      ) : null}

      {/* Requests are made from the profile's "Request support" button; here a card only shows what was sent. */}
      {canRequest && request ? (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#efe8e1] pt-2.5">
          {!request.hasSession ? (
            <button type="button" disabled={busy} onClick={onCancel} className={`inline-flex h-8 items-center justify-center rounded-lg border border-[#d8cec5] bg-white px-3 text-xs font-semibold text-[#7d1f2a] transition hover:bg-[#fbf3f1] disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`}>
              {busy ? "Working…" : "Cancel request"}
            </button>
          ) : null}
          {request.hasSession ? (
            <Link href={requestDestination(request).href} className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 ${FOCUS}`}>
              <Icon name="check" className="h-3 w-3" />
              Booked
              <span aria-hidden="true">&middot;</span>
              <span className="underline underline-offset-2">View</span>
            </Link>
          ) : (
            <span role="status" className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${request.status === "ACCEPTED" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
              <Icon name={request.status === "ACCEPTED" ? "check" : "clock"} className="h-3 w-3" />
              {requestStatusLabel(request.status)}
            </span>
          )}
        </div>
      ) : null}
    </li>
  );
}

/** Every course the Academic Mate supports, with price and duration. Requesting happens from the profile's "Request support" button; a card only shows an open request and lets the student cancel it. */
export default function CoursesTab({ offerings, requestsByOffering, viewer, busyOfferingId, onCancel, manage }: Props) {
  const manageLink = manage ? (
    <Link href={manage.href} className="text-xs font-semibold text-[#7d1f2a] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">{manage.label}</Link>
  ) : null;
  if (offerings.length === 0) {
    return (
      <Surface>
        <p className="text-sm text-[#7a6f6a]">{manage ? "You haven\u2019t added any courses yet." : "No courses have been added yet."}</p>
        {manage ? <Link href={manage.href} className="mt-2 inline-block text-sm font-semibold text-[#7d1f2a] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">Add a course</Link> : null}
      </Surface>
    );
  }
  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#282321]">
          <Icon name="book" className="h-4 w-4 text-[#7d1f2a]" />
          Courses offered
        </h2>
        {manageLink}
      </div>
      <ul className="space-y-3">
        {offerings.map((offering) => (
          <OfferingCard
            key={offering.id}
            offering={offering}
            request={requestsByOffering[offering.id]}
            canRequest={viewer.canRequest}
            busy={busyOfferingId === offering.id}
            onCancel={() => onCancel(offering)}
          />
        ))}
      </ul>
    </div>
  );
}