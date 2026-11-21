import { formatStatus, rateTypeLabel } from "./format";
import { priceText } from "@/lib/offering-price";
import { FOCUS, Icon, Surface } from "./profile-ui";
import type { Offering, RequestsByOffering, Viewer } from "./types";

type Props = {
  offerings: readonly Offering[];
  requestsByOffering: RequestsByOffering;
  viewer: Viewer;
  busyOfferingId: string | null;
  onRequest: (offering: Offering) => void;
  onCancel: (offering: Offering) => void;
};

function OfferingCard({ offering, request, canRequest, busy, onRequest, onCancel }: {
  offering: Offering;
  request: RequestsByOffering[string] | undefined;
  canRequest: boolean;
  busy: boolean;
  onRequest: () => void;
  onCancel: () => void;
}) {
  const topics = offering.topics.slice(0, 4).map((topic) => topic.name).join(", ");
  const free = offering.rateType === "FREE";
  const basis = rateTypeLabel[offering.rateType];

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
          <svg className="h-3.5 w-3.5 text-[#7d1f2a]" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 6v12m5-9H9.5a2.5 2.5 0 100 5h5a2.5 2.5 0 110 5H7" /></svg>
          {free ? "Free" : `${priceText(offering.rate, offering.currency, offering.rateType)}${basis ? ` · ${basis}` : ""}`}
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

      {canRequest ? (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#efe8e1] pt-2.5">
          {request && !request.hasSession ? (
            <button type="button" disabled={busy} onClick={onCancel} className={`inline-flex h-8 items-center justify-center rounded-lg border border-[#d8cec5] bg-white px-3 text-xs font-semibold text-[#7d1f2a] transition hover:border-[#c9a9ad] hover:bg-[#f8f2f0] disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`}>
              {busy ? "Working…" : "Cancel request"}
            </button>
          ) : null}
          <button
            type="button"
            disabled={!!request || busy}
            onClick={onRequest}
            className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition disabled:cursor-not-allowed ${FOCUS} ${request ? "border border-emerald-200 bg-emerald-50 text-emerald-700 disabled:opacity-100" : "bg-[#7d1f2a] text-white shadow-sm shadow-[#7d1f2a]/15 hover:bg-[#681923] disabled:opacity-70"}`}
          >
            {request ? (
              <>
                <Icon name="check" className="h-3 w-3" />
                {request.status === "ACCEPTED" ? "Request accepted" : "Request sent"}
              </>
            ) : busy ? "Sending…" : "Request"}
          </button>
        </div>
      ) : null}

      {request?.hasSession ? (
        <p className="mt-2.5 border-t border-[#efe8e1] pt-2.5 text-[11px] leading-4 text-[#6d6260]">A session has been scheduled for this request. Manage any changes from your sessions page.</p>
      ) : null}
    </li>
  );
}

/** Every course the Academic Mate supports, each with price, duration and its own request control. */
export default function CoursesTab({ offerings, requestsByOffering, viewer, busyOfferingId, onRequest, onCancel }: Props) {
  if (offerings.length === 0) {
    return <Surface><p className="text-sm text-[#7a6f6a]">No courses have been added yet.</p></Surface>;
  }
  return (
    <div>
      <h2 className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-[#282321]">
        <Icon name="book" className="h-4 w-4 text-[#7d1f2a]" />
        Courses offered
      </h2>
      <ul className="space-y-3">
        {offerings.map((offering) => (
          <OfferingCard
            key={offering.id}
            offering={offering}
            request={requestsByOffering[offering.id]}
            canRequest={viewer.canRequest}
            busy={busyOfferingId === offering.id}
            onRequest={() => onRequest(offering)}
            onCancel={() => onCancel(offering)}
          />
        ))}
      </ul>
    </div>
  );
}